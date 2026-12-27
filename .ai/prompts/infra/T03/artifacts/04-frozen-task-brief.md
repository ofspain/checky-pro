# infra · T03 · Phase 4 — Frozen Brief

STATUS: FROZEN (2026-12-27, on the defaults per the owner's standing practice)

**OQ-T03-1 → (a)** one image; it runs as the two §4c workloads, chosen by its command (D01).
**OQ-T03-2 → (a)** readiness and liveness are Boot's state-only groups; adding the database is revisited after
T27 (D07).

## Kimi's findings (03-design-challenge.md), each checked

| ID | Verdict | Amendment |
|---|---|---|
| D01 one image, two workloads | **Accepted, other selector** | two NGINX configs in the image: `frontend.conf` (`/app*` only) and `landing.conf` (`/`, `/logo.png`, `/r/*` only), both 404 otherwise. The default command serves the frontend, and T22's landing Deployment passes `nginx -c /etc/nginx/landing.conf -g 'daemon off;'`. A command needs no entrypoint script or environment variable. An image test per site |
| D02 auth keeps connection details | **Accepted (already AC1)** | auth starts from `buildProducerProperties`, then sets bootstrap from `KafkaConnectionDetails`; a test with a connection-details bean whose bootstrap differs from the property |
| D03 truststore convention | **Accepted, the measured convention** | S2 measured (`spikes/s2-data/payment.yaml:41-45`) the CA inline as PEM through `SPRING_KAFKA_SSL_TRUST_STORE_CERTIFICATES`, not a mounted file. Each prod profile of the three producers sets `spring.kafka.security.protocol=SASL_SSL`, `spring.kafka.properties.sasl.mechanism=SCRAM-SHA-512` and `spring.kafka.ssl.trust-store-type=PEM` (fixed by R20). The JAAS config and the CA come from `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM` **without defaults**, so a missing secret fails startup by name. notification's consumer gets the same four lines |
| D04 pins | **Accepted** | every `FROM` pinned by multi-arch index digest, inline with a version comment; pnpm installed as `npm install -g pnpm@12.14.0`, an exact version from the registry, which checks the package's integrity hash. A pytest checks every `FROM` in `frontend/Dockerfile` has `@sha256:` |
| D05 shutdown timeout | **Accepted** | `spring.lifecycle.timeout-per-shutdown-phase=20s` in every prod profile (20 rather than 25, to leave room for T22's preStop of 5 s inside a 30 s grace period). The handoff is in the file's comments |
| D06 notification validator | **Accepted (verified, `LinkPropertiesStartupValidation.java:21`)** | the notification prod test supplies `AUTH_EMAIL_LINK_BASE_URL`; that the variable is required is stated in the profile's comments |
| D07 readiness contents | **Accepted** = OQ-T03-2 (a), stated in the profile's comments |
| D08 both override routes | **Accepted** | the override test sets `spring.kafka.producer.acks=1`, `spring.kafka.properties.acks=1`, and both idempotence routes `=false`; the producer still has `all` / `true` |
| D09 split image tests | **Accepted** | pytest: a static part (Dockerfile pins, `nginx -t` of both configs in the pinned NGINX image) and a runtime part (build, run each site, route table, UID, architecture), skipped with a reason when Docker is absent. CI wiring is T04's `images.yml` |
| D10 no build-time env values | **Accepted** | stated in a comment in `frontend/Dockerfile` |
| D11 arm64 on amd64 | **Accepted** | multi-arch bases; build with `docker buildx build --platform linux/arm64` (native here); the test asserts the image's architecture is arm64 |
| D12 auth test parity | **Accepted** | auth's test covers (1) connection-details bootstrap, (2) acks, idempotence and serializers, (3) security settings reaching it, (4) the overrides of D08; the same four in crypto and payment (bootstrap from the property) |
| D13 handoff | **Accepted, in place** | comments in each `application-prod.properties`: probe paths, drain timeout, required environment variables. No separate file |

## Frozen scope

In addition to the Phase 2 brief:
- **Files to Create:**
  - `frontend/nginx/frontend.conf` and `frontend/nginx/landing.conf`.
  - `frontend/.dockerignore`, or one at the root if the build context needs it.
  - `infra/platform/tools/tests/test_t03_frontend_image.py`.
  - Each service's `ProdProfileTest`.
- **Files to Modify:** unchanged from the Phase 2 brief.
- **Files NOT to Modify:** unchanged from the Phase 2 brief.
- **Spec unchanged:** design §4c's routes, and §6's one `frontend/Dockerfile`.

## Frozen acceptance criteria

- **AC1–AC5** as in the Phase 2 brief.
- **AC6:** under `prod`, the four Kafka clients use SASL_SSL with SCRAM-SHA-512 and a PEM CA. A missing JAAS config
  or CA fails startup by name (D03).
- **AC7:** `timeout-per-shutdown-phase=20s` under `prod` (D05).
- **AC8:** one image, two sites by command. Each answers only its routes (D01).
