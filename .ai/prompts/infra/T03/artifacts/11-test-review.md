# infra · T03 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T03 — Service production readiness |
| **Reviewed** | `.ai/prompts/infra/T03/artifacts/10-test-generation.md`, `services/{auth,crypto,payment}/test/**/events/KafkaProducerConfigTest.java`, `services/{auth,crypto,payment,notification}/test/**/config/ProdProfileTest.java`, `infra/platform/tools/tests/test_t03_frontend_image.py`, `frontend/Dockerfile` |
| **Date** | 2026-12-27 |

Review of the T03 test suite against the frozen acceptance criteria. No code changes proposed. The changed Java tests and the static image tests were run before writing this review and passed (runtime image tests skipped because Docker is not running here).

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: Kafka security reaches each producer; pinned settings survive overrides | `KafkaProducerConfigTest` × 3 (security, override, acks/idempotence); auth connection-details test | Good |
| AC2: graceful shutdown + liveness/readiness groups under `prod` | `ProdProfileTest.prodDrainsGracefully...`, `prodHasSeparateStateOnlyLivenessAndReadinessGroups` × 4 | Good |
| AC3: auth refuses to start without signing keys | `ProdProfileTest.prodRequiresConfiguredSigningKeys...`, `prodWithoutSigningKeysRefusesToStart`, `theJwkSourceBeanRefusesToStartUnderProdWithoutKeys`, `theJwkSourceBeanStartsUnderProdWithAConfiguredKey` | Good |
| AC4: arm64, non-root, route table, digest pins | `DockerfileTest`, `NginxSyntaxTest`, `ImageRuntimeTest` | Good (runtime tests gated) |
| AC5: local profile unchanged; existing suites green | `theLocalProfileIsUnchanged` × 4; full suites reported in implementation notes | Good (full suites are CI-level) |
| AC6: four Kafka clients use SASL_SSL/SCRAM/PEM; missing secret fails startup | Producer security tests × 3; missing/blank secret tests × 3; notification consumer props test | Partial: notification missing-secret guard is not service-tested |
| AC7: `timeout-per-shutdown-phase=20s` | `prodDrainsGracefullyWithinTheTimeT22Expects` × 4 | Good |
| AC8: one image, two sites by command, each 404s outside its routes | `ImageRuntimeTest` route table tests | Good |

---

## Gaps

### T3-T01 — notification's missing/blank Kafka secret is not tested at the service level (Medium)

- **Why it matters**: AC6 says all four Kafka clients must fail startup by name when a secret is missing. notification has no producer, so the producer-based missing/blank tests do not apply. The implementation relies on T22's non-optional `secretKeyRef`. If that handoff is missed, notification will start with literal placeholder values and fail only at consumer join time.
- **Suggested test/fix**: Add a test that notification's `KafkaProperties.buildConsumerProperties` (or a validator) refuses a blank `sasl.jaas.config` / `ssl.truststore.certificates`, or explicitly document in the test manifest that AC6 for notification is delegated to T22.
- **Evidence**: `services/notification/src/test/java/com/themistra/notification/config/ProdProfileTest.java:66-75`; `services/notification/src/main/resources/application-prod.properties:22-29`.

### T3-T02 — No test prevents a downgraded `security.protocol` override (Medium)

- **Why it matters**: AC1 requires SCRAM-over-TLS to reach the producer, but `security.protocol` and `sasl.mechanism` are not pinned like `acks` and idempotence. A compromised environment could override `spring.kafka.security.protocol=PLAINTEXT` and the producer would accept it.
- **Suggested test/fix**: Pin `security.protocol` and `sasl.mechanism` in the producer factory after building properties and add an override test, or document that this is T17/T22's secret-injection responsibility.
- **Evidence**: `services/auth/src/main/java/com/themistra/auth/events/KafkaProducerConfig.java:34-44` and siblings.

### T3-T03 — AC5 full-suite green is not enforced by an automated gate (Medium)

- **Why it matters**: The implementation notes report auth/crypto/payment/notification suite results, but the test manifest only records them. If a future change breaks an existing test, there is no test in this task that fails; it depends on CI running the full suites.
- **Suggested test/fix**: Add a CI job (or a pytest shell-out) that runs `mvnw test` for each service and fails unless the counts match the documented baselines, with the 9 broker-dependent tests excluded/known.
- **Evidence**: `.ai/prompts/infra/T03/artifacts/06-implementation-notes.md:54-65`.

### T3-T04 — crypto/payment `bootstrap-servers` behavior is not directly tested (Low)

- **Why it matters**: AC1 says auth's bootstrap comes from connection details; crypto/payment use the raw property. The tests assert the producer contains the property value, but do not exercise that a different `spring.kafka.producer.bootstrap-servers` value is honored or that an override cannot bypass.
- **Suggested test/fix**: Add a test for crypto/payment that sets `spring.kafka.producer.bootstrap-servers` to a distinct value and asserts the producer's bootstrap matches it.
- **Evidence**: `services/crypto/src/test/java/com/themistra/crypto/events/KafkaProducerConfigTest.java:37-48`; `services/payment/src/test/java/com/themistra/payment/events/KafkaProducerConfigTest.java:37-48`.

