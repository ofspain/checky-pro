# infra · T03 · Phase 5 — Implementation Plan

From the frozen brief (04). Order: producers → profiles → image → proofs.

1. **Producers** (auth, crypto, payment `KafkaProducerConfig`):
   - The map starts from `KafkaProperties.buildProducerProperties(sslBundles.getIfAvailable())`.
   - auth then sets bootstrap from `KafkaConnectionDetails`.
   - Then serializers, `acks=all` and idempotence are put last.
   - `refuseUnresolved` rejects any value still holding `${` and names it. Measured: Boot's binder binds an unset
     `${VAR}` as literal text, so frozen AC6 needs this.
   - Tests: the four of D12, plus auth's connection-details test.
2. **Profiles:** `application-prod.properties` × 4.
   - Graceful shutdown, 20 s per phase, probes, explicit state-only groups.
   - SASL_SSL / SCRAM-SHA-512 / PEM, with `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM` without defaults.
   - auth: `require-configured=true`.
   - Comments carry T22's handoff.
   - Tests: `ProdProfileTest` × 4, through `ConfigDataEnvironmentPostProcessor.applyTo`, with the profile given as
     the environment variable `SPRING_PROFILES_ACTIVE`. Measured: `setActiveProfiles` would leave `local` active
     too, which is not what a pod sees.
3. **Image:**
   - `frontend/Dockerfile`: node 26.15.1 build stage, nginx-unprivileged 1.30.6 runtime, both by multi-arch
     digest.
   - `frontend/Dockerfile.dockerignore`, read by BuildKit for this Dockerfile only, so the service images are
     unaffected.
   - `frontend/nginx/{frontend,landing}.conf`.
   - Tests: `infra/platform/tools/tests/test_t03_frontend_image.py`, a static part plus a runtime part behind
     `T03_IMAGE_TESTS=1`.
4. **Proofs:**
   - Every service suite runs green (AC5).
   - One mutation row per guard, in a separate worktree, each against the named test class first. The rows:

| Row | Mutant | Expected to fail |
|---|---|---|
| J1 | auth map built empty (`new HashMap<>()`) | security test |
| J2 | auth bootstrap override removed | connection-details test |
| J3 | payment `acks` put removed | override test |
| J4 | crypto `refuseUnresolved` check disabled | missing-secret test |
| J5 | payment timeout 30s | profile test |
| J6 | auth `require-configured` line removed | two auth profile tests |
| J7 | notification readiness adds `db` | groups test |
| J8 | crypto `refuseUnresolved` call removed | missing-secret test |
| I1 | landing `location /` 404 removed | landing-nothing-else |
| I2 | frontend assets fall back to the SPA | missing asset 404 |
| I3 | Dockerfile `USER 101` removed | static unprivileged test (runtime UID alone would not catch it: the base sets 101) |
| I4 | the runtime FROM loses its digest | pin test |
