# infra · T03 · Phase 7 — Self-Review

| ID | Finding | Severity | Where | Disposition |
|---|---|---|---|---|
| SR1 | notification's missing-secret guard lives in the pod (T22), not the service | Medium | `notification/application-prod.properties` | stated in the notes and the profile; T22 must use non-optional `secretKeyRef` |
| SR2 | `refuseUnresolved` checks only for `${`; an **empty** JAAS value (variable set to "") passes and fails at first publish | Low | three `KafkaProducerConfig` | a set-but-empty secret is an ESO/T17 defect; left, noted |
| SR3 | the profile tests read the config through Boot's processor, not a started context: a bean that rejects a value at startup is not exercised (except `SigningKeyMaterial.load`, called directly) | Low | `ProdProfileTest` × 4 | a full prod boot needs SCRAM Kafka + Postgres TLS: that is T22/T27's live check |
| SR4 | the runtime image tests are off by default (build ~1 min) | Low | `test_t03_frontend_image.py` | T04's `images.yml` runs them with the flag |
| SR5 | the frontend build stage runs `pnpm build`, i.e. oxlint and `tsc` too, so a lint failure fails the image | Info | Dockerfile | intended: the image is what CI already accepts |
| SR6 | the landing page's CSP and security headers lived at the demo's edge; the image sets none | Low | `landing.conf` | headers are the gateway's (T19); noted for T19 |
| SR7 | `absolute_redirect off` gives `Location: /app/`; behind the gateway this stays on the public host | Info | `frontend.conf` | runtime test asserts it |
