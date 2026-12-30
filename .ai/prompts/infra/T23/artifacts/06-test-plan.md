# infra · T23 · Phase 6 — Test plan

Lean, per the owner's rule (D12). The plan has:
- one real behavioural test, the kind `observability` stage;
- the static test derived from the spec's text;
- lint and the existing suites.

There are no mutation rows and no stand-ins beyond those the kind stage needs for AWS.

| # | Requirement | Check | Kind |
|---|---|---|---|
| TP01 | R36: every paged alert in design §4c has a rule, a threshold in config and a runbook | `test_t23_observability.py`: the names are parsed from design.md's block (29, pinned). The rules equal those names minus the two that fire outside the cluster. Runbook files equal the names. Thresholds are exactly config's keys, both ways. | static |
| TP02 | R35: thresholds are config, not literals | as TP01, and Flux's substitution check (`test_t17_gitops.py`) finds every `${…}` | static |
| TP03 | R23: audit kept 90 days, apart from logs | static: retention ≥ R23's days, and the audit release substitutes `audit_retention_days`. Kind: an audit line reaches the audit store and not the logs store. | static + kind |
| TP04 | R36: logs from every pod reach the store | kind: a pod's line is found with its namespace | kind |
| TP05 | R36: rules evaluate | vmalert `-dryRun` parses every substituted expression. Kind: vmalert holds 28 rules and none has `lastError`. | lint + kind |
| TP06 | R36 / Q7: alerts reach the owner's destination, with the URL out of git | kind: the watchdog reaches a stand-in receiver. Alertmanager's `url_file` is from the Secret that ESO delivered from the (fake) SSM, and the routing layer is the one render's own function writes. | kind |
| TP07 | design §4c: the metrics behind the rules and the dashboards exist | kind: 34 series present, every `up` is 1, and the outbox metric carries `datname` | kind |
| TP08 | R27: no route, access through port-forwards | kind: every query in the stage goes through `kubectl port-forward` | kind |
| TP09 | tasks.md 23: the dashboards | kind: Grafana has its datasource uid and 5 themistra dashboards | kind |
| TP10 | design §4e: memory | kind: each component's peak working set (`measure:`); the kafka stage measures the exporter | kind (measure) |
| TP11 | R18 / R19: default deny and Pod Security | `test_t17_gitops.py`: both new namespaces deny by default; only `observability-agents` is privileged. Kind: every layer Ready under the policies. | static + kind |
| TP12 | Q7 held back without failing | render `--check`: no routing output without Q7; an orphaned `routing-values.yaml` is refused (probed) | static |

**Out of the stage, recorded [L] or for later tasks:**
- etcd, chrony, Certificates, cloudflared, NGINX and Kafka metrics in the same run (tasks 14, 18 and 19, T12, and the kafka stage);
- a real webhook;
- the external probe (OQ-T23-1).
