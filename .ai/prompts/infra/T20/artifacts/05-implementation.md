# infra · T20 · Phase 5 — Implementation

## Deliverable

- **`gitops/infrastructure/postgres-operator/`** (layer `data-postgres-operator`, after `infra-secret-store` and
  `infra-storage`):
  - namespace `cnpg-system`: restricted, default deny, with the operator's allows;
  - PriorityClass `data-operators` (1000000);
  - HelmRepository `cnpg`;
  - HelmReleases `cloudnative-pg` (0.30.0, image by digest, 1 CPU / 512 MiB from config) and
    `plugin-barman-cloud` (0.9.0, plugin and sidecar by digest).
- **`gitops/infrastructure/postgres/`** (layer `data-postgres`):
  - Cluster `themistra-pg` (D02, D03);
  - four `Database`s;
  - 16 `ExternalSecret`s: 8 in `postgres`, 2 in each service's namespace;
  - ObjectStore `backups` (IRSA, gzip, retention) and ScheduledBackup `daily`;
  - CiliumNetworkPolicy `themistra-pg` (D07).
- **Config:**
  - `versions.data_charts`, `versions.data_images`;
  - `data.postgres.{cpu_request, liveness_probe_timeout_s, base_backup_schedule}`;
  - the schema.
- **render:** `ssm_parameter_path`.
- **CDK:** the data stack's `BackupsBucketName`. `inventory.py` adds `backups_bucket` to `platform-outputs`,
  validated.
- **`tools/postgres-passwords.py`:** writes each role's SecureString once.
- **T17 fix (found here):** every webhook allow also admits `remote-node` and `host`. Across nodes, Cilium labels
  the API server's calls `remote-node`, and cert-manager never installed on four nodes.

## Test scaffolding

- `tools/kind-base-layer.sh`'s data stage: three zoned workers, LocalStack, ESO's fake provider, `standard` for
  `gp3`, and a probe's egress allow.
- `ci-versions.env`: `LOCALSTACK_IMAGE` (S2's pin).
- The CI job timeout goes to 75 minutes, and kubeconform's skip list gains the new custom kinds.
- `tools/tests/test_t20_{postgres,passwords}.py`, and the T17 and T12 tests widened.

## Deviation

The kind probe connects as `auth_owner`, not `auth_app`. `auth_app` has no `CONNECT` until task 22's migrations
grant it (measured: `permission denied for database "auth"`). Recorded for task 22 in `gitops/README.md`.
