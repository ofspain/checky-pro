# infra · T20 · Phase 2 — Task Implementation Brief

**Task:** T20, Postgres on CloudNativePG.

**Scope:**
- **In:**
  - the CNPG operator and the Barman Cloud plugin (HelmRelease or manifests, by digest);
  - the PriorityClass;
  - Cluster `themistra-pg`;
  - the four databases and roles;
  - passwords from SSM;
  - the ObjectStore, WAL archive and ScheduledBackup;
  - the `postgres` allows;
  - a Flux layer `data-postgres`;
  - the config values;
  - one kind test.
- **Out:**
  - the services' own connection settings (task 22);
  - the alert rules' delivery (task 23);
  - the PITR drill (task 26).

**Rules:** L7; L12; R8; R9; R18; R19; L14; R35; the S2 handoff.

**Dependencies:**
- T17: the namespace, ESO, the webhook, gp3, cert-manager (the plugin needs it);
- T09: the backup role;
- S2's working manifests.

**Files:**
- new: `gitops/infrastructure/postgres/` and a layer in `layers.yaml`;
- modified: config and the schema (the operator and plugin images and digests), `test_t17_gitops` (if layers
  change), `kind-base-layer.sh` or a new `kind-postgres.sh`, the READMEs.

**Not modified:** spec/, the services, the CDK stacks (unless a grant is missing).

**Acceptance criteria:** AC1–AC7 (phase 1).

**Tests:**
- in kind: three healthy instances; TLS-only access; WAL in an S3 stand-in;
- lint, the suites, `check_literals`.

**Open questions:** OQ-T20-1 to OQ-T20-5, for phase 3.