### T3-T05 — OCI labels are not tested (Low)

- **Why it matters**: The Dockerfile now carries `org.opencontainers.image.title` and `description` labels to distinguish the two workloads. The test suite does not assert their presence, so a refactor could drop them.
- **Suggested test/fix**: Add a `DockerfileTest` asserting the labels exist and mention the SPA/landing dual-site mode.
- **Evidence**: `frontend/Dockerfile:34-35`; `infra/platform/tools/tests/test_t03_frontend_image.py:43-77`.

### T3-T06 — `test_pnpm_is_checked_against_the_lockfile_hash` is brittle to lockfile format (Low)

- **Why it matters**: The test regex-parses `pnpm-lock.yaml` to extract the pnpm integrity. If pnpm changes the lockfile format, this test will fail even though the Dockerfile's hard-coded hash might still be correct.
- **Suggested test/fix**: Parse the lockfile with a YAML parser and look up `packages['/pnpm/12.14.0'].resolution.integrity`, or document that the regex is intentionally strict and must be updated with pnpm upgrades.
- **Evidence**: `infra/platform/tools/tests/test_t03_frontend_image.py:68-74`.

### T3-T07 — No test verifies both NGINX configs are copied into the image (Low)

- **Why it matters**: `NginxSyntaxTest` mounts the host's `frontend/nginx/` directory, so it does not prove the configs are inside the image. `ImageRuntimeTest` does use the copied configs, but only when `T03_IMAGE_TESTS=1`.
- **Suggested test/fix**: Add a static Dockerfile test asserting the `COPY frontend/nginx/frontend.conf frontend/nginx/landing.conf /etc/nginx/` line is present.
- **Evidence**: `frontend/Dockerfile:31`; `infra/platform/tools/tests/test_t03_frontend_image.py:80-90`.

### T3-T08 — No negative test for blank `KAFKA_SASL_JAAS_CONFIG` in the producers (Low)

- **Why it matters**: `aKafkaSecretSetButBlankFailsStartup` only exercises a blank `KAFKA_CA_PEM`. A blank JAAS config would fail the same `SECRET_KEYS` check, but the path is not exercised.
- **Suggested test/fix**: Add a parameterized or separate test that blanks each secret in turn and asserts the failure message names the blank key.
- **Evidence**: `services/auth/src/test/java/com/themistra/auth/config/ProdProfileTest.java:95-103` and siblings.

### T3-T09 — `ImageRuntimeTest` assumes a multi-platform-capable builder (Low)

- **Why it matters**: The runtime tests use `docker buildx build --platform linux/arm64 --load`. On a host without binfmt/qemu, this can fail during `setUpClass` and produce a hard error rather than a skip.
- **Suggested test/fix**: Detect the host's ability to run arm64 containers before building and skip with a clear message if not. Document the CI requirement in T04's `images.yml`.
- **Evidence**: `infra/platform/tools/tests/test_t03_frontend_image.py:113-126`.

### T3-T10 — No test verifies the `frontend` runtime image has no inherited secrets (Low)

- **Why it matters**: The static test checks the Dockerfile for `ARG`/`ENV`, but the base Node image may set environment variables (e.g., `NODE_VERSION`). While these are not secrets, there is no assertion that no environment-specific value leaked into the image layers.
- **Suggested test/fix**: Add a runtime test that inspects the image's `Config.Env` and asserts no unexpected variables are present (or document the base-image env vars that are expected).
- **Evidence**: `infra/platform/tools/tests/test_t03_frontend_image.py:76-77`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| Runtime tests fail on non-arm64 host without QEMU | `test_t03_frontend_image.py:113-126` | Detect capability and skip, or document CI requirement |
| `test_pnpm_is_checked_against_the_lockfile_hash` regex may break with pnpm format changes | `test_t03_frontend_image.py:68-74` | Use YAML parser or document fragility |
| Full-suite green is manually reported | implementation notes | Add CI gate with documented baselines |
| notification missing-secret guard is pod-level | `notification/application-prod.properties` | Document AC6 delegation or add service-level test |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1 / R20 producer security + overrides | Yes | Add downgraded-protocol test |
| AC2 / R30/R32 shutdown and probes | Yes | Property-level only; live check is T22/T27 |
| AC3 / R33 auth keys required | Yes | JwksConfig bean exercised |
| AC4 / §4c image and routes | Yes | Runtime tests gated by Docker flag |
| AC5 suites green | Partial | Manually reported; needs CI gate |
| AC6 / R20 four Kafka clients | Partial | notification guard not service-tested |
| AC7 shutdown timeout | Yes | Asserted in all four profile tests |
| AC8 one image, two sites | Yes | Runtime route table covered |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The most consequential test gaps are **T3-T01** (notification's missing-secret guard is only in T22) and **T3-T02** (no test prevents a PLAINTEXT downgrade). Both are acceptable if explicitly documented, but they leave production behavior dependent on downstream tasks rather than on the service tests themselves.
