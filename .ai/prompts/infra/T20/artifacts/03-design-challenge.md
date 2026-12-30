# infra · T20 — Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T20 — Postgres on CloudNativePG |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim):**
> T20, Postgres on CloudNativePG.

---

## Scope and method

This is an adversarial review of `artifacts/02-task-implementation-brief.md` for **infra · T20 — Postgres on CloudNativePG**, informed by the S2 drill handoff (`infra/platform/drills/2026-12-26-s2-data.md` and `spikes/s2-data/`). Findings are against the brief itself; no code was changed.

The brief correctly scopes the task and lists the files, but it leaves all five open questions unresolved and omits several design details needed for Phase 5. The design challenge below proposes concrete resolutions so the frozen brief can move to implementation.

---

## Findings

### 1. The five open questions are referenced but not answered
**Issue ·** The Phase 2 brief ends with "Open questions: OQ-T20-1 to OQ-T20-5, for phase 3." Without answers, Phase 5 cannot implement and Phase 6 cannot test.  
**Severity ·** High — incomplete brief.  
**Recommendation ·** Resolve all five in the frozen brief. Proposed resolutions are in Findings 2–6 below.

### 2. Role names and the owner/app split need a decision (OQ-T20-1)
**Issue ·** AC3 requires four databases with owner and app roles, but the brief does not name them or say who runs migrations.  
**Severity ·** High — drives the Cluster manifest and SSM parameter layout.  
**Recommendation ·** Lock the frozen brief to:
- One database per service: `auth`, `crypto`, `payment`, `notification`.
- Two roles per database: `<service>_owner` and `<service>_app`.
- The owner role is used by migration jobs (task 22 / service CI) and owns the schema.
- The app role is the only role the service pod uses at runtime.
- `pg_hba` order (from S2 handoff):
  1. `hostnossl all all all reject`
  2. `hostssl <db> <service>_owner,<service>_app all scram-sha-256` per service
  3. `hostssl all <any service role> all reject` (service roles cannot reach other databases)
- T20 creates the databases and roles via CNPG `Database` and `managed.roles`; task 22 runs migrations and grants least privilege to `<service>_app`.

### 3. Password lifecycle and ESO sync need a decision (OQ-T20-2)
**Issue ·** AC3 says passwords come from SSM through ESO, but the brief does not say who creates the SSM parameters or where the `ExternalSecret`s live.  
**Severity ·** High — secret wiring.  
**Recommendation ·** Lock the frozen brief to:
- SSM parameter paths:
  - `/<project>/<env>/postgres/auth_owner/password`
  - `/<project>/<env>/postgres/auth_app/password`
  - (and likewise for `crypto`, `payment`, `notification`)
- Task 11 (or a one-time bootstrap step after task 11) writes random 32-byte values to these eight parameters as `SecureString`.
- T20 creates two sets of `ExternalSecret`s:
  - In the `postgres` namespace: one per role, syncing the password into a `Secret` referenced by the CNPG `Cluster` `managed.roles` and by migration jobs.
  - In each service namespace: one for `<service>_app`, syncing the password into a `Secret` the service pod consumes.
- This avoids duplicating plaintext values in the repo and keeps CNPG's `passwordSecret` references valid.

### 4. Barman credentials and the kind S3 stand-in need a decision (OQ-T20-3)
**Issue ·** AC4 requires WAL archived to the backups bucket with web-identity credentials. The brief does not say how the Barman plugin gets credentials or how kind emulates S3.  
**Severity ·** High — production credential path and testability.  
**Recommendation ·** Lock the frozen brief to:
- **Production:** the Barman Cloud plugin uses `inheritFromIAMRole: true`. The Cluster's pods run with the `themistra-pg` service account (matching the T09 `postgres-backup` identity), so the pod-identity webhook injects AWS credentials. No static AWS keys in Secrets.
- **kind:** create a LocalStack pod in the `postgres` namespace and a Kubernetes Secret (`barman-s3-credentials`) with dummy `ACCESS_KEY_ID`/`ACCESS_SECRET_KEY`. The `ObjectStore` is patched in the kind test to use `s3Credentials` pointing to that Secret and an `endpointURL` to LocalStack. The production manifest keeps `inheritFromIAMRole: true`.
- The kind script (`tools/kind-postgres.sh` or an extension of `kind-base-layer.sh`) must:
  1. start LocalStack with a `backups` bucket;
  2. create the dummy Secret;
  3. patch the `ObjectStore` to use static credentials;
  4. assert WAL files appear after a `pg_switch_wal()`.

### 5. Alert ownership needs a decision (OQ-T20-4)
**Issue ·** AC6 says `CNPGOperatorUnavailable` (and possibly WAL alerts) must be defined, but the brief does not say whether they live here or in task 23.  
**Severity ·** Medium — avoids duplicated or missing rules.  
**Recommendation ·** Lock the frozen brief to:
- T20 defines PrometheusRule resources in `gitops/infrastructure/postgres/` for the Postgres-specific alerts: `CNPGOperatorUnavailable`, `CNPGClusterFailover`, `CNPGWALArchiveFailing`, `CNPGBackupFailed`.
- Task 23 installs Prometheus/Alertmanager and defines the routing/delivery (severity labels, receivers). T20 only supplies the rules with appropriate labels.

