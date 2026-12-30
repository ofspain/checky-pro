# infra · T22 · Phase 0 — Repository Understanding

## 1. What exists

- **The layers below:** base (namespaces auth, crypto, payment, notification: restricted, default deny), identity,
  secrets, secret-store, storage, Postgres (T20), Kafka (T21).
- **`gitops/apps/`:** holds only a README.
- **Images:** five, built by `.github/workflows/images.yml` (T4): `themistra/{auth,crypto,payment,notification,
  frontend}`, pushed by digest, signed. It "never writes to the repository: digests are committed from T22 on
  (review F28)"; it uploads `image-digests.json` (workload → repository, tag, digest). Nothing has been pushed yet:
  there is no AWS.
- **The frontend image:** nginx-unprivileged, uid 101, port 8080. It serves the SPA under `/app` by default and the
  landing page with `nginx -c /etc/nginx/landing.conf`.
- **The service images:** distroless `java21-debian12:nonroot`, no shell. `ENTRYPOINT java
  -XX:MaxRAMPercentage=75.0 -jar app.jar`. Ports: auth 8080, crypto 8080, payment 8083, notification 8082.

## 2. What each service reads (measured from `src/main/resources` and `@ConfigurationProperties`)

| Group | Settings |
|---|---|
| All | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `KAFKA_BOOTSTRAP_SERVERS`; prod profile: `KAFKA_SASL_JAAS_CONFIG`, `KAFKA_CA_PEM` (it sets the protocol, mechanism and PEM truststore itself) |
| Prod profiles (T3) | Graceful shutdown with a 20 s phase timeout; liveness and readiness groups |
| auth | `AUTH_ISSUER_URI`, `SPA_REDIRECT_URI`, `SPA_POST_LOGOUT_REDIRECT_URI` (public host, Q6); `JWT_CURRENT_KID`, `JWT_CURRENT_PRIVATE_KEY_PEM` (+ `PREVIOUS`); `JWT_REQUIRE_CONFIGURED` (prod sets it); `MFA_SEED_KEK_ARN`; `{CRYPTO,PAYMENT,NOTIFICATION}_SERVICE_CLIENT_SECRET`. Runs **Flyway at startup** (schema `auth`, `beforeMigrate.sql` creates `citext`) |
| crypto | `AUTH_ISSUER_URI`, `AUTH_JWK_SET_URI`; `themistra.crypto.kms.*` (attestation key id), `themistra.crypto.snapshot.*` (observation bucket), `themistra.crypto.providers.chains[*]` (RPC providers, Q9). Flyway off (local: a `flyway/flyway` job, schema `chain`) |
| payment | `AUTH_*`, `CRYPTO_AUTH_TOKEN_URI`, `CRYPTO_SERVICE_BASE_URL`, `PAYMENT_SERVICE_CLIENT_SECRET`, `RECEIPT_BUCKET`, `RECEIPT_BUCKET_REGION`, `KMS_PUBLIC_KEYS_URL` (public verification host, Q6). Flyway off (schema `payments`) |
| notification | `AUTH_*`, `AUTH_EMAIL_LINK_BASE_URL` (Q6), `EMAIL_TRANSPORT` (SES needs Q6 and FU-T08-1). Flyway off (schema `notifications`) |

**Migrations:**
- crypto's, payment's and notification's migrations create `<svc>_app` and grant it `CONNECT` (via
  `current_database()`) and its table privileges.
- **auth's grant nothing:** its tables belong to whoever runs Flyway, and the app has always connected as that
  user.

## 3. Patterns

- T17/T20/T21 layers, with `substituteFrom` `platform-values` and `platform-outputs`;
- CNPs per §4c;
- ESO from SSM;
- `tools/platform-passwords.py`;
- the kind stages;
- render refuses null values per target.

## 4. Testing conventions

Static tests in `tools/tests` (expectations not from the module under test), lint (kubeconform, kube-linter,
conftest), and the kind script.

## 5. Gaps

- **Owner values:** Q6 (hostnames, email domain) and Q9 (RPC providers) are null, and the image digests do not
  exist yet. Any manifest needing them cannot render today; the Flux target refuses nulls, and it serves every
  layer.
- **Missing CDK outputs:** no output names the MFA KEK, the attestation key, or the receipt and observation buckets.
- **The gateway (T19, not built):** its namespace name is not fixed. The design layout says `gateway`.
- **The kind test:** four Java services, Postgres and Kafka do not fit 7.8 GiB at their real sizes.
