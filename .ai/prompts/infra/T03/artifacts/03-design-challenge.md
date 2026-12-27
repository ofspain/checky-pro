# infra · T03 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T03 — Service production readiness |
| **Target** | `.ai/prompts/infra/T03/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-27 |

Adversarial review of the T03 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T3-D01 — One frontend/landing image must still become two workloads; the selector is missing (High)

- **Evidence**: OQ-T03-1 recommends **(a)** "one image, run as two workloads"; design §4c routes `/app*` to `frontend:8080` and `/`, `/logo.png`, `/r/*` to `landing:8080`; the TIB says create `frontend/Dockerfile` with its NGINX config.
- **Issue**: A single image does not know which workload it is. If both pods serve both sites, the edge routing is cosmetic and the memory/role separation in §4c/§5 is lost. T22 cannot run `frontend` and `landing` as distinct workloads without a runtime switch.
- **Recommended brief amendment**: Add a `SITE` environment variable (or a command-line config selection) to the image: `SITE=frontend` serves `/app/` only and 404s everything else; `SITE=landing` serves `/`, `/logo.png` and `/r/*` and 404s everything else. Ship two NGINX configs and select with `nginx -c /etc/nginx/$SITE.conf`. Add an image test for each site.
- **Confidence**: High.

### T3-D02 — auth's producer must keep `KafkaConnectionDetails` for bootstrap (Medium)

- **Evidence**: AC1 says "auth's bootstrap comes from connection details"; the current auth `KafkaProducerConfig` uses `connectionDetails.getProducer().getBootstrapServers()` because the raw property broke `@ServiceConnection` tests (Phase 0 note). The spike fix builds the producer from `KafkaProperties.buildProducerProperties()`.
- **Issue**: If auth simply replaces its constructor with `KafkaProperties`, the bootstrap may revert to the property, and the Kafka integration tests that rely on `@ServiceConnection` will break again.
- **Recommended brief amendment**: State explicitly that auth's producer starts from `KafkaProperties.buildProducerProperties(...)` and then overrides `ProducerConfig.BOOTSTRAP_SERVERS_CONFIG` with `connectionDetails.getProducer().getBootstrapServers()`. Add a test that proves the override survives.
- **Confidence**: High.

### T3-D03 — Kafka truststore delivery is not specified (Medium)

- **Evidence**: AC1 requires SASL_SSL/SCRAM/truststore settings given as `spring.kafka.*` to reach the producer. The TIB says Kafka credentials stay environment-only but does not say how the broker CA reaches the pod or which property carries it.
- **Issue**: Without a convention, T17/T22 cannot mount the right secret or set the right env var. The producer test will also have no stable property to assert.
- **Recommended brief amendment**: Add to each `application-prod.properties`:
  ```properties
  spring.kafka.security.protocol=SASL_SSL
  spring.kafka.properties.sasl.mechanism=SCRAM-SHA-512
  spring.kafka.ssl.trust-store-location=${KAFKA_TRUSTSTORE_PATH:/certs/kafka-ca.crt}
  spring.kafka.ssl.trust-store-type=PEM
  spring.kafka.properties.sasl.jaas.config=${KAFKA_SASL_JAAS_CONFIG:}
  ```
  Document that T22 mounts the CNPG/Kafka CA bundle at that path and that the JAAS config comes from SSM/ESO.
- **Confidence**: Medium.

### T3-D04 — Base image and pnpm pinning is underspecified (Medium)

- **Evidence**: TIB dependencies list "nginx-unprivileged and Node 26 + pnpm 12.14.0 (by digest)" but gives no digest values or installation method. agents.md requires pinned versions.
- **Issue**: A Dockerfile written from this brief could use mutable tags, breaking the pin rule and causing non-reproducible builds.
- **Recommended brief amendment**: Record exact digests in `frontend/.docker-versions` (or inline in the Dockerfile with a comment) and specify that pnpm is installed from its standalone tarball at a pinned URL. Add a CI check that every `FROM` line uses `@sha256:`.
- **Confidence**: Medium.

### T3-D05 — Graceful shutdown timeout is not aligned with pod lifecycle (Low)

- **Evidence**: AC2/R32 require `server.shutdown=graceful`. The TIB does not mention `spring.lifecycle.timeout-per-shutdown-phase`, which defaults to 30 s. T22 owns `preStop` delay and `terminationGracePeriodSeconds`.
- **Issue**: If the service timeout equals or exceeds the pod's grace period, in-flight requests may be killed by Kubernetes before Boot finishes draining.
- **Recommended brief amendment**: Set `spring.lifecycle.timeout-per-shutdown-phase=25s` in each `application-prod.properties` and add a handoff note that T22 must use `terminationGracePeriodSeconds=30` with a 5-second `preStop` sleep.
- **Confidence**: Low.

### T3-D06 — Notification's prod-profile test will trip `LinkPropertiesStartupValidation` (Medium)

- **Evidence**: notification has a `@Profile("!local")` startup validator (`LinkPropertiesStartupValidation`) that fails when `themistra.notification.link.base-url` is blank. The prod profile will activate it.
- **Issue**: A naive prod-profile test that only sets `SPRING_PROFILES_ACTIVE=prod` will fail for an unrelated reason, making AC2 hard to verify.
- **Recommended brief amendment**: In the notification prod-profile test, set `AUTH_EMAIL_LINK_BASE_URL=https://example.org/` (or a test-only value). Document that this env var is required in production and will be supplied by T22.
- **Confidence**: Medium.

### T3-D07 — Readiness group contents are not decided (Low)

- **Evidence**: OQ-T03-2 recommends state-only readiness; R30 says probes on actuator health groups; the TIB says "separate liveness and readiness groups".
- **Issue**: With `management.endpoint.health.probes.enabled=true`, Boot creates default `liveness` and `readiness` groups. It is unclear whether any indicators (db, kafka, diskSpace) should be included.
- **Recommended brief amendment**: Explicitly state that the prod profile uses Boot's default groups with no custom indicators for now, because adding the database would make all copies non-Ready during a Postgres failover. Revisit after T27.
- **Confidence**: Low.

### T3-D08 — Override tests should cover both `spring.kafka.producer.*` and `spring.kafka.properties.*` (Low)

- **Evidence**: AC1 says `acks=all` and idempotence stay pinned against overrides. Boot maps `spring.kafka.producer.*` directly and `spring.kafka.properties.*` to additional client properties.
- **Issue**: A test that only sets `spring.kafka.producer.acks=1` could miss an override through `spring.kafka.properties.acks=1`.
- **Recommended brief amendment**: In the "overrides cannot loosen" test, set both `spring.kafka.producer.acks=1` and `spring.kafka.properties.acks=1`, and both `spring.kafka.producer.enable-idempotence=false` and `spring.kafka.properties.enable.idempotence=false`, asserting the producer still has `acks=all` and `enable.idempotence=true`.
- **Confidence**: Medium.

### T3-D09 — Image tests should be Docker-gated but also run `nginx -t` standalone (Low)

- **Evidence**: TIB says "image test (pytest, Docker-gated)" covering route table, UID, architecture, `nginx -t`.
- **Issue**: Building and running a container in every pytest run is slow and may fail on non-Docker environments.
- **Recommended brief amendment**: Split into (a) a fast test that runs `docker build` and `nginx -t` inside the built image, and (b) a slower runtime route test that is skipped unless `--run-docker` is passed. Run both in CI.
- **Confidence**: Low.

### T3-D10 — The SPA's runtime configuration assumption needs documenting (Low)

- **Evidence**: TIB constraint: "The image holds no environment-specific value (same-origin API)". `frontend/vite.config.ts` already restricts `envPrefix` to `VITE_`.
- **Issue**: If a future task needs a build-time value (e.g., a Sentry DSN), it would violate this constraint.
- **Recommended brief amendment**: Add a comment in `frontend/Dockerfile` or `config/README.md` restating that no `ARG` or build-time env var may carry an environment-specific value; any runtime config must be fetched from the same-origin API.
- **Confidence**: Low.

### T3-D11 — Cross-platform arm64 builds need a plan for amd64 CI (Low)

- **Evidence**: AC4 requires the image to be arm64. The local host is arm64, but CI runners may be amd64.
- **Issue**: A Dockerfile using arm64-only base images will fail to build on amd64 without `docker buildx` or explicit platform args.
- **Recommended brief amendment**: Use multi-arch base images (Node alpine and nginx-unprivileged multi-arch) and document that CI uses `docker buildx --platform linux/arm64`. Make the local image test tolerant of the host architecture when only syntax is checked.
- **Confidence**: Low.

### T3-D12 — Auth's new `KafkaProducerConfigTest` should mirror the security assertions (Medium)

- **Evidence**: TIB Files to Create lists auth `events/KafkaProducerConfigTest.java`; existing crypto/payment tests assert acks, idempotence and bootstrap.
- **Issue**: The brief does not explicitly require auth's test to prove that SCRAM/SSL properties reach the producer.
- **Recommended brief amendment**: Require auth's test to assert: (1) bootstrap from `KafkaConnectionDetails`, (2) `acks=all` and idempotence, (3) `security.protocol=SASL_SSL`, `sasl.mechanism=SCRAM-SHA-512` and truststore settings when provided, and (4) overrides cannot loosen pinned settings.
- **Confidence**: Medium.

### T3-D13 — Handoff to T22/T27 should mention probe paths and drain time (Low)

- **Evidence**: TIB scope excludes pod specs, replica counts, `preStop`, PDBs and probes (T22); zero-5xx rolling update is T27.
- **Issue**: The service-side choices in T03 directly affect T22/T27. Without a handoff, those tasks may choose probe paths or grace periods that conflict.
- **Recommended brief amendment**: Add a short `handoff.md` (or comments in `application-prod.properties`) listing: probe URLs (`/actuator/health/liveness`, `/actuator/health/readiness`), shutdown timeout, and the fact that readiness is state-only until T27.
- **Confidence**: Low.

---

## Open Questions

None of the findings conflict with L19 or `agents.md`. The highest-impact item is **T3-D01**: the one-image/two-workloads design must be resolved before T22 can deploy the frontend and landing as separate pods. The next most important are **T3-D02** (auth bootstrap) and **T3-D03** (Kafka truststore convention).

---

## Sources

- `.ai/prompts/infra/T03/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T03/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T03/artifacts/02-task-implementation-brief.md`
- `spec/infra/design.md` §4a L19, §4c, §5, §6
- `services/auth/src/main/java/com/themistra/auth/events/KafkaProducerConfig.java`
- `services/crypto/src/main/java/com/themistra/crypto/events/KafkaProducerConfig.java`
- `services/payment/src/main/java/com/themistra/payment/events/KafkaProducerConfig.java`
- `services/crypto/src/test/java/com/themistra/crypto/events/KafkaProducerConfigTest.java`
- `services/payment/src/test/java/com/themistra/payment/events/KafkaProducerConfigTest.java`
- `infra/platform/spikes/s2-data/apply-producer-fix.py`
- `infra/local/landing/index.html`
- `frontend/vite.config.ts`
- `services/auth/Dockerfile`
