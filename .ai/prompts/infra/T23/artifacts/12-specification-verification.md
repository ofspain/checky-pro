# infra · T23 · Phase 12 — Specification Verification

Evidence:
- CI run 21 (53147012371, all 12 jobs green): its `observability` notices;
- `tools/tests/test_t23_observability.py`;
- the files below, under `infra/platform/gitops/infrastructure/`.

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Task 23: VictoriaMetrics, vmagent, VictoriaLogs | Yes | `observability/releases.yaml` | kind: layers Ready; 32 series; 10 `up` = 1 | — | — |
| Vector: node logs, pod logs, API audit log | Yes | `observability-agents/agents.yaml` (journald, pods, the audit file) | kind TP03, TP04 | journald across reboots (K3: this boot only) | K3, recorded |
| Grafana: a platform dashboard, one per service | Yes | `observability/releases.yaml`, dashboards by sidecar | kind TP09: datasource and 5 dashboards | — | — |
| Alertmanager with §4c's alerts; a runbook each | Yes | `observability-rules/` (27 rules), `infra/platform/runbooks/` (29, one per §4c alert) | `AlertsTest`; kind: 28 rules (the 27 plus the stage's `T23Watchdog`), none in error | — | `BudgetForecast` is AWS Budgets (T10), `PublicProbeFailing` is the external probe |
| The external probe | Definition and runbook | D10 | — | the provider, OQ-T23-1 (owner) | — |
| R23: audit shipped, kept 90 days | Shipping and retention | `audit_retention_days` 90; a separate store | `RetentionTest`; kind TP03 | the API server's policy: task 14 (TR04) | — |
| R36: 30 days, every node and workload | Yes | `retention_days` 30 | `RetentionTest`; kind TP04, TP07 | [L] 30 days of data | — |
| R36: routed to Q7 | Yes, URL from SSM | `observability/releases.yaml:208-222` (`url_file`); `observability-routing/` waits for Q7 | kind TP06 (stand-in receiver) | the webhook (Q7, owner) | — |
| R18, R19 | Yes | namespaces restricted; `observability-agents` privileged (node logs) | `test_t17_gitops.py`; kind | — | the privileged namespace (D01) |
| R35 | Yes | `config/*.yaml` `observability:` | `check_literals` 0 | — | — |
| D06: outbox and held payments | Yes | `postgres/monitoring.yaml`; `apps/{auth,payment,crypto}/after-migrate.sql` | kind: the series, `datname=auth` | — | — |

**D07's "for all 31" was a miscount.** design §4c's block names 29 alerts, `AlertsTest` pins 29 parsed from it, and there are 29 runbooks. The build follows the spec; the count in the frozen brief was wrong.

## Memory (design §4e), CI run 21

| Component | Limit MiB | Peak working set |
|---|---|---|
| VictoriaMetrics | 384 | 204 |
| VictoriaLogs / audit | 256 / 128 | 86 / 5 |
| vmagent | 256 | 109 |
| vmalert | 64 | 10 |
| Alertmanager + reloader | 64 + 32 | 17 + 10 |
| Grafana + sidecar | 384 + 128 | 251 + 99 |
| kube-state-metrics | 128 | 27 |
| **Cluster-wide** | **1824** | 818 |
| Vector (per node) | 192 | 60–81 |
| node-exporter (per node) | 64 | 10–12 |

The limits stay as they are. Kind held minutes of data from two services (TR05), and Grafana was OOM-killed under
its startup peak at 192 (K1).

## Spec amendment (v0.3.10, this phase)

- design §4e: the monitoring row is 1824, with its components and the peaks. It was 1100.
- The total requested becomes ≈ 15 400 of 17 400.
- The two-node minimum becomes ≈ 11 000 of 11 600: about 0.6 GiB to spare, not 1.3.
- The per-node agents line is annotated with Vector's and node-exporter's limits and peaks.

## The approving engineer's answers

1. **Complete?** Yes for what this task can build. The probe's provider and the webhook are the owner's
   (OQ-T23-1, Q7).
2. **Every acceptance criterion?**
   - The [S] parts are met and measured in kind.
   - The [L] parts wait for the live cluster: 30 days of data, a real webhook, and the audit policy, which is task 14's.
3. **Any LOCKED decision violated?** No.
   - L17's memory equals the limit.
   - The §4e row is corrected to what is deployed, not widened silently.
4. **Remaining risks:**
   - **The two-node margin is now about 0.6 GiB.** §4e's order of cuts applies if T27 measures more. Moving
     Grafana off-cluster frees 512.
   - **The per-node line's 450 MiB** holds Vector's 192 and node-exporter's 64. That leaves 194 for the API proxy,
     the Cilium agent and the EBS CSI node plugin, which task 14 and T27 measure.
   - **Journald lines cut off by a reboot are not shipped** (K3).
   - **No CI step renders the charts** (FU-T23-2, owner).
   - **FU-T23-1:** the watcher gauge is not head lag.

**PASS**: every buildable criterion is implemented and measured in kind; the rest is [L], task 14's, or owner-gated, and recorded.
