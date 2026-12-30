# infra · T23 · Phase 1 — Specification Extraction

## Requirements in scope

| ID | Text (summary; `requirements.md`) | Marks |
|---|---|---|
| R23 | the API server writes an audit log of every write request and every Secret read, shipped to the log store and **kept 90 days** | [S][L] |
| R36 | metrics and logs from every node and workload kept **30 days** in-cluster; design §4c's paged alerts routed to Q7's destination | [S][L] |
| R34 (alert half) | an alert fires on a clock offset above 100 ms (§4c `ClockOffset`) | [S][L] |
| R35 | every threshold, retention, version and size comes from config, schema-validated | [S] |

## Locked decisions

- **L15:**
  - VictoriaMetrics, single node, with vmagent;
  - VictoriaLogs with Vector;
  - Grafana and Alertmanager;
  - 30-day retention on a gp3 volume;
  - the services already expose `/actuator/prometheus`.
- **Design §4c "Allowed flows":** `vmagent -> every pod's metrics port`, and everything else denied (R18).
- **Design §4c "Paged alerts"** (31), verbatim:

  | Group | Alerts |
  |---|---|
  | Nodes and control plane | NodeNotReady > 2m, EtcdMemberDown / EtcdNoLeader, APIServerDown on any node |
  | Postgres | PostgresPrimaryUnavailable, PostgresReplicationLag > 60s, WALArchiveAge > 10m, BaseBackupAge > 26h, PostgresNoSynchronousStandby, WALArchiveFailing |
  | etcd | EtcdSnapshotAge > 2h |
  | Kafka | KafkaUnderReplicatedPartitions > 0 for 5m, KafkaOfflinePartitions > 0 |
  | Workloads | PodCrashLooping, DeploymentReplicasUnavailable > 10m, PodOOMKilled |
  | Capacity and time | VolumeUsage > 80%, NodeMemoryAvailable < 10%, ClockOffset > 100ms |
  | Edge | CertificateExpiry < 14d, TunnelConnectorsDown (< 2), PublicProbeFailing (external, 2 of 3 checks), NginxReloadFailed |
  | Services | OutboxBacklogAge > 5m, WatcherLag (crypto) > config, ProviderDisagreementRate > config |
  | Tickets and cost | HeldPaymentsOpen > 0 (ticket, not page), BudgetForecast > 80% |
  | Operators | CNPGOperatorUnavailable > 2m |
- **The external probe:** "a free third-party uptime checker … so a dead cluster can still page" (§4c l. 241).
- **Design §4e:** VictoriaMetrics, VictoriaLogs, Grafana and Alertmanager have 1100 MiB together. Vector and
  node-exporter share the 450 MiB per-node agent line.
- **Design §6:** `gitops/infrastructure/observability/` and `runbooks/` (one per alert and per playbook).

## Standing rules (`agents.md`)

- No personal email in any alert route; the ops address comes from the owner (Q7).
- Never commit a secret: the webhook and SMTP credentials go to SSM, then ESO.
- Measure before writing (memory, retention behaviour, chart values at the pinned version).
- Pin every chart and image in config; arm64.
- Live checks prove it: [L] needs a drill record.

## Named tests (`package.md` §8)

- kubeconform, kube-linter and conftest over the manifests.
- The Flux tree reconciled in kind (the lean rule: one real behavioural test).
- [L] items, recorded on rehearsal:
  - R23's 90 days on real API-server audit output;
  - R36's routing to Q7's destination;
  - the external probe paging.

## Owner values

- **Q7:** the alert address and chat webhook, still to be given ("never the owner's personal email"). T10's SNS
  topic waits for it too (FU-T10-1).
- **The external probe's provider and account:** not named in the spec beyond "free third-party".

## Out of scope

- The audit policy and API-server flags (task 14).
- Gateway and tunnel metrics wiring beyond rules on the metrics names (tasks 18 and 19 deploy them).
- Load-measured sizing (task 27).
