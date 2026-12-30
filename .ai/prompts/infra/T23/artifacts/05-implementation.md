# infra · T23 · Phase 5 — Implementation

Built to the frozen brief (D01–D12), lean (D12). The deliverable comes with:
- one real behavioural test, the kind `observability` stage;
- the static test derived from design.md;
- lint;
- the existing suites.

## Corrections to the frozen brief, found while building

| # | The brief said | Measured | What was built |
|---|---|---|---|
| B1 | D07: "runbooks … for all 31" | design §4c's block names **29** alerts: 27 cluster rules, plus `BudgetForecast` and `PublicProbeFailing`. The static test parses the block and pins 29. | 29 runbooks and 27 rules |
| B2 | D09: the routing layer is `suspend: true` until Q7 | A layer that substitutes from a ConfigMap that does not exist fails, which makes noise in prod until Q7 | render's new `routing` target writes **both** `routing-values` and the `observability-routing` Kustomization, into `generated/routing-values.yaml`, once Q7's two values are given. Before Q7 the layer does not exist, so there is nothing to unsuspend. |
| B3 | D06: the metrics are called `themistra_outbox_oldest_unpublished_seconds` and `themistra_payments_held_open` | CNPG names a custom metric `cnpg_<query>_<column>`, and a query has one `target_databases` list but its own `query` | One query per outbox database: `cnpg_themistra_outbox_{auth,crypto,payment}_oldest_unpublished_seconds`, plus `cnpg_themistra_payments_held_open`. The rule matches the first three by `__name__` regex. Notification has no outbox (measured: no `outbox` table in its migrations). |
| B4 | The rules key in the ConfigMap | The vmalert chart runs `--rule=/config/alert-rules.yaml` (measured in helm template) | The key is `alert-rules.yaml` |

## Deliverable

**Config** (`config/{prod,rehearsal}.yaml`, `schema.json`):
- `observability`:
  - `audit_retention_days` 90 (R23);
  - `metrics_gb` 12, `logs_gb` 6, `audit_gb` 2 (render refuses a sum other than `volume_gb`, D04);
  - `memory_mib` per component and `cpu_request` 25m;
  - `alerts`: one threshold per rule that has one. `watcher_lag_seconds` 300 and `provider_disagreements_per_15m` 3 are T23's disclosed defaults; the rest come from design §4c.
- `data.kafka.exporter_memory_mib` 128: a first figure, which the kind kafka stage measures.
- `versions.observability_charts` and `versions.observability_images`: every image is pinned by digest.
- `owner.alert_webhook_host`, null: Q7. It is the webhook's host name, and Alertmanager's only internet egress.
- render's flux target now carries the whole `observability` block.

**Layers** (`layers.yaml`):
- `observability`, after `infra-secret-store` and `infra-storage`;
- `observability-agents` and `observability-rules`, each after `observability`;
- `observability-routing`, written by render.py only (B2).

**`gitops/infrastructure/observability/`:**
- Two namespaces:
  - `observability` is restricted;
  - `observability-agents` is privileged, with audit and warn at baseline (C13). Both deny by default.
- The repositories.
- The HelmReleases:
  - VictoriaMetrics single, and two VictoriaLogs instances (logs, and audit at 90 days);
  - kube-state-metrics;
  - vmagent, with the scrape ConfigMap;
  - Alertmanager: `url_file` from the optional Secret `alert-webhook`; a page route and a 24 h ticket route;
  - Grafana from grafana-community, its admin from ESO, its datasource uid `victoria-metrics`.
- One CNP per component.
- The dashboards (`dashboards.yaml`): platform plus one per service. They are substitute-disabled, so Grafana's own `$` reaches it unchanged.

**`gitops/infrastructure/observability-agents/`:**
- A Vector Agent:
  - sources: pods, the journal, the audit log at `/var/log/kubernetes/audit/audit.log`, and its internal metrics;
  - sinks: the logs store, the audit store, and a Prometheus exporter on 9598;
  - it counts NGINX `[emerg]` lines as `themistra_nginx_emerg_lines_total`;
  - checked with `vector validate`.
- node-exporter, with T12's textfile directory, where chrony's metrics are written.

