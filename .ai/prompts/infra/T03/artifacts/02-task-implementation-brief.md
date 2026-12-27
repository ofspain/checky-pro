# infra · T03 · Phase 2 — Task Implementation Brief

**Task** — T3, Service production readiness (exactly L19).

**Purpose** — Let the four services and the SPA run on the production platform unchanged except by environment.
Kafka SCRAM-over-TLS must reach each outbox producer, auth must refuse to start without signing keys, every
service must drain gracefully behind separate liveness and readiness groups, and the SPA and landing page must
ship as one static image.

**Scope**
- **In:**
  - The producer change in auth, crypto and payment.
  - `application-prod.properties` in all four services.
  - `frontend/Dockerfile` with its NGINX config.
  - Tests for each.
- **Out:**
  - Replica counts, `preStop`, PDBs and probes in pod specs (T22).
  - Kafka users and ACLs (T21).
  - SSM and ESO secrets (T17).
  - The image pipeline and ECR (T04).
  - Gateway headers and routes (T19).
  - Anything else found, which is raised as a follow-up (L19).

**Business Rules**
- R20: producers carry `spring.kafka.*` security.
- R30: probe groups.
- R32: graceful shutdown.
- R33: auth requires keys.

**Locked Decisions** — L19; design §4c (routes, flows), §5 (32 MiB), §6 (`frontend/Dockerfile`); agents.md
(flat properties, environment variables, digest pins, no secrets).

**Dependencies**
- Boot's `KafkaProperties.buildProducerProperties(SslBundles)` and `ObjectProvider<SslBundles>`.
- auth's `KafkaConnectionDetails`.
- `SigningKeysProperties`.
- nginx-unprivileged and Node 26 + pnpm 12.14.0 (by digest).

**Inputs** — Environment variables at run time (`SPRING_PROFILES_ACTIVE=prod`, `SPRING_KAFKA_*`, `JWT_*`).
The workspace sources at image build time.

**Outputs**
- Producers configured from Boot's properties plus the pinned settings.
- A `prod` profile per service.
- An arm64 static image serving §4c's `/app*` and landing routes on 8080.

**State Changes** — None (no schema, no data).

**Files to Create**
- `services/{auth,crypto,payment,notification}/src/main/resources/application-prod.properties`
- auth `events/KafkaProducerConfigTest.java`
- one prod-profile test per service
- `frontend/Dockerfile`, the NGINX server config, `.dockerignore`
- an image test (pytest, Docker-gated)

**Files to Modify**
- the three `KafkaProducerConfig.java`
- crypto and payment `KafkaProducerConfigTest.java`

**Files NOT to Modify**
- `application.properties` (the local defaults stay)
- `infra/local/**` (the landing page is copied, not moved)
- service Dockerfiles
- `infra/deploy/**`, including `secrets/`
- all other service code
- `frontend/src/**`

**Acceptance Criteria**
- **AC1:** SASL_SSL, SCRAM and truststore settings given as `spring.kafka.*` reach each producer. acks, idempotence
  and serializers stay pinned against overrides. auth's bootstrap comes from connection details.
- **AC2:** under `prod`, all four have graceful shutdown and liveness and readiness groups.
- **AC3:** under `prod`, auth requires keys and fails to start without them.
- **AC4:** the image is arm64 and non-root on 8080, with `/app/` and deep links served by the SPA, the landing page
  at `/`, `/logo.png` and `/r/<id>`, 404 otherwise, and digest-pinned bases.
- **AC5:** the `local` profile and every existing suite are unchanged and green.

**Required Tests**
- Per service: a security setting reaches the producer; overrides cannot loosen it; auth's connection details win.
- Per service: prod-profile values.
- auth: `prod` without keys fails startup.
- Image: route table, UID, architecture, `nginx -t`.
- Each guard removed once in a scratch worktree.

**Constraints**
- No secret in any file. Kafka credentials stay environment-only.
- Prod values never change local behaviour.
- The image holds no environment-specific value (same-origin API).
- The producer map must not drop Boot values the relay depends on.
- No new public API.

**Open Questions**
- OQ-T03-1, one image or two. Recommendation (a): one image, run as two workloads.
- OQ-T03-2, readiness and the database. Recommendation (a): state only.

Neither question blocks implementation; both follow the default unless the owner decides otherwise.
