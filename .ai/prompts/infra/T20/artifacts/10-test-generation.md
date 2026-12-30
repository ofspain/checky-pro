# infra · T20 · Phase 10 — Test Manifest

Lean (D11): the kind run, plus the suites and lint.

| AC | Test |
|---|---|
| AC1 operator and plugin | kind: `data-postgres-operator` Ready. Images by digest (config; `check_literals`) |
| AC2 cluster | kind: Ready; three instances on three zones; at least one synchronous standby |
| AC3 databases, roles, passwords | kind: `auth_owner` with ESO's password over TLS; refused without TLS (`pg_hba`) and at `payment`. `test_t20_postgres`: 4 databases, 8 roles, 16 secrets, `pg_hba` order |
| AC4 backups | kind: WAL in the stand-in after `pg_switch_wal()`; an on-demand plugin `Backup` completes. **[L]:** IRSA, real S3, retention |
| AC5 network, PSA | kind: everything above passes through the allows, in restricted namespaces |
| AC6 alerts | Recorded for task 23 (D08) |
| AC7 config | `test_t17_gitops` (variables), `check_literals`, `render --check` |
| D04 tool | `test_t20_passwords`: names, key and region from config; creates once and never overwrites; random values |
| D05 output | cdk `test_t17_outputs` (`BackupsBucketName`, the SSM path); tools `test_t17_outputs` (refusals) |

## Added in phase 9

- **IR01:** kind: `auth_app` is refused with `permission denied for database "auth"` until task 22's grant.
- **IR04:** the kind digest check covers `cnpg-system` and `postgres`.

**Status at this commit:** run 4 of the kind test (this tree) is running; its result follows. Run 2 passed up to
the probe; run 3 is void (09).
