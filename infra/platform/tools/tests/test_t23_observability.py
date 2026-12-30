"""T23: alerts, runbooks and retention. Expected values come from the spec's text and config, never from the rules."""
from __future__ import annotations

import os
import re
import unittest

import yaml

PLATFORM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO = os.path.dirname(os.path.dirname(PLATFORM))
SPEC = os.path.join(REPO, "spec", "infra")
OBS = os.path.join(PLATFORM, "gitops", "infrastructure")
NOT_CLUSTER_RULES = {"BudgetForecast", "PublicProbeFailing"}  # T23 C7: AWS Budgets; the external checker


def design_alerts() -> set[str]:
    """The names in design §4c's "Paged alerts" block, split on runs of two spaces and on ' / '."""
    with open(os.path.join(SPEC, "design.md"), encoding="utf-8") as f:
        text = f.read()
    block = re.search(r"### Paged alerts.*?```\n(.*?)```", text, re.S).group(1)
    names = set()
    for entry in re.split(r"\s{2,}|\n", block):
        for part in entry.split(" / "):
            m = re.match(r"([A-Z][A-Za-z]+)", part.strip())
            if m:
                names.add(m.group(1))
    return names


def rules() -> list[dict]:
    with open(os.path.join(OBS, "observability-rules", "rules.yaml"), encoding="utf-8") as f:
        cm = yaml.safe_load(f)
    return [r for g in yaml.safe_load(cm["data"]["alert-rules.yaml"])["groups"] for r in g["rules"]]


def config(env: str) -> dict:
    with open(os.path.join(PLATFORM, "config", f"{env}.yaml"), encoding="utf-8") as f:
        return yaml.safe_load(f)


class AlertsTest(unittest.TestCase):
    def test_the_design_list_parses(self):  # the parse is the test's own input: pin its size and two names
        names = design_alerts()
        self.assertEqual(len(names), 29)
        self.assertTrue({"EtcdMemberDown", "EtcdNoLeader", "CNPGOperatorUnavailable"} <= names)

    def test_every_alert_has_a_runbook_and_every_runbook_an_alert(self):
        files = {f[:-3] for f in os.listdir(os.path.join(PLATFORM, "runbooks")) if f.endswith(".md") and f != "README.md"}
        self.assertEqual(files, design_alerts())

    def test_every_cluster_alert_has_a_rule_and_nothing_else_does(self):
        self.assertEqual({r["alert"] for r in rules()}, design_alerts() - NOT_CLUSTER_RULES)

    def test_each_rule_names_its_runbook(self):
        for r in rules():
            with self.subTest(r["alert"]):
                self.assertEqual(r["annotations"]["runbook_url"], f"runbooks/{r['alert']}.md")

    def test_thresholds_are_config(self):  # R35: every ${observability_alerts_x} is a key, and every key is used
        with open(os.path.join(OBS, "observability-rules", "rules.yaml"), encoding="utf-8") as f:
            used = set(re.findall(r"\$\{observability_alerts_([a-z0-9_]+)\}", f.read()))
        for env in ("prod", "rehearsal"):
            with self.subTest(env):
                self.assertEqual(used, set(config(env)["observability"]["alerts"]))

    def test_held_payments_is_a_ticket_and_the_rest_page(self):  # design §4c
        for r in rules():
            with self.subTest(r["alert"]):
                self.assertEqual(r["labels"]["severity"], "ticket" if r["alert"] == "HeldPaymentsOpen" else "page")


class RetentionTest(unittest.TestCase):
    def test_audit_kept_as_long_as_r23_says(self):
        with open(os.path.join(SPEC, "requirements.md"), encoding="utf-8") as f:
            r23 = re.search(r"- R23\..*?(?=\n- R\d)", f.read(), re.S).group(0)
        days = int(re.search(r"kept (\d+) days", r23).group(1))
        with open(os.path.join(OBS, "observability", "releases.yaml"), encoding="utf-8") as f:
            audit = next(d for d in yaml.safe_load_all(f) if d["metadata"]["name"] == "victoria-logs-audit")
        self.assertEqual(audit["spec"]["values"]["server"]["retentionPeriod"], "${observability_audit_retention_days}d")
        for env in ("prod", "rehearsal"):
            with self.subTest(env):
                self.assertGreaterEqual(config(env)["observability"]["audit_retention_days"], days)

    def test_metrics_and_logs_kept_as_long_as_r36_says(self):
        with open(os.path.join(SPEC, "requirements.md"), encoding="utf-8") as f:
            days = int(re.search(r"- R36\..*?kept (\d+) days", f.read(), re.S).group(1))
        for env in ("prod", "rehearsal"):
            with self.subTest(env):
                self.assertGreaterEqual(config(env)["observability"]["retention_days"], days)


if __name__ == "__main__":
    unittest.main()
