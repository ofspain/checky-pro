# infra · T23 · Phase 0 — Repository Understanding

## Architecture this task joins

The platform is kubeadm on three nodes (tasks 9 and 14). Flux applies `infra/platform/gitops` in layers
(`gitops/infrastructure/layers/layers.yaml`):

| Layers | Task |
|---|---|
| `infra-base`, `-identity`, `-secrets`, `-secret-store`, `-storage` | T17 |
| `data-postgres-operator`, `data-postgres` | T20 |
| `data-kafka-operator`, `data-kafka` | T21 |
| `apps-<svc>-migrate`, `apps-<svc>`, `apps-web` | T22 |

Each layer substitutes from:
- `platform-values` (render.py, from config);
- `platform-outputs` (`tools/inventory.py`, from deploy outputs);
- `apps-values` for the apps layers.

Namespaces are restricted Pod Security with a default-deny NetworkPolicy. Cilium CNPs grant each flow by name
(`k8s:io.kubernetes.pod.namespace` plus labels).

**Observability today: none.** metrics-server (in `infra-base`) feeds the resource-metrics API only.

## What this task touches

**Existing:**
- `config/{prod,rehearsal}.yaml`: `observability.retention_days: 30` (R36, L15) and `observability.volume_gb: 20`
  (design §4d), already in render's `flux` and `cdk` targets.
- `config` owner Q7 (`owner.alert_*` / design §3 Q7): the alert destination, not given.
- `gitops/README.md` ll. 115 and 178: handoffs to task 23:
  - allow the scraper into `postgres` on 9187 (CNPG's exporter);
  - Kafka has no exporter yet.
- The service metrics on each service's app port at `/actuator/prometheus` (`management.endpoints.web.exposure.include=health,info,prometheus`
  in all four). R27 never routes `/actuator/**` through the gateway, so vmagent must reach the pods directly (T22
  CNPs allow only gateway and service-to-service; T23 adds the vmagent ingress).
- Custom service meters (measured by grep of `*.builder(`):
  - `crypto.provider.disagreements` (counter);
  - `crypto.watcher.lag.seconds` (gauge);
  - `payment.reorg.after.attestation` (counter).

  No meter exists for the outbox backlog or for held payments, so design §4c's `OutboxBacklogAge` and
  `HeldPaymentsOpen` have no metric to alert on.
- The tables those two alerts could be computed from:
  - `outbox` in the auth, chain and payments schemas (`created_at`, `published_at`, partial index on unpublished);
  - notification has no outbox;
  - payment's `hold_decisions` (V12) and the verification outcomes `HELD` (V1).
- Strimzi (T21) and CNPG (T20) both support metrics exporters (Kafka through `metricsConfig`; CNPG's exporter on
  9187 with custom queries).

**New (design §6 file map):**
- `gitops/infrastructure/observability/`;
- `runbooks/` (one per alert);
- the external probe (third-party; design §4c l. 241).

## Inputs from the spec

- **L15:** VictoriaMetrics single node plus vmagent, VictoriaLogs plus Vector, Grafana, Alertmanager; 30-day
  retention on a gp3 volume.
- **R23:** the API server audit log (every write and every Secret read), shipped to the log store, kept **90 days**
  (longer than L15's 30). Task 14 sets the audit policy and the API server flags.
- **R36:** 30 days of metrics and logs for every node and workload; design §4c's paged alerts routed to Q7.
- **R34:** a ClockOffset > 100 ms alert (listed in §4c).
- **Design §4c "Paged alerts":** 31 alerts; `HeldPaymentsOpen` is a ticket, not a page.
- **Design §4e:** monitoring has 1100 MiB cluster-wide; Vector and node-exporter are within the 450 MiB per node
  for node agents.
- **Design §4c "Allowed flows":** `vmagent -> every pod's metrics port`.

## Patterns to follow (from T17, T20, T21, T22)

- An operator or chart in its own layer, with its CRs in the next layer.
- HelmRelease from a pinned OCI or HTTP HelmRepository; images by digest through the chart's values; versions
  and digests in `config.versions`.
- Restricted pods, request = limit memory, priority classes where needed.
- Secrets only through ESO from SSM (`tools/platform-passwords.py` creates them).
- Lean testing (owner, 2026-12-30): the deliverable, one real behavioural test (a kind stage in
  `tools/kind-base-layer.sh`), lint (kubeconform, kube-linter and conftest over `tools/flux-substitute.py`'s
  copy), and a static test whose expectations come from sources other than the module under test.

## Unknowns

- **Q7, the alert destination:** not given. Routing can be built and tested against a stand-in receiver; the real
  receiver waits.
- **The external probe's provider:** design §4c says "a free third-party uptime checker". Which one, and its
  account, I do not know. It is an owner choice, and it is outside the cluster and outside git.
- **Task 14:** where the audit log is written on the node (path, rotation). It has not been built. T23 must agree a
  path with it.
- **Kafka's metrics:** the JMX exporter config for Strimzi, and its memory cost against design §4e. I do not
  know it until it is measured.
