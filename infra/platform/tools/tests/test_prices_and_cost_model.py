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
CONFIG = os.path.join(os.path.dirname(TOOLS), "config", "prod.yaml")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load_config():
    import yaml
    with open(CONFIG, encoding="utf-8") as f:
        return yaml.safe_load(f)


class LatestVersionTest(unittest.TestCase):
    """Recorded region_index.json files (2026-12-27), one per layout: offers use a dict, Savings Plans a list."""

    def opener_for(self, name, calls):
        def opener(url, timeout):
            calls.append(url)
            return open(os.path.join(HERE, "fixtures", name), "rb")
        return opener

    def test_offer_layout(self):
        calls = []
        v = prices.latest_version("awskms", opener=self.opener_for("region-index-offer.json", calls))
        self.assertEqual(v, "20261210175552")
        self.assertTrue(calls[0].endswith("/offers/v1.0/aws/awskms/current/region_index.json"))

    def test_savings_plan_layout(self):
        calls = []
        v = prices.latest_version("AWSComputeSavingsPlan",
                                  opener=self.opener_for("region-index-savingsplan.json", calls))
        self.assertEqual(v, "20261224183403")
        self.assertIn("/savingsPlan/", calls[0])


class RetryTest(unittest.TestCase):
    def test_a_transient_error_is_retried_then_succeeds(self):
        import urllib.error
        tries, sleeps = [], []

        def flaky():
            tries.append(1)
            if len(tries) < 3:
                raise urllib.error.URLError("reset")
            return "ok"
        self.assertEqual(prices.with_retries(flaky, "x", sleep=sleeps.append), "ok")
        self.assertEqual(sleeps, [2, 4])

    def test_backoff_doubles_for_every_attempt_but_the_last(self):
        sleeps = []

        def down():
            raise ConnectionError("refused")
        with self.assertRaises(SystemExit):
            prices.with_retries(down, "x", sleep=sleeps.append)
        self.assertEqual(sleeps, [2 ** n for n in range(1, prices.ATTEMPTS)])

    def test_gives_up_after_the_last_attempt(self):
        def down():
            raise TimeoutError("slow")
        with self.assertRaises(SystemExit) as e:
            prices.with_retries(down, "EC2 file", attempts=3, sleep=lambda s: None)
        self.assertIn("failed after 3 attempts", str(e.exception))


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

    def test_a_truncated_file_fails_cleanly(self):
        # Three preamble lines, no header, no rows: the file a broken download would leave.
        with self.assertRaises(SystemExit) as e:
            prices.measure(os.path.join(HERE, "fixtures", "truncated-offer.csv"), {"k": prices.RATES["kms.key_month"][1]})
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
        self.rates, self.cfg = load(RATES), load_config()
        self.raw = load(INPUTS)
        self.inputs = cost_model.merge(self.raw, self.cfg)

    def line(self, m, name):
        return next(x for x in m["lines"] if x[0] == name)

    def test_every_quantity_has_a_basis_and_a_reason(self):
        for k, v in self.raw["quantities"].items():  # the file; "config" is only ever derived
            self.assertIn(v["basis"], {"measured", "spec", "estimate"}, k)
            self.assertTrue(v["why"].strip(), k)

    def test_compute_is_nodes_times_hours_times_the_measured_rate(self):
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
        self.assertAlmostEqual(self.line(m, "EC2 m7g.large")[1], 3 * 730 * 0.091, places=6)

    def test_platform_quantities_come_from_config(self):
        q = self.inputs["quantities"]
        self.assertEqual(q["nodes"]["value"], 3)
        self.assertEqual(q["gp3_gb"]["value"], 3 * 30 + 3 * 20 + 3 * 20 + 20)
        self.assertEqual(q["etcd_snapshots_retained"]["value"], 168)
        self.assertEqual(q["nodes"]["basis"], "config")

    def test_every_config_derived_quantity_typed_again_is_refused(self):
        for key in cost_model.from_config(self.cfg):
            with self.subTest(key=key):
                raw = copy.deepcopy(self.raw)
                raw["quantities"][key] = {"value": 1, "basis": "spec", "why": "typed again"}
                with self.assertRaises(SystemExit) as e:
                    cost_model.merge(raw, self.cfg)
                self.assertIn(f"typed twice (in the inputs file and derived from config): {key}", str(e.exception))

    def test_reads_config_prod_by_default(self):
        self.assertEqual(os.path.realpath(cost_model.DEFAULT_CONFIG), os.path.realpath(CONFIG))
        with redirect_stdout(io.StringIO()):
            self.assertEqual(cost_model.main(["--rates", RATES, "--inputs", INPUTS]), 0)

    def test_flow_logs_are_ingestion_plus_storage_for_the_config_retention(self):
        # Kimi T6-T08. Retention comes from config (network.flow_log_retention_days), the volume is an estimate.
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
        _, usd, _, basis = self.line(m, "CloudWatch Logs (REJECT flow logs)")
        r = self.rates["rates"]
        days = self.cfg["network"]["flow_log_retention_days"]
        self.assertEqual(self.inputs["quantities"]["flow_log_retention_days"]["value"], days)
        gb = self.raw["quantities"]["flow_log_gb_per_month"]["value"]
        self.assertAlmostEqual(usd, gb * (r["cloudwatch.vended_log.gb"]["rate_usd"]
                                          + days / 30 * r["cloudwatch.log_storage.gb_month"]["rate_usd"]), places=9)
        self.assertEqual(basis, "estimate")

    def test_each_rotated_key_adds_a_key_month_for_its_first_two_rotations_only(self):
        # T7 D09, KMS pricing: "the first and second rotation of the key adds $1/month", capped at the second.
        days = self.cfg["security"]["key_rotation_days"]
        rate = self.rates["rates"]["kms.key_month"]["rate_usd"]
        keys, rotated = (self.raw["quantities"][k]["value"] for k in ("kms_keys", "kms_rotated_keys"))
        m = cost_model.model(self.rates, self.raw, 0, self.cfg)
        i = cost_model.merge(self.raw, self.cfg)
        for month, versions in ((0, 0), (days // 30, 0), (days // 30 + 1, 1), (2 * days // 30 + 1, 2),
                                (10 * days // 30 + 1, 2)):
            with self.subTest(month=month):
                line = next(x for x in cost_model.month_lines(self.rates["rates"], i, month) if x[0] == "KMS keys")
                self.assertAlmostEqual(line[1], (keys + rotated * versions) * rate, places=9)
        self.assertEqual(self.line(m, "KMS keys")[2], f"{keys:g} × {rate}")  # launch: no rotation yet

    def test_cross_az_is_billed_on_both_sides_at_the_regional_rate(self):
        # The assumption the record states (USD 0.010 "in/out"), pinned until the first bill replaces it.
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
        usd = self.line(m, "Data between AZs")[1]
        regional = self.rates["rates"]["dt.regional.gb"]["rate_usd"]
        self.assertAlmostEqual(usd, m["cross_az_gb"] * 2 * regional, places=9)

    def test_glacier_reads_are_priced_only_once_objects_are_there(self):
        lines = lambda m: dict((x[0], x[1]) for x in cost_model.month_lines(self.rates["rates"], self.inputs, m))  # noqa: E731
        q = lambda k: self.inputs["quantities"][k]["value"]  # noqa: E731
        r = lambda k: self.rates["rates"][k]["rate_usd"]  # noqa: E731
        gets_only = q("s3_gets") * r("s3.standard.get_request")
        gir = q("gir_retrieval_gb") * r("s3.gir.retrieval_gb") + q("gir_gets") * r("s3.gir.get_request")
        self.assertGreater(gir, 0)
        self.assertAlmostEqual(lines(2)["S3 reads (GET, Glacier IR retrieval)"], gets_only, places=9)
        self.assertAlmostEqual(lines(3)["S3 reads (GET, Glacier IR retrieval)"], gets_only + gir, places=9)

    def test_json_output_carries_lines_totals_and_forecast(self):
        with redirect_stdout(io.StringIO()) as out:
            cost_model.main(["--rates", RATES, "--inputs", INPUTS, "--config", CONFIG, "--json"])
        d = json.loads(out.getvalue())
        self.assertEqual(len(d["forecast"]), 12)
        self.assertAlmostEqual(d["total"], sum(x["usd"] for x in d["lines"]), places=2)

    def test_total_is_the_sum_of_lines(self):
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
        self.assertAlmostEqual(m["total"], sum(x[1] for x in m["lines"]), places=9)
        self.assertEqual(m["forecast"][0], round(m["total"], 2))

    def test_savings_plan_replaces_only_the_compute_rate(self):
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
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
        i = copy.deepcopy(self.raw)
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

    def test_json_is_still_emitted_with_the_blocker(self):
        i = copy.deepcopy(self.raw)
        i["ceiling_usd"] = 200
        with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
            json.dump(i, f)
        try:
            with redirect_stdout(io.StringIO()) as out, redirect_stderr(io.StringIO()) as err:
                code = cost_model.main(["--rates", RATES, "--inputs", f.name, "--json"])
        finally:
            os.unlink(f.name)
        self.assertEqual(code, 2)
        self.assertEqual(json.loads(out.getvalue())["ceiling"], 200)
        self.assertIn("BLOCKER", err.getvalue())

    def test_the_record_table_is_the_model_output(self):
        # The drill record's table is pasted from the model; if the model or inputs change, so must the record.
        with redirect_stdout(io.StringIO()) as out:
            cost_model.main(["--rates", RATES, "--inputs", INPUTS])
        table = out.getvalue().split("\nCeiling")[0].strip()
        with open(os.path.join(DRILLS, "2026-12-26-t01-prices.md"), encoding="utf-8") as f:
            self.assertIn(table, f.read())

    def test_the_spec_table_total_matches_the_model(self):
        m = cost_model.model(self.rates, self.raw, 1, self.cfg)
        with open(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(TOOLS))), "spec", "infra", "design.md"),
                  encoding="utf-8") as f:
            design = f.read()
        self.assertIn(f"| **Total** | | | **≈ {round(m['total'])}** |", design)
        self.assertIn(f"**≈ {round(m['with_savings_plan'])}**", design)

    def test_the_committed_inputs_fit_the_ceiling(self):
        with redirect_stdout(io.StringIO()):
            self.assertEqual(cost_model.main(["--rates", RATES, "--inputs", INPUTS]), 0)


if __name__ == "__main__":
    unittest.main()
