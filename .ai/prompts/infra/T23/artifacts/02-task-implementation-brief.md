# infra · T23 · Phase 2 — Task Implementation Brief

## Task

T23, observability: metrics, logs (node, pod and API audit), Grafana, alerts with runbooks, and the external probe.

## Purpose

Keep 30 days of metrics and logs and 90 days of audit log in the cluster (R36, R23). Evaluate design §4c's 31
alerts, route them to Q7's destination, and keep a runbook for each.

## Proposed design (challenged in phase 3)

**P01, layers:**

| Layer | Holds | After |
|---|---|---|
| `observability` | namespace `observability` (restricted) and every chart below except the node agents | `infra-secret-store`, `infra-storage` |
| `observability-agents` | namespace `observability-agents` (Pod Security `privileged`, like kube-system; R19 binds application namespaces): Vector and node-exporter DaemonSets | `observability` |
| `observability-rules` | the vmalert rules and the scrape config | `observability` |

**P02, components** (charts and app versions measured 2026-12-30 with `helm search repo`):
- `victoria-metrics-single` 0.54.0 (v1.159.0);
- `victoria-metrics-agent` 0.55.0;
- `victoria-metrics-alert` 0.56.0 (vmalert). It evaluates the rules; L15 names Alertmanager, which only routes;
- `victoria-logs-single` 0.13.16 (v1.57.0), **twice**: `logs` (30 d) and `audit` (90 d);
- `grafana` 10.5.15 (12.3.1);
- `alertmanager` 2.6.1 (v0.35.1);
- `prometheus-node-exporter` 6.0.1;
- `kube-state-metrics` 9.2.0;
- `vector` 0.64.0 (distroless).

All images are pinned by digest in config (arm64).

**P03, retention:** VictoriaLogs v1.57.0 has one global `-retentionPeriod` (measured: `-help` lists no per-stream
retention), so R23's 90 days needs its own instance. VictoriaMetrics keeps `observability.retention_days`.

**P04, storage:** three gp3 PVCs from config (`metrics_gb`, `logs_gb`, `audit_gb`). Their sum must equal
`observability.volume_gb` (20), because design §4d's cost model counts that figure.

**P05, scrape targets**, each named for the alert or dashboard that needs it:
- kubelet and cAdvisor (OOM, volume usage);
- node-exporter (memory, clock: `node_timex_offset_seconds`, filesystems);
- kube-state-metrics (crash loops, unavailable replicas, CronJob last success for `EtcdSnapshotAge`, the CNPG
  operator Deployment);
- the API server;
- etcd (task 14 must set `listen-metrics-urls` on the node address: handoff);
- CNPG's exporter on 9187;
- Strimzi's Kafka Exporter (`kafkaExporter` in the Kafka CR: under-replicated, and offline partitions as leader
  −1; one small pod, not a JMX agent in every broker);
- cert-manager;
- the services' `/actuator/prometheus` on their app ports.

**P06, service-level alerts without a metric:** `OutboxBacklogAge` and `HeldPaymentsOpen` become CNPG exporter
custom queries:
- the oldest unpublished `outbox.created_at` per database (auth, chain, payments);
- the count of open holds (payment).

No service code changes (L19).

**P07, rules from config:**
- Every threshold in §4c becomes a config value under `observability.alerts` (R35).
- The renderer writes the vmalert rule file.
- Each rule carries `runbook_url` → `runbooks/<Alert>.md`.
- A test pairs rules and runbooks both ways.

**P08, logs:** Vector ships three streams:
- pod logs (`kubernetes_logs`) → `logs`;
- node journald (kubelet, containerd, chrony) → `logs`;
- the API server audit file (task 14's path) → `audit`.

`NginxReloadFailed` is a vmalert rule against VictoriaLogs (`[emerg]`).

**P09, routing:**
- Alertmanager's config is in git with no secret in it.
- The webhook URL is read through `url_file` from a Secret that ESO makes from SSM (written by the owner, Q7).
- Until Q7 the route has no receiver. Alerts are visible in Alertmanager and Grafana, and the routing layer waits.
- Whether a missing `url_file` breaks config load or only sending must be measured.

**P10, the external probe:**
- It runs outside the cluster and outside git; the provider and account are the owner's (an open question).
- T23 delivers its definition (URLs, the 2-of-3 rule) and the `PublicProbeFailing` runbook.

**P11, memory:** 1100 MiB for VictoriaMetrics, VictoriaLogs, Grafana and Alertmanager (design §4e). vmalert,
kube-state-metrics and the second VictoriaLogs are not in that line. Everything is measured in kind; the result
corrects §4e in phase 12.

**P12, tests (lean):**
- **Kind stage `observability`:**
  - every layer Ready;
  - a pod's log line reaches `logs`, and a stand-in audit line reaches `audit`;
  - a firing test rule reaches Alertmanager, then a stand-in webhook receiver;
  - the services' and CNPG's metrics are scraped;
  - peak memory.
- **Static:** every §4c alert has a rule and a runbook (from design.md's text, not from the rule file);
  thresholds come from config.

## Out of scope

- The audit policy and flags (task 14).
- Gateway, cloudflared and NGINX metrics endpoints (tasks 18 and 19). Rules for them are written against their
  documented metric names and stay inert until the components exist.
- `BudgetForecast` (AWS Budgets → T10's SNS topic, not in-cluster; the runbook says so).
- Task 27's sizing.

## Open questions (owner)

- **Q7:** the alert address and webhook.
- **OQ-T23-1:** the external probe's provider and account. A free plan's limits must be measured before naming
  one.
- **OQ-T23-2:** the audit log's volume. If R23's "every write" includes lease renewals (each controller every few
  seconds), the volume is large. Task 14's policy decides; T23 sizes `audit_gb` from a measurement.
