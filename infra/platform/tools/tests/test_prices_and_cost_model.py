"""T01: the rate card and the cost model. Run: python3 -m unittest discover -s infra/platform/tools/tests"""
import copy
import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
DRILLS = os.path.join(os.path.dirname(TOOLS), "drills")
sys.path.insert(0, TOOLS)

import cost_model  # noqa: E402
import prices  # noqa: E402

FIXTURE = os.path.join(HERE, "fixtures", "awskms-sample.csv")  # real rows from awskms 20261210175552
RATES = os.path.join(DRILLS, "2026-12-26-t01-rates.json")
INPUTS = os.path.join(DRILLS, "2026-12-26-t01-cost-inputs.json")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


class MeasureTest(unittest.TestCase):
    def test_one_matching_row_gives_its_rate_sku_and_version(self):
        out = prices.measure(FIXTURE, {"k": prices.RATES["kms.key_month"][1]})
        self.assertEqual(out["k"]["rate_usd"], 1.0)
        self.assertEqual(out["k"]["sku"], "GD24Q3NRUQ5AFYNR")
        self.assertEqual(out["k"]["version"], "20261210175552")
        self.assertEqual(out["k"]["offer"], "awskms")

    def test_a_filter_matching_nothing_fails(self):
        with self.assertRaises(SystemExit) as e:
            prices.measure(FIXTURE, {"k": {"usageType": "no-such-usage"}})
        self.assertIn("0 rows", str(e.exception))

    def test_a_filter_matching_two_rows_fails(self):
        with self.assertRaises(SystemExit) as e:
            prices.measure(FIXTURE, {"k": {"TermType": "OnDemand"}})
        self.assertIn("2 rows", str(e.exception))


class RateCardTest(unittest.TestCase):
    def test_the_committed_card_has_every_rate_from_the_pinned_versions(self):
        card = load(RATES)
        self.assertEqual(card["versions"], prices.PINNED)
        self.assertEqual(set(card["rates"]), set(prices.RATES))
        for rid, r in card["rates"].items():
            offer = prices.RATES[rid][0]
            self.assertEqual(r["version"], prices.PINNED[offer], rid)
            self.assertTrue(r["sku"] and r["rate_code"] and r["url"].endswith("/index.csv"), rid)


class CostModelTest(unittest.TestCase):
    def setUp(self):
        self.rates, self.inputs = load(RATES), load(INPUTS)

    def line(self, m, name):
        return next(x for x in m["lines"] if x[0] == name)

    def test_every_quantity_has_a_basis_and_a_reason(self):
        for k, v in self.inputs["quantities"].items():
            self.assertIn(v["basis"], {"measured", "spec", "estimate"}, k)
            self.assertTrue(v["why"].strip(), k)

    def test_compute_is_nodes_times_hours_times_the_measured_rate(self):
        m = cost_model.model(self.rates, self.inputs, 1)
        self.assertAlmostEqual(self.line(m, "EC2 m7g.large")[1], 3 * 730 * 0.091, places=6)

    def test_total_is_the_sum_of_lines(self):
        m = cost_model.model(self.rates, self.inputs, 1)
        self.assertAlmostEqual(m["total"], sum(x[1] for x in m["lines"]), places=9)
        self.assertEqual(m["forecast"][0], round(m["total"], 2))

    def test_savings_plan_replaces_only_the_compute_rate(self):
        m = cost_model.model(self.rates, self.inputs, 1)
        self.assertAlmostEqual(m["total"] - m["with_savings_plan"], 3 * 730 * (0.091 - 0.069), places=6)

    def test_cross_az_by_hand(self):
        i = copy.deepcopy(self.inputs)
        for k in i["quantities"]:
            i["quantities"][k]["value"] = 0
        qv = lambda k, v: i["quantities"][k].__setitem__("value", v)  # noqa: E731
        qv("scrape_interval_s", 30)
        qv("kafka_produced_gb", 3)
        qv("kafka_replication_factor", 3)
        qv("kafka_consumer_groups", 3)
        qv("postgres_wal_gb", 5)
        qv("postgres_standbys", 2)
        # Kafka 3 x (2 followers + 3 groups x 2/3) = 12; Postgres 5 x 2 = 10.
        self.assertAlmostEqual(cost_model.cross_az_gb(i), 22.0, places=9)

    def test_locked_objects_move_to_glacier_ir_only_after_90_days(self):
        lines = lambda m: dict((x[0], x[1]) for x in cost_model.month_lines(self.rates["rates"], self.inputs, m))  # noqa: E731
        self.assertEqual(lines(2)["S3 Glacier IR (locked ≥ 90 d)"], 0.0)
        self.assertGreater(lines(3)["S3 Glacier IR (locked ≥ 90 d)"], 0.0)

    def test_a_total_over_the_ceiling_is_a_blocker_not_a_smaller_table(self):
        i = copy.deepcopy(self.inputs)
        i["ceiling_usd"] = 200
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(i, f)
        try:
            with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()) as err:
                code = cost_model.main(["--rates", RATES, "--inputs", f.name])
        finally:
            os.unlink(f.name)
        self.assertEqual(code, 2)
        self.assertIn("BLOCKER", err.getvalue())

    def test_the_committed_inputs_fit_the_ceiling(self):
        with redirect_stdout(io.StringIO()):
            self.assertEqual(cost_model.main(["--rates", RATES, "--inputs", INPUTS]), 0)


if __name__ == "__main__":
    unittest.main()
