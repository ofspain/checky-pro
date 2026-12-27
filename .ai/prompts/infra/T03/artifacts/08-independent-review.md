# infra · T03 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T03 — Service production readiness |
| **Reviewed** | `services/{auth,crypto,payment}/events/KafkaProducerConfig.java`, `services/{auth,crypto,payment,notification}/main/resources/application-prod.properties`, `services/{auth,crypto,payment,notification}/test/**/config/ProdProfileTest.java`, `services/auth/test/**/events/KafkaProducerConfigTest.java`, `frontend/Dockerfile`, `frontend/nginx/{frontend,landing}.conf`, `infra/platform/tools/tests/test_t03_frontend_image.py`, `.ai/prompts/infra/T03/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/T03/artifacts/07-self-review.md` |
| **Date** | 2026-12-27 |

Fresh, adversarial review of the completed T03 implementation. No code changes proposed. The changed tests were run before writing this review: the Java producer/profile tests passed, and the static part of the image test passed (runtime image tests skipped because Docker is not running here).

---

## Findings

### T3-R01 — notification's missing Kafka secret guard lives only in the pod, not the service (Medium)

- **Issue**: notification has no producer bean, so it never runs `refuseUnresolved`. Its `application-prod.properties` still uses `${KAFKA_SASL_JAAS_CONFIG}` and `${KAFKA_CA_PEM}`. If T22 forgets to make the secretKeyRef non-optional, the service will start with literal placeholder values and fail only when the first consumer tries to join the cluster.
- **Evidence**: `services/notification/src/main/resources/application-prod.properties:21-25`; `services/notification/src/test/java/com/themistra/notification/config/ProdProfileTest.java:67-75` (only asserts bound values, not startup refusal).
- **Recommendation**: Add a small `@Profile("!local")` startup validator analogous to `LinkPropertiesStartupValidation` that fails if either Kafka placeholder is unresolved, or document loudly in the T22 handoff that the secretKeyRef must be non-optional with no default.
- **Confidence**: Medium.

### T3-R02 — auth's prod test does not prove the service fails to start without signing keys (Medium)

- **Issue**: `ProdProfileTest` calls `SigningKeyMaterial.load(keys)` directly. It never starts a Spring context, so it does not exercise `JwksConfig.jwkSource`, the actual bean that runs in production. A future change in `JwksConfig` could swallow the exception and allow auth to boot without keys while this test still passes.
- **Evidence**: `services/auth/src/test/java/com/themistra/auth/config/ProdProfileTest.java:107-113`; `services/auth/src/main/java/com/themistra/auth/token/JwksConfig.java:27-28`.
- **Recommendation**: Add an `ApplicationContextRunner` test that includes `JwksConfig` and asserts the context fails when `JWT_CURRENT_KID`/`JWT_CURRENT_PRIVATE_KEY_PEM` are missing in the prod profile and succeeds when they are present.
- **Confidence**: Medium.

### T3-R03 — crypto and payment producers no longer accept `KafkaConnectionDetails` (Medium)

- **Issue**: auth overrides the bootstrap servers from `KafkaConnectionDetails`, but crypto and payment build the producer solely from `KafkaProperties`. This is inconsistent, and any future `@ServiceConnection`-based Kafka integration test in those services will silently use the raw property instead of the container's address.
- **Evidence**: `services/auth/src/main/java/com/themistra/auth/events/KafkaProducerConfig.java:32-38`; `services/crypto/src/main/java/com/themistra/crypto/events/KafkaProducerConfig.java:29-32`; `services/payment/src/main/java/com/themistra/payment/events/KafkaProducerConfig.java:29-32`.
- **Recommendation**: Align crypto and payment with auth: accept `KafkaConnectionDetails` and override `ProducerConfig.BOOTSTRAP_SERVERS_CONFIG` from `connectionDetails.getProducer().getBootstrapServers()`. Add a connection-details test to each service.
- **Confidence**: Medium.

### T3-R04 — `refuseUnresolved` misses empty-but-set secrets and legitimate secrets containing `${` (Medium)

- **Issue**: `refuseUnresolved` only rejects values containing `${`. An ESO bug that creates a secret with an empty value will pass, and failure will surface at first Kafka publish. Conversely, a real password or certificate that happens to contain `${` would be rejected incorrectly.
- **Evidence**: `services/auth/src/main/java/com/themistra/auth/events/KafkaProducerConfig.java:51-58` and identical code in crypto/payment; self-review SR2 notes the empty-value gap.
- **Recommendation**: Explicitly reject blank values for `sasl.jaas.config` and `ssl.truststore.certificates` in addition to the placeholder check, and document whether `${` in a real value is expected or forbidden.
- **Confidence**: Medium.

### T3-R05 — Runtime image tests will fail on an amd64 CI host without QEMU/binfmt (Medium)

- **Issue**: `ImageRuntimeTest` builds with `--platform linux/arm64 --load` and asserts the resulting image's architecture is `arm64`, then runs containers. On a standard amd64 runner without `docker/setup-qemu-action` and binfmt, buildx cannot load or execute an arm64 image.
- **Evidence**: `infra/platform/tools/tests/test_t03_frontend_image.py:108-113`, `133-136`.
- **Recommendation**: Document the QEMU/binfmt CI requirement in the test header and in T04's `images.yml`. Alternatively, make the architecture assertion conditional or allow the target platform to be overridden for hosts that cannot run arm64.
- **Confidence**: High.

