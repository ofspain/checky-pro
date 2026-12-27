# infra · T03 · Phase 1 — Specification Extraction

## Business Rules

- **R20:** Kafka clients authenticate with SCRAM-SHA-512 over TLS, one user per service. T03 makes each outbox
  producer able to carry that from `spring.kafka.*`. Users, ACLs and secrets belong to T21.
- **R30** (service side): liveness and readiness probes on the actuator health groups. The pod spec is T22's.
- **R32** (service side): Spring graceful shutdown. The `preStop` delay and the readiness gate are T22's, and the
  zero-5xx measurement is T27's.
- **R33:** auth starts only with configured JWT signing keys (`JWT_REQUIRE_CONFIGURED=true`). Keys come from SSM
  through ESO (T17/T22); the two-copy interoperability check is live, in T22/T27.
- **R31:** context only (two copies each, notification one). T03 changes no replica count.

## Locked Decisions

- **L19 is the whole scope; "anything else a task finds is raised as a follow-up".** It requires:
  - auth: `JWT_REQUIRE_CONFIGURED=true`, with keys from SSM.
  - A production frontend image: static, unprivileged NGINX, served under `/app`.
  - Separate liveness and readiness groups and `server.shutdown=graceful` in each prod profile, if not already set.
  - The outbox producer in auth, crypto and payment built from Boot's Kafka properties, then pinned to `acks=all`,
    idempotence and its serializers.
- Notification is pinned to one copy (also L19). That is a replica count, so it is T22's.
- **Design §4c:** routes `/app*` go to the frontend; `/`, `/logo.png` and `/r/*` go to the landing page; anything
  else is a 404. The flow `gateway -> frontend:8080, landing:8080`.
- **Design §5:** frontend + landing get 2 × 32 MiB each. **§6:** `frontend/Dockerfile`.
- **agents.md:** flat `application.properties`; values from environment variables; pins (base images by digest);
  no secrets committed.

## Files involved

- **Modify:** `services/{auth,crypto,payment}/src/main/java/com/themistra/<svc>/events/KafkaProducerConfig.java`;
  crypto and payment `KafkaProducerConfigTest.java`.
- **New:**
  - `services/{auth,crypto,payment,notification}/src/main/resources/application-prod.properties`
  - auth `KafkaProducerConfigTest.java`
  - a prod-profile test per service
  - `frontend/Dockerfile`, `frontend/nginx/default.conf` (or similar) and `.dockerignore`
  - image tests under `infra/platform/tools/tests` or `frontend/`
- **Read only:** `infra/local/landing/*` (copied into the image), `frontend/vite.config.ts`, `ci.yml`.

## Dependencies

- `org.springframework.boot.autoconfigure.kafka.KafkaProperties#buildProducerProperties(SslBundles)`,
  `ObjectProvider<SslBundles>`, and `KafkaConnectionDetails` (auth keeps it as the source of bootstrap servers).
- `SigningKeysProperties.requireConfigured`.
- The nginx-unprivileged image (listens on 8080, UID 101) and a Node/pnpm build stage:
  pnpm 12.14.0 installed by hand, because Node 26 has no corepack.

## Acceptance Criteria

- **AC1 (R20, L19):** with `spring.kafka.security.protocol=SASL_SSL`, `spring.kafka.properties.sasl.mechanism=SCRAM-SHA-512`,
  a JAAS config and an SSL truststore set as properties, each of auth, crypto and payment's outbox producer
  carries them. `acks=all`, idempotence and the String serializers still hold, even when `spring.kafka.producer.*`
  says otherwise. auth's bootstrap servers still come from `KafkaConnectionDetails`.
- **AC2 (R30, R32):** under the `prod` profile, each of the four services has `server.shutdown=graceful` and the
  liveness and readiness groups.
- **AC3 (R33):** under `prod`, auth has `require-configured=true`, and it refuses to start without keys.
- **AC4 (L19, §4c):**
  - The frontend image is arm64, multi-stage and runs unprivileged on 8080.
  - It serves the SPA at `/app/`, and a deep link under `/app/` returns the SPA's `index.html`.
  - It serves the landing page at `/`, `/logo.png` and `/r/<id>`, and returns 404 for anything else.
  - Base images are pinned by digest.
- **AC5:** the local stack and every existing suite still pass, because the `local` profile is unchanged.

## Tests required

Named by tasks.md:
- profile-value tests in each service
- per service, a test that a `spring.kafka.*` security setting reaches its outbox producer

Implied:
- `acks` and idempotence cannot be loosened by `spring.kafka.producer.*`
- auth's connection details still win
- auth fails to start under `prod` without keys
- image route table, non-root user and arm64 manifest
- `nginx -t` on the image's config

## Open Questions

- **OQ-T03-1: one image or two for frontend and landing?**
  - (a) One image (`frontend/Dockerfile`) holds the SPA under `/app/` and the landing routes. T22 runs it as the
    two §4c workloads, `frontend` and `landing`, from the same digest, which keeps §4c's names, §5's memory and
    §6's single Dockerfile.
  - (b) Two images.
  - Recommendation: (a). The task text says "included", and §6 lists one Dockerfile.
- **OQ-T03-2: should the prod readiness group include the database?**
  - (a) No: keep Boot's defaults (state only), which "separate groups" already satisfies; the database is a
    follow-up after T27.
  - (b) Add `db`.
  - Recommendation: (a). L19 says "if not already set", and adding `db` would take every copy out of service
    together during a Postgres failover. The 30-minute objective is better served by copies that stay Ready and
    retry.
