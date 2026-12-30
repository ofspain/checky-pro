# infra · T22 · Phase 4 — Frozen Brief

Frozen on phase 3's recommendations (self-produced; the owner ended the Kimi gates on 2026-12-30).

- **D01 Layout.**
  - `gitops/apps/{auth,crypto,payment,notification,web}/`; namespace `web` (restricted, deny) for frontend and
    landing.
  - Layers (in `layers.yaml`): `apps-<svc>-migrate` (→ `data-postgres`) and `apps-<svc>` (→ its migrate layer,
    `data-kafka`) for each service; `apps-web` (→ `infra-base`).
- **D02 Values (C1).**
  - Render target `apps` → `gitops/clusters/<env>/generated/apps-values.yaml` (ConfigMap `apps-values`).
  - It holds the owner values (hostnames, email domain, RPC providers) and the image digests.
  - With any null it writes nothing and reports the missing ones; `--check` passes. Every apps layer
    substitutes from it.
- **D03 Images.**
  - `images.<workload>.digest` in config (null until the first CI push).
  - `tools/images-pin.py <env> image-digests.json` writes them.
  - The reference is `${ecr_registry}/themistra/<w>@<digest>`, with `ecr_registry` from `platform-outputs`.
- **D04 Migrations (C2, C4, C5).**
  - render writes `gitops/apps/<svc>/generated/migrate.yaml`: ConfigMap `<svc>-migrations` (the SQL files) and Job
    `<svc>-migrate-<hash8>`.
  - The Job runs `flyway/flyway` by digest as `<svc>_owner` (`pg-<svc>-owner`):
    `-url=jdbc:postgresql://themistra-pg-rw.postgres.svc:5432/<svc>?sslmode=verify-full`, `-schemas=<schema>`
    (auth `auth`, crypto `chain`, payment `payments`, notification `notifications`).
  - The Job runs restricted, with `backoffLimit: 1` and no TTL.
- **D05 auth's grants (C3):** `gitops/apps/auth/after-migrate.sql`, added to auth's ConfigMap as
  `afterMigrate.sql`. The app gets `SPRING_FLYWAY_ENABLED=false`.
- **D06 Deployments (C6–C8):**
  - replicas, memory (= limit), heap and CPU request from config: auth, crypto, payment 2 × 768 MiB (`-Xmx512m`);
    notification 1 × 640 (`-Xmx416m`); frontend and landing 2 × 32;
  - `JAVA_TOOL_OPTIONS` sets `-Xmx`, `-XX:MaxMetaspaceSize=128m` and `-Xss512k`;
  - probes on `/actuator/health/{liveness,readiness}`, plus a startup probe;
  - `RollingUpdate` maxSurge 1 / maxUnavailable 0 (notification `Recreate`);
  - `preStop.sleep` 10 s, grace 40 s;
  - spreads as C8;
  - read-only root with `/tmp` emptyDir; uid 65532 (frontend 101);
  - `automountServiceAccountToken: false`. The webhook projects its own token;
  - a PDB: `minAvailable` 1, or `maxUnavailable` 1 for single copies.
- **D07 Settings:** each Deployment sets every setting its code reads without a usable production default (00 §2).
  - Internal URLs: `http://auth.auth.svc:8080`, `http://crypto.crypto.svc:8080`.
  - Public: `https://<app_hostname>` and the verification host.
  - `SPRING_PROFILES_ACTIVE=prod`.
  - Kafka: `KAFKA_SASL_JAAS_CONFIG` and `KAFKA_CA_PEM` (the names in the prod profiles; this corrects T21's README
    table).
- **D08 Secrets (C10):**
  - `platform-passwords.py` writes `/<p>/<e>/auth/jwt-kid`, `auth/jwt-private-key` (RSA 2048, PKCS#8 PEM) and
    `auth/client/<crypto|payment|notification>`;
  - ESO puts them into `auth`, and `client/payment` also into `payment`.
- **D09 Outputs (C9):** as C9, in CDK, `inventory.py` and their tests.
- **D10 Network (R18):** one CNP per workload, exactly §4c:
  - ingress from namespace `gateway` (T19's contract) on the service port; payment → crypto:8080; payment, crypto
    and notification → auth:8080;
  - egress to DNS, postgres:5432, kafka:9093, the named services, and the §4c `toFQDNs` on 443. crypto's RPC hosts
    come from `apps-values`;
  - the migration Jobs: postgres and DNS only.
- **D11 kind (C11):** stage `apps` as C11. It checks:
  - each Job completes before its Deployment exists;
  - auth and payment Ready as `<svc>_app` with ESO's Secrets; auth on its JWT key;
  - a staged broken migration: the Job fails, `apps-payment-migrate` is not Ready, and payment keeps serving the
    old copy.
- **D12 Lean:** the build, the kind stage, one static test file, lint, and the suites.
