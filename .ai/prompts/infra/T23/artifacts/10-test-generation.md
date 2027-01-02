# infra · T23 · Phase 10 — Test Manifest

Lean (D12): the kind `observability` stage, the static test, lint, and the suites. No production code changed in
this phase. The behavioural evidence is CI run 21 (53147012371, all 12 jobs green): its `observability` job posted
78 `ok:` and 18 `measure:` lines as public notices.

| Plan | Verifies | Test | Run 21 |
|---|---|---|---|
| TP01 | R36: every §4c paged alert has a rule, a config threshold and a runbook | `test_t23_observability.py` `AlertsTest`: names parsed from design.md (29); rules = names minus `BudgetForecast` and `PublicProbeFailing`; runbooks = names; thresholds = config keys, both ways | static |
| TP02 | R35 | the same, plus `test_t17_gitops.py`'s substitution check | static |
| TP03 | R23: audit 90 days, apart from logs | `RetentionTest`; kind | "found with its namespace"; "in the audit store, not the logs store" |
| TP04 | R36: every pod's logs reach the store | kind | "found with its namespace" |
| TP05 | R36: rules evaluate | vmalert `-dryRun` (lint); kind | "28 rules evaluated, none in error" |
| TP06 | R36/Q7: routed, URL from SSM | kind, a stand-in receiver | "T23Watchdog delivered to the webhook URL from SSM" |
| TP07 | §4c: the rules' and dashboards' metrics exist | kind | 32 series, each `ok`; all 10 `up` = 1; "the outbox metric carries datname=auth". The plan's 34 lost `kubelet_volume_stats_*` (K4, kind reports none) |
| TP08 | R27: no route | kind: every query through `kubectl port-forward` | the stage passed that way |
| TP09 | task 23: the dashboards | kind | "the datasource, and 5 dashboards" |
| TP10 | §4e memory | kind `measure:` | the table in phase 12 |
| TP11 | R18, R19 | `test_t17_gitops.py`; kind | all four layers Ready under default-deny |
| TP12 | Q7 held back | render `--check`; the orphan probe | static |

## [L] or later tasks

- **Scrapes of components kind lacks:**
  - etcd (task 14's `listen-metrics-urls`);
  - chrony and the node clock (T12);
  - cert-manager Certificates;
  - cloudflared (T18/T19);
  - the Kafka exporter, which the kafka stage runs: "kafka exporter 10 MiB".
- **Other live checks:**
  - a real webhook (Q7);
  - the external probe (OQ-T23-1);
  - `kubelet_volume_stats_*` on EBS (K4).

## Suites at this commit

- tools: 200 passed, 9 skipped;
- render `--check` clean; `check_literals` 0;
- kubeconform, kube-linter, conftest clean.