### 6. PriorityClass values need a decision (OQ-T20-5)
**Issue ·** AC1 says the operator needs a PriorityClass above workloads, but the brief does not specify the value or where it lives.  
**Severity ·** Medium — scheduling/preemption behavior.  
**Recommendation ·** Lock the frozen brief to:
- Create a platform-wide `postgres-operator` PriorityClass in the postgres layer:
  ```yaml
  value: 1000000
  preemptionPolicy: PreemptLowerPriority
  globalDefault: false
  description: "CNPG operator, above application workloads"
  ```
- Later workload PriorityClasses (e.g., `workload-high` = 100000) stay below this.
- The CNPG operator Deployment uses `priorityClassName: postgres-operator`.

### 7. Layer ordering in `layers.yaml` is not updated
**Issue ·** AC1/L14 requires a `data` layer after `infra-secret-store` and `infra-storage`. The current `layers.yaml` ends at `infra-storage`.  
**Severity ·** High — AC1 cannot be met without this.  
**Recommendation ·** Lock the frozen brief: add `data-postgres` (and later `data-kafka`) as a Flux Kustomization after `infra-storage`:
```yaml
metadata: {name: data-postgres, namespace: flux-system}
spec:
  path: ./infra/platform/gitops/infrastructure/postgres
  dependsOn: [infra-secret-store, infra-storage]
  postBuild:
    substituteFrom:
      - {kind: ConfigMap, name: platform-values}
      - {kind: ConfigMap, name: platform-outputs}
```
Update `test_t17_gitops.py` to know about the new layer path if necessary.

### 8. The CNPG operator and plugin images are not pinned by digest in config
**Issue ·** AC1 and AC8 require every version and digest from config. Config currently has `versions.cnpg: 1.31.0` and `versions.barman_cloud_plugin: v0.16.0` as plain strings, plus `versions.postgres_image` with a digest.  
**Severity ·** High — AC8.  
**Recommendation ·** Lock the frozen brief to add to config:
```yaml
versions:
  cnpg:
    chart: 1.31.0                 # or keep as plain string if using manifests
    image: ghcr.io/cloudnative-pg/cloudnative-pg:1.31.0
    digest: sha256:...
  barman_cloud_plugin:
    image: ghcr.io/cloudnative-pg/barman-cloud:v0.16.0
    digest: sha256:...
```
If the operator is deployed via Helm chart, pin the chart version and override the operator image with the digest. If deployed via vendored upstream manifest, substitute the image reference.

### 9. The Barman plugin deployment form is unspecified
**Issue ·** AC1 says CNPG operator and Barman plugin are Flux-managed and pinned. The brief does not choose Helm vs manifests for either.  
**Severity ·** High — manifest structure.  
**Recommendation ·** Lock the frozen brief to:
- **CNPG operator:** use the upstream Helm chart (`https://cloudnative-pg.github.io/charts`), version from config, with image digest override.
- **Barman Cloud plugin:** vendor the upstream release manifest (it is a short Deployment + CRDs) and substitute the plugin image by digest. The plugin is updated less frequently and the manifest is small; vendoring avoids adding another HelmRepository.

### 10. The `postgres` namespace is already created by T17
**Issue ·** T17 created the `postgres` namespace with PSA `restricted` and default-deny. The brief says T20 owns the namespace, which is now a shared resource.  
**Severity ·** Low — coordination.  
**Recommendation ·** Lock the frozen brief: T17 owns creation of the `postgres` namespace; T20 owns the `CiliumNetworkPolicy` allows inside it. Document this split so a future change does not duplicate the namespace or remove the default-deny.

