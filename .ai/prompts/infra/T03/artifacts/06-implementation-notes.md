# infra · T03 · Phase 6 — Implementation Notes

Commit 84663d0c, following the frozen brief (04) and plan (05).

## What was built

- **Producers.** auth, crypto and payment `KafkaProducerConfig`:
  - The map starts from Boot's `buildProducerProperties`.
  - auth then sets bootstrap from `KafkaConnectionDetails`.
  - Serializers, `acks=all` and idempotence are put last, so neither `spring.kafka.producer.*` nor
    `spring.kafka.properties.*` can loosen them.
  - `refuseUnresolved` fails the bean, and so startup, naming any value still holding `${`.
- **Profiles.** `application-prod.properties` in all four services:
  - Graceful shutdown at 20 s per phase.
  - Probes enabled; liveness = `livenessState`, readiness = `readinessState` (stated explicitly).
  - SASL_SSL, SCRAM-SHA-512 and a PEM CA, from `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM`.
  - auth: `require-configured=true`.
  - The comments carry T22's handoff: probe paths, drain timing and required variables.
- **Image.** `frontend/Dockerfile`:
  - node 26.15.1 build stage and nginx-unprivileged 1.30.6 runtime, both by multi-arch index digest.
  - pnpm 12.14.0 installed with npm.
  - `frontend/Dockerfile.dockerignore` keeps the build context at 5 MB, without a root `.dockerignore` that would
    touch the service images.
  - Two complete NGINX main configs. `frontend.conf` serves `/app` (301 to `/app/`), `/app/assets/` (immutable,
    404 when missing) and `/app/*` (the SPA shell, no-cache). `landing.conf` serves `/` and `/r/*` (the one page)
    and `/logo.png`. Everything else in both is 404.
  - Default command: frontend.

## Measured while building (each changes how the frozen brief is met, not what it says)

1. **Unset placeholders do not fail startup.** Boot's binder bound an unset `${KAFKA_SASL_JAAS_CONFIG}` as its
   literal text (probe test, 2026-12-27), whereas `Environment.getProperty` throws. AC6's "fails startup by name" therefore
   needed `refuseUnresolved` in the producer. **Deviation:** notification has no producer bean, so its guard is the
   pod's non-optional `secretKeyRef` (T22). Without it, notification's consumers would get the literal text; I have
   not measured what Kafka does with that.
2. **How the profile reaches the test matters.** `setActiveProfiles("prod")` left `prod,local` active, because the
   base file's `spring.profiles.active=local` still applied. A pod sets `SPRING_PROFILES_ACTIVE`, which outranks it.
   The tests supply it the same way, and assert `prod` is the only profile active.
3. **The unprivileged NGINX lags.** The `stable-alpine` tag of nginx-unprivileged is 1.30.6, while official NGINX
   stable is 1.30.9. The image is pinned by digest with its real version in the comment.

## Results

- **New tests:**
  - 13 producer tests (auth 5, crypto 4, payment 4).
  - 25 profile tests (auth 8, crypto 6, payment 6, notification 5).
  - 14 image tests (9 runtime, behind `T03_IMAGE_TESTS=1`).
  - Infra tool suite: 78 passed, 8 skipped without the flag.
- **Mutation rows:**
  - 9 Java rows, all killed. J4's first form did not compile (it reported as blank, not as a kill); it was
    replaced by a compiling mutant, which was killed.
  - 4 image rows, all killed.
  - Clean controls before and after each set, in a separate worktree and a scratch copy respectively.
- **Full suites (AC5):**
  - auth 837/837 and crypto 854/854.
  - payment 646/647: the error is `ChainEventConsumerIdempotencyAndOrderingIntegrationTest`.
  - notification 466/474: the errors are `AuthEventConsumerIntegrationTest` (6),
    `AuthEventConsumerTransactionRollbackIntegrationTest` (1) and `VerifyEmailRedeliveryIntegrationTest` (1).
  - **All 9 errors have one environmental cause.** These classes start no Kafka container and need the shared
    broker at `localhost:9094`, the `auth-kafka-1` container, which exited two months ago and is never touched
    under the owner's rule. Payment's test says so in its precheck; notification's fail with "Topic
    auth.email.requested not present in metadata".
  - Rerunning the three notification classes alone gave the same 8 errors.
  - None of the failing code paths is one T03 changed: notification gained only a properties file and a unit
    test.
  - **AC5 is therefore met for every test that can run here; the 9 are not run, not passed.**
- **gitleaks over `services/`:** 26 pre-existing matches, all test values in existing test files or untracked
  `target/` reports, and none in a file T03 added. Out of scope (L19).
