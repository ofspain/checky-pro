# infra · T20 · Phase 4 — Frozen Brief

Frozen on the recommended defaults. Kimi's phase-3 findings were checked against the source.

## Kimi's phase 3: verdicts

| # | Verdict | Note |
|---|---|---|
| 1 open questions | Accept | Answered below |
| 2 roles | Accept | D03 |
| 3 SSM passwords | Accept, changed | D04: no task writes them today, and ESO may only read SSM (L13), so a tool writes them |
| 4 Barman IRSA; kind stand-in | Accept | D05, D09 |
| 5 PrometheusRules here | **Reject** | L15 is VictoriaMetrics, installed by task 23. Its rule CRD does not exist until then, so a rule here would stop this layer reconciling. D08 records the expressions for task 23 |
| 6 PriorityClass | Accept, changed | D06 |
| 7 the layer | Accept | D02 |
| 8, 9 versions; Helm | Accept | D01: both from the CNPG Helm repository (one source; the plugin also has a chart, 0.9.0), digests in the tag (measured: both charts print `repository:tag`) |
| 10 the namespace is T17's | Accept | D07 |
| 11 allows | Accept | D07 |
| 12 destination | Accept | D05: the bucket name as a deploy output |
| 13 schedule and retention | Accept | D05 |
| 14 sizing from config | Accept, in part | D02. `shared_buffers` stays at Postgres's default: no source gives a value |
| 15 a separate kind test | Accept, changed | D09: an extension of T17's script, so the base layer is not rebuilt twice |
| 16 synchronous | Accept | D02, and the README note |
| 17 the alert expression | Accept | D08 (design §6: `> 2m`, not 5m) |
| 18 [L] | Accept | D10 |

## Decisions

- **D01 Delivery.** HelmRepository `cnpg` (https://cloudnative-pg.github.io/charts), namespace `cnpg-system`.
  - **Charts:** `cloudnative-pg` 0.30.0 (app 1.31.0) and `plugin-barman-cloud` 0.9.0 (v0.16.0).
  - **Images by digest**, measured 2026-12-30, all arm64:
    - operator `sha256:6ed63fb1…9293e`;
    - plugin `sha256:6404a416…35882`;
    - sidecar `sha256:c669259e…386d0`.
  - **Config:** `versions.data_charts` and `versions.data_images` (the T17 shape). The plain `versions.cnpg` and
    `barman_cloud_plugin` stay as the app versions S2 measured.

- **D02 `themistra-pg`** (L7), in `postgres`:
  - 3 instances (config), the S2 Postgres image by digest;
  - required anti-affinity on `topology.kubernetes.io/zone`;
  - `storageClass: gp3` at `volume_gb`;
  - memory request equals limit, at `memory_mib` (L17); CPU request from config;
  - `synchronous: {method: any, number: 1, dataDurability: preferred}`;
  - the isolation check on, with its timeout from config (L7: "set explicitly in config");
  - `enableSuperuserAccess: false`;
  - `archive_timeout` from config.
  - **Layer `data-postgres`:** depends on `infra-secret-store` and `infra-storage`.

- **D03 Databases and roles.**
  - Four `Database` CRs: auth, crypto, payment, notification.
  - Eight managed roles, `<svc>_owner` (owns the database; migrations) and `<svc>_app` (runtime). Task 22 grants
    `_app` its privileges.
  - **`pg_hba`** (S2):
    1. `hostnossl all all all reject`;
    2. per service, `hostssl <svc> <svc>_owner,<svc>_app all scram-sha-256`;
    3. `hostssl all <every service role> all reject`.

- **D04 Passwords.** SecureString parameters at `/<project>/<env>/postgres/<role>` (inside T09's ESO path),
  written once by `tools/postgres-passwords.py <env>`. It creates absent ones only, never overwrites, and runs at
  task 11/14 with `AWS_PROFILE`.
  - ESO syncs all eight into `postgres` as `kubernetes.io/basic-auth` Secrets, which CNPG reads.
  - ESO syncs each service's two into its own namespace, for task 22.
  - Passwords survive a cluster rebuild, so a restore keeps working credentials.

- **D05 Backups** (L12, R8, R9).
  - **ObjectStore `backups`:**
    - `destinationPath: s3://${backups_bucket}/postgres/`;
    - `inheritFromIAMRole: true`;
    - `wal.compression: gzip`;
    - `retentionPolicy: ${data_postgres_base_backup_retention_days}d`.
  - **Credentials:** the Cluster's service account `themistra-pg` carries T09's `postgres-backup` role
    (`serviceAccountTemplate`). The webhook injects its credentials into the instance pods and the plugin's
    sidecar.
  - **`ScheduledBackup` `daily`:** method `plugin`, schedule from config (`base_backup_schedule`, 02:00 UTC).
  - **The bucket name:** a new data-stack output `BackupsBucketName`, carried by `inventory.py` into
    `platform-outputs` and validated like T15's.

- **D06 Priority.** PriorityClass `data-operators`, value 1000000, not the global default. The CNPG operator and
  the plugin use it. Workloads keep the default (0) until task 22 sets theirs below it.

- **D07 Network** (R18). T17 owns the `postgres` namespace; T20 adds its allows (Cilium).
  - **`postgres`:**
    - ingress 5432 from the auth, crypto, payment and notification namespaces (services and their migration
      jobs), and from its own instances (replication);
    - ingress 8000 from `cnpg-system` (the operator's status checks);
    - egress to its own instances on 5432;
    - egress to the API server and DNS;
    - egress to `sts.<region>` and the regional S3 endpoints (`s3.<region>…`, `*.s3.<region>…`) on 443;
    - egress to `cnpg-system`'s plugin on its gRPC port.
  - **`cnpg-system`:** a new namespace, restricted, default deny.
    - ingress from the API server (webhooks);
    - ingress from `postgres` to the plugin;
    - egress to the API server, DNS, and `postgres` on 8000 and the plugin port.

  The kind run proves the allows are sufficient: replication, WAL archiving and backups have to work through them.

- **D08 Alerts:** for task 23, recorded in the README.
  - `CNPGOperatorUnavailable`: no available operator replica `> 2m` (design §6).
  - `WALArchiveAge > 10m` and `WALArchiveFailing` (R8).
  - `PostgresNoSynchronousStandby`.

- **D09 The kind test.** T17's script gains a data stage:
  - 1 control-plane and 3 workers, each worker labelled with one of config's zones;
  - LocalStack (S2's pin) as the S3 stand-in;
  - the staged copy uses static dummy credentials and an endpoint, `standard` for `gp3`, and no `infra-storage`
    dependency.
  - **Asserts:**
    - three instances Ready, on three zones;
    - a synchronous standby;
    - `auth_app` connects to `auth` over TLS, and is refused without TLS and to `payment`;
    - after `pg_switch_wal()`, a WAL object lands in the stand-in;
    - an on-demand `Backup` completes.

- **D10 [L]:**
  - real S3 through IRSA;
  - the bucket's lifecycle with retention;
  - the PITR drill (task 26);
  - zone failover under load;
  - the alerts (task 23);
  - the passwords tool against real SSM.

- **D11 Lean:** the kind test plus lint and the suites; no mutation rows.