### 11. Network policies for `postgres` are not specified
**Issue ·** R18 requires allows into `postgres` from the four services and migration jobs on 5432, and egress to the backups bucket (S3), STS, and the API server. The brief lists "the postgres allows" but does not detail them.  
**Severity ·** High — R18 compliance.  
**Recommendation ·** Lock the frozen brief to the following `CiliumNetworkPolicy`s in the `postgres` namespace:
- **Ingress:** from pods labeled `app.kubernetes.io/part-of: auth|crypto|payment|notification` (or from their namespace selectors) on TCP 5432; also from migration job pods.
- **Egress:** to `kube-apiserver` (CNPG operator coordination); to DNS in `kube-system`; to S3 (`*.s3.<region>.amazonaws.com` or the bucket's regional endpoint) and STS (`sts.<region>.amazonaws.com`) on TCP 443.
- The exact label selectors should match what task 22 uses for service pods.

### 12. The ObjectStore destination path and bucket name are unspecified
**Issue ·** AC4 says WAL archived to the backups bucket, but the brief does not say the S3 path format.  
**Severity ·** Low — operational detail.  
**Recommendation ·** Lock the frozen brief:
```yaml
spec:
  configuration:
    destinationPath: s3://<backups-bucket>/postgres/<cluster-name>/
    s3Credentials:  # production only: inheritFromIAMRole; kind: static Secret
    wal:
      compression: gzip
```
The bucket name comes from `platform-outputs` (or `data_bucket_backups` in `platform-values`), the region from `aws_region`.

### 13. The ScheduledBackup schedule and retention are not fully specified
**Issue ·** AC4 says a daily `ScheduledBackup` and 30-day retention. The brief does not specify schedule time or retention mechanism.  
**Severity ·** Low — detail.  
**Recommendation ·** Lock the frozen brief:
- `ScheduledBackup` runs daily at a configurable UTC hour (e.g., 02:00) from `data.postgres.base_backup_hour`.
- Retention is 30 days via the Barman/ObjectStore lifecycle or CNPG backup retention policy. Since the backups bucket is versioned and has lifecycle rules, use CNPG's `backup.retentionPolicy` with `based on window of 30d`.

### 14. Resource sizing for the Cluster is not fully tied to config
**Issue ·** AC7 says values from config. Config has `data.postgres.memory_mib` and `volume_gb`, but the brief does not say how they map to the Cluster.  
**Severity ·** Low — detail.  
**Recommendation ·** Lock the frozen brief:
```yaml
spec:
  instances: 3
  storage:
    size: ${data_postgres_volume_gb}Gi
    storageClass: gp3
  resources:
    requests:
      memory: ${data_postgres_memory_mib}Mi
      cpu: 250m
    limits:
      memory: ${data_postgres_memory_mib}Mi
  postgresql:
    parameters:
      shared_buffers: "${data_postgres_shared_buffers_mb}MB"
      max_connections: "100"
      archive_timeout: ${data_postgres_archive_timeout_s}s
```
Add `shared_buffers_mb` to config or derive it (e.g., 25% of memory).

### 15. The kind test location is not decided
**Issue ·** The brief says "one kind test" and lists `kind-base-layer.sh` or a new `kind-postgres.sh` as files to modify.  
**Severity ·** Medium — CI structure.  
**Recommendation ·** Lock the frozen brief to a new `tools/kind-postgres.sh` that:
- reuses the T17 kind base-layer setup (or assumes it has run);
- applies the `data-postgres` layer;
- starts a LocalStack stand-in for S3;
- waits for three healthy instances;
- verifies TLS-only access and cross-database rejection;
- forces a WAL switch and asserts a WAL object appears in the stand-in bucket.
Keep the T17 `base-layer` job focused on T17; add a separate CI job for T20.

### 16. The S2 handoff rule about synchronous replication is not reflected
**Issue ·** The S2 drill says "One instance cannot carry `synchronous`; scaling down must drop it." The brief does not mention this constraint.  
**Severity ·** Low — important for later scaling but not for initial 3-instance deployment.  
**Recommendation ·** Lock the frozen brief to the S2-proven synchronous settings:
```yaml
synchronous:
  method: any
  number: 1
  dataDurability: preferred
```
Document that scaling to 1 instance requires removing the `synchronous` block, and that task 26's PITR drill must verify this behavior.

### 17. The `CNPGOperatorUnavailable` alert criteria are not specified
**Issue ·** AC6 mentions the alert but not its rule.  
**Severity ·** Low — detail.  
**Recommendation ·** Lock the frozen brief:
```yaml
alert: CNPGOperatorUnavailable
expr: kube_deployment_status_replicas_available{namespace="cnpg-system",deployment="cnpg-controller-manager"} == 0
for: 5m
labels: {severity: critical}
annotations:
  summary: "CNPG operator has no available replicas"
```
Add similar rules for cluster failover and WAL archiving.

### 18. The `[L]` list should be explicit
**Issue ·** The brief says "[L] listed" but does not list them.  
**Severity ·** Low — documentation.  
**Recommendation ·** Inline the `[L]` items:
- Real S3 WAL archiving and backup with the backups bucket lifecycle.
- Real IRSA/Pod Identity credential injection for Barman.
- PITR drill (task 26).
- Failover across zones under load.
- Prometheus/Alertmanager routing of Postgres alerts (task 23).

---

## Open Questions

All five OQs need resolution before Phase 5. Proposed resolutions:
- **OQ-T20-1:** `<service>_owner` and `<service>_app` roles; migrations run by task 22 using owner credentials.
- **OQ-T20-2:** eight SSM parameters under `/<project>/<env>/postgres/<role>/password`; ESO syncs them to `postgres` and service namespaces.
- **OQ-T20-3:** production uses `inheritFromIAMRole`; kind uses LocalStack + static Secret patched into the ObjectStore.
- **OQ-T20-4:** T20 defines PrometheusRule resources; task 23 routes/delivers them.
- **OQ-T20-5:** `postgres-operator` PriorityClass with value 1,000,000, above workload classes.

Until these are locked, Phase 5 cannot proceed with confidence.