### T3-R06 — Frontend image installs pnpm through npm, not by digest (Low)

- **Issue**: The Dockerfile pins Node and nginx-unprivileged by digest, but installs pnpm with `npm install -g pnpm@12.14.0`. The version is pinned, but the delivery path is not, and `agents.md` expects pinned artifacts.
- **Evidence**: `frontend/Dockerfile:14-15`.
- **Recommendation**: Install pnpm from its standalone tarball at a pinned URL with a recorded SHA256, or add a CI step that verifies the npm-installed pnpm tarball against a known digest.
- **Confidence**: Low.

### T3-R07 — Runtime image tests are off by default (Low)

- **Issue**: The full image route tests are skipped unless `T03_IMAGE_TESTS=1` is set. A developer changing the Dockerfile or nginx configs locally will not discover routing regressions without knowing the flag.
- **Evidence**: `infra/platform/tools/tests/test_t03_frontend_image.py:102`.
- **Recommendation**: Document the flag in `frontend/README.md` and in the test docstring, and ensure T04's `images.yml` always runs with the flag.
- **Confidence**: Low.

### T3-R08 — Frontend build couples lint/typecheck to image production (Low)

- **Issue**: `pnpm build` runs oxlint and `tsc --noEmit` before Vite. This is intentional but means any lint or type failure blocks the production image. If a future change introduces a transient lint issue, deployment is blocked until it is fixed.
- **Evidence**: `frontend/package.json:7`; `frontend/Dockerfile:23`; self-review SR5.
- **Recommendation**: Document the coupling in the Dockerfile and ensure CI runs frontend checks before image build, so failures are reported as CI failures rather than opaque image-build failures.
- **Confidence**: Low.

### T3-R09 — `ProdProfileTest` does not exercise Boot's relaxed env-to-property binding (Low)

- **Issue**: The tests replace the system environment map with keys exactly like `KAFKA_SASL_JAAS_CONFIG`. They do not prove that Boot's relaxed binding would map `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG` to the dotted property, so a typo in the env var name inside the properties file would not be caught.
- **Evidence**: `services/auth/src/test/java/com/themistra/auth/config/ProdProfileTest.java:32-45` and identical helpers in the other services.
- **Recommendation**: Add one test per service that sets `SPRING_KAFKA_PROPERTIES_SASL_JAAS_CONFIG` and `SPRING_KAFKA_SSL_TRUST_STORE_CERTIFICATES` via the environment and asserts they bind to `spring.kafka.properties.sasl.jaas.config` and `spring.kafka.ssl.trust-store-certificates`.
- **Confidence**: Low.

### T3-R10 — No test proves readiness stays UP when the database is down (Low)

- **Issue**: The prod profiles deliberately use state-only readiness groups. The tests assert the include list, but they do not boot a context with an unreachable database and verify that `/actuator/health/readiness` still returns UP.
- **Evidence**: `services/auth/src/main/resources/application-prod.properties:14-15`; `services/auth/src/test/java/com/themistra/auth/config/ProdProfileTest.java:60-65` and siblings.
- **Recommendation**: Add a small integration test per service that starts the actuator with a deliberately bad `DB_URL` and asserts readiness UP. Keep it Docker-gated if a real database is required.
- **Confidence**: Low.

### T3-R11 — One image serves two workloads with no runtime label (Low)

- **Issue**: The same image serves the SPA by default and the landing page when the command is overridden. There is no label or env var indicating which site a running container is intended for, which makes observability and incident response slightly harder.
- **Evidence**: `frontend/Dockerfile:4`, `31-32`; `frontend/nginx/landing.conf`.
- **Recommendation**: Add an `org.opencontainers.image` label or a `SITE` env var documenting the default site, and document the landing-site override convention for T22.
- **Confidence**: Low.

### T3-R12 — notification's prod test does not exercise `LinkPropertiesStartupValidation` (Low)

- **Issue**: `notification/ProdProfileTest` sets `AUTH_EMAIL_LINK_BASE_URL` and only checks property binding. It does not run `LinkPropertiesStartupValidation`, so a profile change that accidentally disables the validator would not be caught.
- **Evidence**: `services/notification/src/test/java/com/themistra/notification/config/ProdProfileTest.java:27-29`, `79-86`.
- **Recommendation**: Add a test that binds `LinkProperties` from the prod environment and passes it through `LinkPropertiesStartupValidation`, asserting failure when the URL is missing and success when it is present.
- **Confidence**: Low.

### T3-R13 — Duplicate `management.endpoint.health.probes.enabled=true` in prod profile (Info)

- **Issue**: All four base `application.properties` already set `management.endpoint.health.probes.enabled=true`. Repeating it in `application-prod.properties` has no effect and adds a minor maintenance burden.
- **Evidence**: `services/auth/src/main/resources/application.properties:119`; `services/auth/src/main/resources/application-prod.properties:13` and siblings.
- **Recommendation**: Remove the duplicate line from the prod profiles or add a comment explaining why it is repeated for clarity. No functional impact.
- **Confidence**: High.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated by the implementation. The main residual risks are:

- notification's service-level guard for unresolved Kafka secrets is missing, leaving the check entirely to T22's pod spec.
- The Java tests mostly avoid full context startup, so guard behavior is proven at the unit level rather than at the Spring-boot level.
- The frontend runtime tests assume an arm64-capable builder/runner, which needs explicit CI support.
