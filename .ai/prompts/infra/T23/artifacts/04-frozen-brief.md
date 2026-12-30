# infra · T23 · Phase 4 — Frozen brief

Frozen on 2026-12-30 on the recommended defaults (the owner's standing rule for phases 4 and 9), with phase 3's
changes applied.

| # | Decision |
|---|---|
| D01 | Layers: `observability` (namespace restricted), `observability-agents` (namespace `privileged`: Vector, node-exporter), `observability-rules` (vmalert rules, scrape config), in that order after `infra-secret-store` and `infra-storage`. |
| D02 | Charts per brief P02 at the measured versions; images by digest in config (arm64). |
| D03 | Retention: VictoriaMetrics and VictoriaLogs `logs` at `observability.retention_days` (30); VictoriaLogs `audit` at `observability.audit_retention_days` (90, R23). |
| D04 | Volumes: `metrics_gb`, `logs_gb` and `audit_gb` in config; render refuses a sum other than `volume_gb`. The split comes from a kind measurement (C11). |
| D05 | Scrape targets per P05, with Strimzi's `kafkaExporter` added to T21's Kafka CR (C5). etcd scraping waits for task 14's `listen-metrics-urls` (handoff, [L]). |
| D06 | `OutboxBacklogAge` and `HeldPaymentsOpen` through CNPG exporter custom queries. Each query is quoted from the code it reads (C10). |
| D07 | Rules: thresholds in `observability.alerts`, rules in git with `${…}` (C3). Each has `runbook_url`. Runbooks in `infra/platform/runbooks/<Alert>.md` for all 31. The static test derives the alert list from design.md §4c, and only `BudgetForecast` and `PublicProbeFailing` are rule-less (C7). |
| D08 | Logs: Vector ships pod logs and journald to `logs`, and the audit file to `audit`. `NginxReloadFailed` comes from Vector's `log_to_metric` (C4). |
| D09 | Routing: Alertmanager config in git. The webhook URL comes through `url_file` from an ESO Secret, whose ExternalSecret is in a layer suspended until Q7, like `apps-crypto` (C2). |
| D10 | External probe: its definition and runbook only. The provider is OQ-T23-1, owner. |
| D11 | Grafana: admin password from SSM (`platform-passwords.py`), no route, dashboards by sidecar (one platform, four services) (C9). |
| D12 | Lean tests (owner rule): the kind `observability` stage per brief P12 plus memory; the static test per D07; lint. |
