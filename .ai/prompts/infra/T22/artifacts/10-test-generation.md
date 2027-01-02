# infra · T22 · Phase 10 — Test Manifest

Lean (D12): the kind `apps` stage, one static test file, lint, and the suites. No production code changed in this
phase. The behavioural evidence is CI run 21 (53147012371, all 12 jobs green), whose `apps` job posted each `ok:`
line as a public notice.

## Behavioural: `KIND_STAGES=apps tools/kind-base-layer.sh` (plan 06 B1–B6)

| # | Verifies | Run 21's line |
|---|---|---|
| B1 | R29 order | "auth migrated at 13:56:48Z, its pods came after (13:57:08Z)"; payment the same (13:57:38Z) |
| B2 | D04, phase 7 S5 | "auth's migrations reached the cluster unchanged (2 $$ kept)"; payment the same |
| B3 | R30, R31, D06 | "auth 2/2 Ready on 2 nodes"; "payment 2/2 Ready on 2 nodes" |
| B4 | D05, phase 9 K2 | "auth_app reads auth.account_role_templates"; "refused DDL in auth"; "refused Flyway's history" |
| B5 | R33, D08, D10 | "gateway got auth's JWKS, kid k-t22 (the key ESO delivered)"; "default refused (exit code 124)" |
| B6 | R29 failure | "the broken migration failed"; "apps-payment-migrate not Ready … stalled resources: [Job/payment/payment-migrate-t22broken"; "payment held at generation 1, 2 copies still Ready" |

Also: every layer Ready in order (`apps-auth-migrate` → `apps-auth` → `apps-payment-migrate` → `apps-payment`),
under default-deny, in restricted namespaces (T17's checks in the same job).

## Static: `tools/tests/test_t22_apps.py`

| Class | Verifies | Expected values from |
|---|---|---|
| `EnvTest` (S1–S3) | every env var binds a property; every local-only value is overridden; containerPort = `server.port` | each service's `application{,-prod}.properties` |
| `LayerTest` | `apps-crypto` suspended until FU-T22-1/2; `apps-crypto-migrate` not; dependency order | the frozen brief D01 |
| `MigrationTest` (S4, S5) | ConfigMap = source SQL plus the named callbacks (auth, payment, crypto); substitution off; the Job/ConfigMap hash; `-schemas=` | `db/migration/`, auth's `spring.flyway.schemas`, `infra/local/compose.yaml` |
| `PinTest` (S6) | `images-pin.py` changes one line; refuses unknown workloads and bad digests | the config file's text |

Probe (phase 6): `THEMISTRA_CRYPTO_KMS_KEY_ID` fails `EnvTest`. Measured, then restored.

Extended: `test_t17_outputs`, `cdk/tests/test_t08_data`, `test_platform_passwords`.

## Statically only (phase 7 S9)

- crypto, notification, web: kind's memory cannot hold them beside auth and payment.
- crypto's layer is also suspended (FU-T22-1/2).
- web ran under its security context with `docker run`.

## [L], the first live run (task 11 onward)

- R29's live rollout;
- R31 on three real nodes;
- R32's zero-5xx rollout under T27's load;
- R33 across two copies and every resource server.

## Suites at this commit

- tools: 200 passed, 9 skipped;
- render `--check` clean; `check_literals` 0;
- kubeconform, kube-linter, conftest clean.
