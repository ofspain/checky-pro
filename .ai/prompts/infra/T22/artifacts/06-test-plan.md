# infra · T22 · Phase 6 — Test plan

Lean (D12): one behavioural test, the kind `apps` stage, plus a static test whose expected values come from the
services' own files.

## Behavioural: `KIND_STAGES=apps tools/kind-base-layer.sh`

| # | Criterion | Check |
|---|---|---|
| B1 | R29 order | each `<svc>-migrate-*` Job's `completionTime` ≤ its service's first ReplicaSet's creation |
| B2 | D04 | the cluster's migrations ConfigMap equals `services/<svc>/.../db/migration` (plus auth's callback) after Flux; `$$` kept |
| B3 | R30, R31, D06 | rollout completes; `readyReplicas` = config; the copies are on that many nodes |
| B4 | D05 | `auth_app` reads an auth table; refused DDL in auth; refused on `flyway_schema_history` |
| B5 | D08, D10 | from `gateway`, auth's JWKS carries kid `k-t22` (the fake SSM's); `default` gets nothing |
| B6 | R29 failure | a staged `V9999` with a syntax error: its Job fails, `apps-payment-migrate` goes not Ready, and payment's new template (an annotation) is never applied; its copies stay Ready |

## Static: `tools/tests/test_t22_apps.py`

| # | Check | Expected from |
|---|---|---|
| S1 | every env var a Deployment sets is a placeholder in, or the relaxed form of a key of, the service's properties | `application{,-prod}.properties` |
| S2 | every local value (localhost, local-only, an empty default) is overridden by prod or the Deployment, or is in a named exemption that is still needed | the same |
| S3 | containerPort = `server.port` | the same |
| S4 | migrations ConfigMap = the source SQL; substitution disabled; Job and ConfigMap share the hash | `db/migration/` |
| S5 | `-schemas=` = auth's `spring.flyway.schemas`, and the compose file's for the others | `infra/local/compose.yaml` |
| S6 | `images-pin.py` changes one line; refuses unknown workloads and bad digests | config file text |

Probe: `THEMISTRA_CRYPTO_KMS_KEY_ID` (the spelling that binds `kms.key.id`) fails S1 and S2. Measured, then
restored.

Also extended: `test_t17_outputs` (the five new platform-outputs keys and their refusals), `test_t08_data` (the
two new bucket outputs), `test_platform_passwords` (the auth names; the key parses as RSA 2048 PKCS#8).
