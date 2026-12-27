# infra · T03 · Phase 0 — Repository Understanding

T03 is the only infra task that changes service code (L19). Everything below was read from the tree on 2026-12-27.

## 1. Architecture summary (what T03 touches)

- **Four Spring Boot 3.5.4 services** (Java 21), one Maven reactor (`pom.xml`). Ports: auth 8080, crypto 8080,
  payment 8083, notification 8082. Each has one config file, `src/main/resources/application.properties`, and no
  other profile file. Line 3–10 of each sets `spring.profiles.active=local`; the demo deploy overrode it with
  `SPRING_PROFILES_ACTIVE=prod` (`infra/deploy/compose.prod.yaml:17`), which activated no file.
- **Outbox relay:** auth, crypto and payment publish through their own
  `events/KafkaProducerConfig.java` beans: `outboxProducerFactory` and `outboxKafkaTemplate` (`String, String`).
  Each builds its producer map **by hand**: bootstrap servers, serializers, `acks=all`, idempotence. Nothing
  else is set, so `spring.kafka.security.*`, `spring.kafka.ssl.*` and `spring.kafka.properties.*` never reach
  them.
  - auth takes bootstrap from `KafkaConnectionDetails`. This is the earlier fix that makes Testcontainers'
    `@ServiceConnection` reach the producer (memory: auth-service task progress).
  - crypto and payment take it from `@Value("${spring.kafka.bootstrap-servers}")`.
  - Spike S2 measured the effect (AC6a): PLAINTEXT against the TLS port, nothing published, and an OOM kill.
    Starting from `KafkaProperties.buildProducerProperties(sslBundles)` fixed it (AC6b,
    `infra/platform/spikes/s2-data/apply-producer-fix.py`).
- **Consumers** (payment's `spring.kafka.consumer.group-id`, notification's listeners) use Boot's
  autoconfigured factory, so they already honour `spring.kafka.*`.
- **auth signing keys:** `SigningKeysProperties` / `SigningKeyMaterial`. The properties are
  `themistra.auth.jwt.{current,previous}.{kid,private-key-pem}`, and
  `themistra.auth.jwt.require-configured=${JWT_REQUIRE_CONFIGURED:false}` (`application.properties:72-76`).
- **Probes and shutdown:**
  - All four set `management.endpoint.health.probes.enabled=true` and expose `health,info,prometheus`.
  - Only auth sets `server.shutdown=graceful` (`:115`).
  - No service sets health-group membership or `spring.lifecycle.timeout-per-shutdown-phase`.
- **Frontend:**
  - Vite + React SPA in `frontend/` with `base: '/app/'` (`vite.config.ts:9`).
  - `pnpm build` runs oxlint, then `tsc --noEmit`, then `vite build`.
  - The build depends on the workspace: `libs/ts`, `contracts/api`, the root `package.json`, `pnpm-lock.yaml` and
    `pnpm-workspace.yaml` (`ci.yml:30`).
  - There is no `Dockerfile`; locally a Node dev server sits behind Caddy (`infra/local/compose.yaml:213`).
- **Landing page:**
  - One file, `infra/local/landing/index.html`, plus `logo.png`. No build step.
  - It answers `/`, `/logo.png` and `/r/*`, and reads the receipt id from its own path.
  - It calls `/api/v1/verifications` on the same origin.
  - The demo served it from Caddy (`infra/deploy/config/Caddyfile:45-59`), never the SPA.

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `services/{auth,crypto,payment}/…/events/KafkaProducerConfig.java` | `services/<svc>/src/main/resources/application-prod.properties` × 4 |
| crypto and payment `events/KafkaProducerConfigTest.java` (`ApplicationContextRunner` + `KafkaAutoConfiguration`; asserts acks, idempotence, bootstrap) | auth `events/KafkaProducerConfigTest.java` (none today) |
| `application.properties` × 4 (read only) | a profile test per service |
| `infra/local/landing/{index.html,logo.png}` (read only, copied into the image) | `frontend/Dockerfile`, its NGINX config, `.dockerignore`, image tests |

## 3. Established patterns

- **Config:** flat `.properties`, never YAML; values from environment variables with local defaults
  (`${X:default}`).
- **Startup guards:** `@Profile("!local")` validators, e.g. notification's `LinkPropertiesStartupValidation`.
  A `prod` profile activates them.
- **Bean tests:** `ApplicationContextRunner` with the real autoconfiguration, so the test proves the explicit
  bean wins. Properties tests read the shipped file, e.g. `ApplicationPropertiesLoopbackTest` and
  `ApplicationPropertiesSecurityConfigTest`.
- **Images:**
  - Repo-root build context.
  - Multi-stage, each listing every module POM; `DockerfileModulePomsTest` checks the list.
  - Distroless `nonroot` runtime.

## 4. Testing conventions

- JUnit 5 + AssertJ; Testcontainers for Postgres and Kafka; a fixed `Clock`; ArchUnit.
- ArchUnit rules are enforced only through canaries (memory: Surefire @ArchTest field bug).
- Per-service suites run with `./mvnw -pl services/<svc> test`.
- The frontend has vitest and Playwright; no image test exists.
- Infra tools are tested with pytest under `infra/platform/tools/tests`.

## 5. Known gaps / unknowns

- **Landing page placement.** Task 3 says the frontend image includes the landing page. Design §4c instead names
  two workloads, `frontend:8080` and `landing:8080`, and §6 has `apps/frontend` and `apps/landing` but only one
  `frontend/Dockerfile`. The spec does not say whether that means one image or two. See Phase 1 OQ.
- **Graceful shutdown timing.** Boot's default is 30 s per shutdown phase. The pod-side `preStop` delay and
  `terminationGracePeriodSeconds` are T22's to set. I do not know T27's measured drain time yet.
- **Readiness contents.** Boot's default readiness group holds only `readinessState`. The spec asks for separate
  groups, which `probes.enabled` already gives, and says nothing on adding the database.
- Whether Docker on this machine can build `linux/arm64`: it can, because the host is arm64 (`uname -m`).
