# infra · T20 · Phase 1 — Specification Extraction

## Rules

- **L7:**
  - three instances, one per zone (required anti-affinity on `topology.kubernetes.io/zone`);
  - quorum synchronous replication, `any 1`, `dataDurability: preferred`;
  - the isolation check on, with its liveness timeout from config;
  - gp3 volumes.
- **L12, R8, R9:**
  - the Barman Cloud plugin to the backups bucket;
  - `archive_timeout` 60 s;
  - a daily base backup (`ScheduledBackup`);
  - 30-day retention;
  - the PITR drill is [L] (task 26).
- **Task 20:**
  - the operator at limits 1 CPU / 512 MiB;
  - a PriorityClass above the workloads;
  - the `CNPGOperatorUnavailable` alert.
- **R18:** allows into `postgres` from the four services and migration jobs, on 5432; egress to the backups bucket
  (S3), STS, and the API server.
- **R19:** CNPG's pods run restricted.
- **L14:** a `data` layer after `infra-secret-store` and `infra-storage`.
- **S2 handoff:** `pg_hba` order; never `synchronous` on one instance.

## Acceptance criteria

- **AC1:** the CNPG operator and the Barman Cloud plugin are Flux-managed, pinned by digest, the operator sized and
  prioritised.
- **AC2:** `themistra-pg`: 3 instances, zone anti-affinity, TLS-only `pg_hba`, synchronous replication, the
  isolation check.
- **AC3:** four databases (auth, crypto, payment, notification), each with its owner and app roles. Passwords from
  SSM through ESO.
- **AC4:** WAL archived to the backups bucket by the plugin, with web-identity credentials; a daily
  `ScheduledBackup`; 30-day retention.
- **AC5:** network allows per §4c; PSA restricted holds.
- **AC6:** `CNPGOperatorUnavailable` (and the WAL alerts?) defined.
- **AC7:** values from config.

## Tests (lean)

One kind run on T17's base:
- three instances become healthy;
- a service role connects over TLS, and is refused without TLS;
- WAL reaches an S3 stand-in.

[L]: real S3 with IRSA, the PITR drill, failover across zones.

## Open questions (for phase 3)

- **OQ-T20-1:** role names and the owner/app split; who runs migrations.
- **OQ-T20-2:** passwords: random values in SSM (created by whom?), synced by ESO into each service's namespace and
  `postgres`?
- **OQ-T20-3:** Barman credentials through IRSA (`inheritFromIAMRole`), and the S3 stand-in in kind.
- **OQ-T20-4:** alerts here, or in task 23 (which installs Prometheus/Alertmanager)?
- **OQ-T20-5:** the PriorityClass values (the platform vs the workloads), and where they live.
