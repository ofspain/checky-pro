# infra · T20 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Lean, per the owner (2026-12-30): behaviour run for real; no re-assertion of a file's own values, no fixtures.

| Gap | Verdict | Reason |
|---|---|---|
| TR07 no negative network test | **Accept (run 7 PASS)** | kind: a pod in `default` (outside the four service namespaces) cannot reach `themistra-pg-rw:5432`. The probe in `auth` can, which is the control |
| TR01 operator sizing and priority | **Reject** | `data-postgres-operator` Ready means Flux applied the HelmRelease. Re-reading the values the file sets is a re-assertion |
| TR02, TR03, TR05, TR06, TR08, TR13, TR14 static asserts | **Reject** | Each restates a value in its own file. The live run exercises the behaviour: synchronous standbys measured; WAL and a backup through the ObjectStore the Cluster names; Postgres reached only through its allows |
| TR04 the other three databases | **Reject** | The `payment` refusal exercises the one `pg_hba` line that rejects every service role at every other database |
| TR09 alerts | **Task 23** | Frozen D08 |
| TR10 the password tool's `main()` | **Reject** | Argument parsing and printing. `write()` and `parameters()` are tested |
| TR11 all eight names | **Reject** | `parameters()`'s test already asserts all eight names; `write()`'s create and keep logic is name-independent |
| TR12 a must-fail digest fixture | **Reject** | Scaffolding |

## Traceability

| Requirement | Evidence | Tests |
|---|---|---|
| AC1 operator and plugin | `postgres-operator/` | kind: Ready; digests on the running pods |
| AC2 cluster (L7) | `postgres/cluster.yaml` | kind: three instances on three zones; quorum standbys |
| AC3 databases, roles, passwords | `cluster.yaml`, `databases.yaml`, `passwords.yaml`, `tools/postgres-passwords.py` | kind: owner over TLS with ESO's password; refused without TLS, at payment, and `auth_app` before grants. `test_t20_postgres`, `test_t20_passwords` |
| AC4 backups (R8, R9) | `backups.yaml` | kind: WAL archived; a base backup completed. **[L]:** IRSA, S3, retention, schedule |
| AC5 network, PSA (R18, R19) | `network.yaml`, `cnpg-system` | kind: everything runs restricted, through its allows; `default` is refused (TR07) |
| AC6 alerts | README (D08) | task 23 |
| AC7 config | config, render | `test_t17_gitops`, `check_literals`, `render --check` |

**Remaining for others:**
- **task 22:** `_app` grants, service egress, a pod label for the 5432 allow;
- **task 23:** the alerts and the 9187 scrape;
- **task 26:** PITR;
- **task 11/14:** run `postgres-passwords.py`.
