# infra · T20 · Phase 0 — Repository Understanding

## What exists

- **T17's base layer:**
  - namespace `postgres` (restricted, default-deny);
  - cert-manager;
  - the pod-identity webhook;
  - ESO with `ClusterSecretStore ssm`;
  - `gp3` (Retain, WaitForFirstConsumer);
  - the IMDS deny;
  - `tools/kind-base-layer.sh`.
- **Config `data.postgres`:** instances 3, volume 20 GB, memory 768 MiB, `archive_timeout` 60 s, retention 30 d,
  operator 1 CPU / 512 MiB.
- **Versions:** `cnpg` 1.31.0, `barman_cloud_plugin` v0.16.0, the Postgres image `18-minimal-trixie` by digest
  (S2). There are no digests yet for the operator or the plugin.
- **T09:** role `postgres-backup`, trusted by `postgres:themistra-pg`, with read and write on the `backups`
  bucket.
- **S2 (`spikes/s2-data/`, `drills/2026-12-26-s2-data.md`):**
  - a working CNPG and Barman cluster in kind with LocalStack S3;
  - `synchronous: {method: any, number: 1, dataDurability: preferred}`;
  - `pg_hba` reject-first;
  - managed roles and `Database` CRs;
  - the handoff rules: one instance cannot carry `synchronous`; `pg_hba` order; LocalStack needs 768 MiB.
- **Design:**
  - L7: three instances, one per AZ, quorum synchronous, isolation check on;
  - L12: the Barman Cloud plugin, WAL every 60 s, daily base backup, 30 days;
  - alerts: `WALArchiveAge`, `PostgresNoSynchronousStandby`, and others (task 23);
  - flows: services → postgres, migration jobs → postgres.

## Known unknowns

- The four databases and roles: names, owners, and app vs owner (S2 used `payment_owner` and `payment_app`).
- Passwords: generated where, and stored in SSM (ESO) for the services?
- Barman credentials: web identity via `themistra-pg`'s service account (IRSA). Does the plugin sidecar use it?
- The `CNPGOperatorUnavailable` alert: here, or in task 23?
