# infra · T20 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T20 — Postgres on CloudNativePG |
| **Spec section** | Cluster platform (Flux), `R8`, `R9`, `package.md` §8 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/09-review-resolution.md`, `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

**Task statement (verbatim):**
> **Postgres.** CloudNativePG operator and the Barman Cloud plugin; cluster `themistra-pg` (three instances, anti-affinity by zone, TLS); the four databases and roles; WAL archive and daily backups (R8, R9). The operator is sized explicitly (S2: limits 1 CPU / 512 Mi), runs under a PriorityClass above the workloads, and `CNPGOperatorUnavailable` pages (owner 2026-12-26: failover is the operator's job; starved in S2 run 4, it never promoted). Handoff rules from `infra/platform/drills/2026-12-26-s2-data.md`.

---

## Method

Reviewed the Phase 10 test manifest, the Phase 9 resolutions, and the actual test surfaces: `tools/kind-base-layer.sh` (T20 extensions), `tools/tests/test_t20_postgres.py`, `tools/tests/test_t20_passwords.py`, `tools/tests/test_t17_gitops.py`, `tools/tests/test_t17_outputs.py`, `cdk/tests/test_t17_outputs.py`, `tools/check_literals.py`, and the `infra.yml` CI jobs. No code was changed.

The suite covers the critical path well: the kind run proves the operator, cluster, TLS, `pg_hba`, cross-database rejection, WAL archiving, and on-demand backups; the static tests lock down databases, roles, passwords, secrets, and `pg_hba` ordering; `render --check`, `check_literals`, and the variable-substitution test protect AC7. The gaps below are the remaining places where a regression could slip through.

---

## Coverage snapshot

| AC | What is tested | Status |
|---|---|---|
| AC1 operator + plugin | kind: `data-postgres-operator` Ready; digest check covers `cnpg-system` + `postgres` | Good, but operator sizing/priority not asserted |
| AC2 cluster | kind: 3 zones, ≥1 synchronous standby; static: `Database` owners | Good, but `enableSuperuserAccess` and exact quorum block not asserted |
| AC3 databases/roles/passwords | kind: `auth_owner` TLS, plain refusal, cross-db refusal, `auth_app` CONNECT refusal; static: 4 DBs, 8 roles, 16 secrets, `pg_hba` order | Good, but only the `auth` database is exercised live |
| AC4 backups | kind: WAL archived, on-demand `Backup` completed; `[L]` IRSA/real S3/retention | Good, but `ObjectStore`/`ScheduledBackup` fields and Cluster reference are not statically asserted |
| AC5 network + PSA | kind: all traffic passes through allows in restricted namespaces; static: all namespaces restricted + default-deny | Good, but no negative network tests for Postgres or operator webhooks |
| AC6 alerts | Deferred to task 23 (D08) | Untested by design here |
| AC7 config | `render --check`, `check_literals`, `test_t17_gitops` variable substitution | Good |
| D04 password tool | `test_t20_passwords`: names/key/region, create-once, no overwrite, randomness | Good, but `main()` and all 8 parameters are not exercised |
| D05 outputs | cdk + tools tests: `BackupsBucketName`, SSM path, refusals | Good |

---

## Gaps and recommendations

### TR01 — Operator sizing and PriorityClass are not asserted in kind
**Why it matters:** S2 run 4 showed a starved operator failed to promote a standby. The fix is explicit 1 CPU / 512 Mi limits and the `data-operators` PriorityClass. The kind test only waits for `Ready`; it would not catch a chart regression that dropped the priority class or shrank the limits.

**Suggested test:** In `kind-base-layer.sh`, after `data-postgres-operator` is Ready, assert:

```bash
kc -n cnpg-system get deployment cloudnative-pg \
  -o jsonpath='{.spec.template.spec.priorityClassName}' | grep -qx data-operators
kc -n cnpg-system get deployment cloudnative-pg \
  -o jsonpath='{.spec.template.spec.containers[0].resources.limits.cpu}' | grep -qx '1'
kc -n cnpg-system get deployment cloudnative-pg \
  -o jsonpath='{.spec.template.spec.containers[0].resources.limits.memory}' | grep -qx '512Mi'
```

Also assert the Barman plugin pods carry the same `priorityClassName`.

---

### TR02 — `enableSuperuserAccess: false` has no test
**Why it matters:** AC2/TLS-only Postgres should not expose a superuser account. If this field were accidentally removed or set to `true`, CNPG would create a `postgres` secret and no existing test would fail.

**Suggested test:** Add a static assertion in `test_t20_postgres.py`:

```python
self.assertFalse(cluster["spec"]["enableSuperuserAccess"])
```

---

### TR03 — The exact quorum-synchronous block is not asserted
**Why it matters:** The S2 handoff specifies `ANY 1 ("pg-2","pg-3")` and the design locks quorum synchronous replication. The kind test accepts any `sync_state in ('quorum','sync')`, so a misconfiguration that used plain synchronous replication would still pass.

**Suggested test:** Add a static assertion in `test_t20_postgres.py` that the `synchronous` block contains `method: any`, `number: 1`, and `dataDurability: preferred` (or the exact rendered form from `cluster.yaml`). Alternatively, query `synchronous_standby_names` in kind and assert it starts with `ANY 1`.

---

### TR04 — Only the `auth` database is exercised live
**Why it matters:** AC3 requires each service to own exactly one database and the `pg_hba` lines are per-service. The kind test only connects `auth_owner` to `auth` and rejects `payment`. A bug that accidentally allowed `auth_owner` into `crypto` or `notification`, or that misconfigured the `crypto`/`payment`/`notification` `pg_hba` lines, would not be caught.

**Suggested test:** Extend the kind probe to attempt `auth_owner` connections to `crypto`, `payment`, and `notification`, asserting that only `auth` succeeds and the others are rejected with `no pg_hba.conf entry`. Also assert that each service's owner secret exists in its namespace (already covered statically, but a kind smoke test makes it end-to-end).

---

### TR05 — `ObjectStore` and `ScheduledBackup` fields are not statically tested
**Why it matters:** AC4 depends on the ObjectStore using IRSA (`inheritFromIAMRole: true`), writing to the backups bucket, and the ScheduledBackup using the plugin on the configured cron. A typo in `s3Credentials`, `destinationPath`, `pluginConfiguration.name`, or `schedule` would only surface in kind if the backup happened to fail, and some errors (e.g., a wrong but syntactically valid cron) might not fail at all.

**Suggested test:** Add assertions in `test_t20_postgres.py` (or a new `test_t20_backups.py`) for:

- `ObjectStore.spec.configuration.s3Credentials.inheritFromIAMRole == true`
- `ObjectStore.spec.configuration.destinationPath == "s3://${backups_bucket}/postgres/"`
- `ObjectStore.spec.retentionPolicy == "${data_postgres_base_backup_retention_days}d"`
- `ScheduledBackup.spec.schedule == "${data_postgres_base_backup_schedule}"`
- `ScheduledBackup.spec.method == "plugin"`
- `ScheduledBackup.spec.pluginConfiguration.name == "barman-cloud.cloudnative-pg.io"`

---

### TR06 — The Cluster-to-ObjectStore reference is not tested
**Why it matters:** The Cluster's plugin parameters must name the ObjectStore (`barmanObjectName: backups`). If the ObjectStore name or the reference drifts, WAL archiving and backups stop.

**Suggested test:** In `test_t20_postgres.py`, assert:

```python
object_stores = {d["metadata"]["name"] for d in of("ObjectStore")}
plugin = cluster["spec"]["plugins"][0]
self.assertEqual(plugin["name"], "barman-cloud.cloudnative-pg.io")
self.assertIn(plugin["parameters"]["barmanObjectName"], object_stores)
```

---

### TR07 — No negative network tests for Postgres
**Why it matters:** AC5 says only the four services, migration jobs, the operator, and intra-cluster replication can reach Postgres. The kind test proves the allowed path works, but it does not prove the default-deny/Cilium policy blocks an unauthorized source (e.g., a pod in `default`) or an unauthorized destination (e.g., a Postgres pod reaching the public internet).

**Suggested test:** In `kind-base-layer.sh`, after the probe:

1. Run a pod in `default` and assert it cannot connect to `themistra-pg-rw.postgres.svc:5432`.
2. From a Postgres instance pod, assert it cannot reach an external IP/port that is not S3/STS/API-server/DNS (e.g., `1.1.1.1:443`).

---

### TR08 — The operator webhook admission surface has no negative test
**Why it matters:** The `cnpg-system` CiliumNetworkPolicy intentionally admits `remote-node` and `host` to the webhook port because Cilium cannot attribute cross-node API-server traffic. This is a security trade-off (IR03 in Phase 8). There is no test that verifies the port is restricted to 9443 only, or that other ports are not reachable from `host`/`remote-node`.

**Suggested test:** Add a static test (or kind negative control) that the operator CiliumNetworkPolicy:

- only allows ingress on port `9443` from `kube-apiserver`/`remote-node`/`host`;
- does not allow any other ingress from those entities;
- still default-denies everything else.

---

### TR09 — AC6 alert rules are untested
**Why it matters:** The task statement explicitly requires `CNPGOperatorUnavailable` to page. Phase 9 deferred the `PrometheusRule` CRs to task 23 because the CRD is not yet available, so there is currently nothing to test.

**Suggested test:** Once task 23 installs the `PrometheusRule` CRD, add a static test that a `PrometheusRule` named `cnpg-operator` (or similar) exists in `gitops/infrastructure/postgres/` and contains an alert named `CNPGOperatorUnavailable` with a severity of `critical` or `page`.

---

### TR10 — The password tool's `main()` entry point is not tested
**Why it matters:** `test_t20_passwords.py` tests the helper functions `parameters()` and `write()`, but it does not test that `main()` wires them together correctly. A regression in argument parsing, environment handling, or the print/output format would not be caught.

**Suggested test:** Add a test that calls `pw.main()` with a stubbed boto3 client (and monkey-patched `sys.argv`) and asserts that:

- `parameters()` is called with the environment name;
- `write()` is called with the returned client, key, and names;
- the script exits successfully and reports the counts of created and kept parameters.

---

### TR11 — The password tool's create/keep test only exercises two of eight roles
**Why it matters:** The test uses a two-name list to prove one create and one keep. It does not prove that all eight role parameters are generated, that all eight are passed to `put_parameter`, or that the order is stable.

**Suggested test:** Parametrize or extend the test to use all eight `/themistra/prod/postgres/<role>` names, asserting that `write()` returns the expected created and kept lists and that each call uses the correct `Name` and `KeyId`.

---

### TR12 — No must-fail fixture for the data-layer digest check
**Why it matters:** Phase 9 accepted IR04 (extend the digest check to `cnpg-system` and `postgres`) but rejected the must-fail fixture as scaffolding. The other digest-heavy checks in CI have must-fail fixtures. Without one, a future change that accidentally exempts the `postgres` namespace or changes the regex would not be caught.

**Suggested test:** Add a static or kind must-fail test. The simplest is a kind step that temporarily applies a Pod with an unpinned image in `cnpg-system` or `postgres` and asserts the digest-check logic flags it. If that is too heavy, add a Python unit test that feeds a pod JSON with/without `@sha256:` to the same JSONPath logic used in `kind-base-layer.sh`.

---

### TR13 — The IRSA service-account annotation is not tested
**Why it matters:** AC4/IRSA depends on the Cluster's `serviceAccountTemplate` annotating the instance SA with the `postgres-backup` role ARN. A drift in the annotation key or role name would break backups in AWS without failing in kind (LocalStack uses static credentials).

**Suggested test:** Add a static assertion in `test_t20_postgres.py`:

```python
self.assertEqual(
    cluster["spec"]["serviceAccountTemplate"]["metadata"]["annotations"]["eks.amazonaws.com/role-arn"],
    "arn:aws:iam::${aws_account_id}:role/${roles_postgres_backup}")
```

---

### TR14 — Operator/plugin chart versions are not explicitly tied to config
**Why it matters:** `check_literals.py` may catch a hardcoded chart version, but there is no explicit test that the `HelmRelease` chart versions equal `versions.data_charts.cloudnative_pg` and `versions.data_charts.plugin_barman_cloud`. A mismatch between the rendered `platform-values` and the HelmRelease would only show up during reconciliation.

**Suggested test:** In `test_t20_postgres.py`, assert:

```python
for hr, want in (("cloudnative-pg", "${versions_data_charts_cloudnative_pg}"),
                 ("plugin-barman-cloud", "${versions_data_charts_plugin_barman_cloud}")):
    ...
```

Or extend `test_t17_gitops` to verify that every `${versions_data_charts_*}` and `${versions_data_images_*}` variable used in `postgres-operator/` is present in `platform-values` (the existing substitution test already does this generically, but an explicit assertion makes the intent visible).

---

## Summary

The T20 test suite is solid for the happy path and the highest-risk regressions (TLS, `pg_hba`, roles, WAL, base backup, operator readiness). The most valuable additions before sign-off are:

1. **TR01** — assert operator resources and PriorityClass in kind.
2. **TR05 + TR06** — add static ObjectStore/ScheduledBackup/Cluster-plugin assertions.
3. **TR07** — add negative network controls for Postgres.
4. **TR13** — assert the IRSA service-account annotation.

The rest are smaller hardening items or future tests gated on task 23 (TR09) and `[L]` real-S3 validation.
