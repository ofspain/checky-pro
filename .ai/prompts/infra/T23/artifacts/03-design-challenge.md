# infra · T23 · Phase 3 — Design Challenge

**Self-produced.** The owner ended the Kimi gates on 2026-12-30. This is an adversarial pass over the brief, in a
reviewer's role, with its claims measured where they can be.

| # | Challenge | Evidence | Recommendation |
|---|---|---|---|
| C1 | P03's two VictoriaLogs instances: is one at 90 days for everything simpler? | v1.57.0 `-help`: only a global `-retentionPeriod` and disk-based limits | Keep two. One at 90 d triples pod-log disk to keep the audit log's age, and disk limits would drop audit days first. |
| C2 | P09 assumes Alertmanager tolerates a missing `url_file`. | **Measured:** v0.35.1 starts and stays up with `webhook_configs[].url_file` pointing at a missing file | Keep. Config in git; the URL arrives later from SSM through ESO. |
| C3 | P07 makes the renderer write the rules file. Every other layer reads thresholds from `platform-values` by substitution. | T20, T21, T22 | **Change:** rules in git with `${observability_alerts_…}`. No new render target, and the drift check stays as it is. |
| C4 | P08's `NginxReloadFailed` as a vmalert LogsQL rule needs a second vmalert, because one vmalert has one datasource. | vmalert `-datasource.url` is single | **Change:** Vector's `log_to_metric` counts `[emerg]` lines from the gateway's pods into a metric that vmagent scrapes from Vector. One vmalert. |
| C5 | Strimzi 1.4.0 still has `kafkaExporter`? | **Measured:** present in `crds/040-Crd-kafka.yaml` | Keep. One extra pod, not a JMX agent in each broker (T21's brokers peaked at 864 of 1280 MiB). It touches T21's `cluster.yaml`; record it. |
| C6 | P05's etcd and API-server targets. kubeadm's etcd serves metrics on 127.0.0.1:2381, which vmagent cannot reach. | kubeadm default | Handoff to task 14: `listen-metrics-urls` on the node address, and a CNP to the host entity on 2381. The API server's `/metrics` needs a ClusterRole with that nonResourceURL. Kind cannot show etcd: [L]. |
| C7 | 31 alerts, but two are not cluster rules: `BudgetForecast` is AWS Budgets → T10's topic, and `PublicProbeFailing` is the external checker paging itself. | design §4c | 29 rules plus 31 runbooks. The static test reads the list from design.md, not from the rule file, and marks those two as rule-less by name. |
| C8 | Three rules target components not built yet (`TunnelConnectorsDown`, `NginxReloadFailed`, `CertificateExpiry` for the edge). | tasks 18, 19 | Write them against the components' documented metrics; they stay inert until those exist. Runbooks say so. |
| C9 | Grafana needs an admin password, and its UIs must not be public. | R21, R27 | `platform-passwords.py` adds `grafana/admin`; there is no route (port-forward only). Dashboards as ConfigMaps through the sidecar: one platform, four services. |
| C10 | `HeldPaymentsOpen`: what counts as open must come from payment's code, not from a guess. | V12 `hold_decisions` | Derive the query in phase 5 from payment's repository code, and quote it. |
| C11 | P04's three volumes must still add up to 20 GB, and audit at 2 GB may be too small if lease renewals are audited. | OQ-T23-2 | A render check that they sum to `volume_gb`. Size audit from a kind measurement of the default policy's rate, then the owner's task-14 policy. |
| C12 | P11: the 1100 MiB line cannot hold vmalert, kube-state-metrics and a second VictoriaLogs. | design §4e | Measure in kind. Phase 12 corrects §4e with the figures, which T27 confirms. |
| C13 | Vector and node-exporter in a `privileged` namespace widen R19's surface. | R19 binds application namespaces | Minimal privilege: read-only hostPaths, no hostNetwork for Vector, egress only to the two log stores; node-exporter with hostNetwork/hostPID (it must read the host), ingress only from vmagent. |