**`gitops/infrastructure/observability-rules/`:**
- vmalert. It reads and remote-writes VictoriaMetrics (so `for:` survives a restart) and sends to Alertmanager. It has its own CNP.
- `rules.yaml`: the 27 rules, in six groups.
  - Each has `severity` (`ticket` for HeldPaymentsOpen only) and `runbook_url: runbooks/<Alert>.md`.
  - Thresholds are `${observability_alerts_*}`.
  - Measured: Flux's envsubst leaves the bare `$labels` and `$value` alone and substitutes only `${…}`. The substituted file passes `vmalert -dryRun` (v1.159.0), which parses every expression.

**`gitops/infrastructure/observability-routing/routing.yaml`** (D09):
- the ExternalSecret `alert-webhook`, from `${owner_alert_webhook_ssm_parameter}`. render refuses a path outside `/<project>/<env>/`, the only path ESO's role reads;
- Alertmanager's egress: DNS, plus `toFQDNs` `${owner_alert_webhook_host}` on 443.

**Edits to earlier layers:**
- Postgres (T20):
  - `monitoring.yaml` holds the custom queries. The open-holds query is payment's `HoldDecisionRepository.OPEN_HOLDS`: HELD, with its verification record, and no CLOSED decision.
  - The Cluster's `monitoring.customQueriesConfigMap` points at it.
  - vmagent may reach 9187.
- Kafka (T21):
  - `kafkaExporter` added to the Kafka CR, with priority class `data-operators` and its memory from config;
  - its CNP (in from vmagent on 9404, out to brokers on 9091);
  - the brokers allow it on 9091.
- The services (T22's generator):
  - vmagent may reach the app port.
- cert-manager (T17):
  - vmagent may reach 9402.

**Runbooks:** `infra/platform/runbooks/<Alert>.md`, one per alert (29). Each runbook says:
- what fired;
- the first checks;
- what to do;
- the L4 rule: a console change is written back into code the same day.

`BudgetForecast` and `PublicProbeFailing` say where they fire instead.

**Passwords:** `platform-passwords.py` creates `<path>grafana/admin`.

**CI:** the kind matrix adds `observability`.

## Tests

- **`tools/tests/test_t23_observability.py`**, 8 cases. Its expected values come from the spec text, not from the rules:
  - the alert names are parsed from design §4c (pinned at 29);
  - every alert has a runbook and every runbook an alert;
  - every cluster alert has a rule and no other alert does;
  - each rule names its runbook;
  - the thresholds are exactly config's `alerts` keys, both ways;
  - severities;
  - audit retention ≥ R23's days, and metrics and logs retention ≥ R36's.
- **`test_t17_gitops.py`**, widened:
  - the substitution check now also reads `gitops/apps/`. It found T22's tree clean, and a misspelt variable fails it (probed: `${receipt_bucket}`);
  - Q6 and Q7 values may appear only in their own layers;
  - `observability-agents` is the one namespace that is not restricted.
- **The kind `observability` stage** (`tools/kind-base-layer.sh`; it brings `apps`). It checks:
  - the four layers are Ready, routing as render writes it (render's own function, given stand-in Q7 values);
  - a pod's line reaches the logs store with its namespace;
  - a line written to a node's audit log reaches the audit store and not the logs store;
  - vmalert holds 28 rules (27 plus a watchdog) and none is in error;
  - the watchdog reaches a stand-in receiver (Vector, http in) through Alertmanager, with the URL ESO delivered from the fake SSM;
  - 34 series that the rules and dashboards read exist, and every `up` is 1;
  - Grafana has its datasource and 5 dashboards;
  - each component's peak working set, as `measure:` lines.

  The Kafka stage also measures the exporter.

## Run

| Check | Result |
|---|---|
| tools suite | 190 passed, 9 skipped |
| CDK suite | 138 passed |
| render `--check` | 0 (it also refuses an orphaned `routing-values.yaml`, probed) |
| check_literals | 0 |
| check_workflow_pins | 0 |
| Over the substituted tree: kubeconform | 224 resources, 0 invalid |
| kube-linter | clean |
| conftest | 1458/1458 |
| vmalert `-dryRun` | no error |
| shellcheck | clean |

The kind stage has not run yet. It runs after T22's apps run, which holds the same cluster name and registry port. Phase 9 records it.
