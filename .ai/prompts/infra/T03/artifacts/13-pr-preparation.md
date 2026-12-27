# infra · T03 · Phase 13 — PR Preparation

**Commit title:** `infra(T03): service production readiness (L19)`

**Commit message:**
```
Build the outbox producer in auth, crypto and payment from Spring Boot's Kafka properties, so SCRAM over TLS
reaches it from the environment, with acks, idempotence and serializers pinned last and an unset or blank
secret refused at startup by name. Add application-prod.properties to all four services (graceful drain,
state-only probe groups, SASL_SSL with a PEM CA; auth requires signing keys). Add frontend/Dockerfile: one
digest-pinned arm64 image serving the SPA under /app or the landing page, chosen by command.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- three `KafkaProducerConfig.java` and their tests
- four `application-prod.properties` and four `ProdProfileTest`
- `frontend/Dockerfile`, `frontend/Dockerfile.dockerignore`, `frontend/nginx/{frontend,landing}.conf`, and a
  section in `frontend/README.md`
- `infra/platform/tools/tests/test_t03_frontend_image.py`

**Summary:**
- A finding from spike S2 is fixed: the producer stayed PLAINTEXT and never published.
- Boot binds an unset `${VAR}` as literal text (measured), so the producers check for it.
- How a profile is activated changes which profiles are active (measured), so the tests activate it the way a
  pod does.

**Testing performed:**
- New tests: auth 16, crypto 12, payment 12 and notification 5 (producer and profile); 17 image tests.
- Full suites: auth 837/837 and crypto 854/854. In payment (646/647) and notification (466/474), the 9 errors
  need the stopped shared broker.
- 20 mutation rows, all killed, with clean controls.

**Specification references:** task 3; L19; R20, R30, R32 and R33 (service side); design §4c, §5 and §6; OQ-T03-1 (a),
OQ-T03-2 (a); frozen D01–D13; phase-8 R01–R13; phase-11 T01–T10.

**Follow-up:** FU-T03-1: `ci.yml` runs only auth's suite.
