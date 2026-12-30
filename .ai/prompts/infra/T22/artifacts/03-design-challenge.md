# infra · T22 · Phase 3 — Design Challenge

**Self-produced.** The owner ended the Kimi gates on 2026-12-30. An adversarial pass over the brief, checked
against the code.

| # | Challenge | Evidence | Recommendation |
|---|---|---|---|
| C1 | **Owner nulls would break every layer.** If the apps' Q6/Q9 values go into `platform-values`, render refuses the flux target and base, data and Kafka stop rendering | `render.py:166` `refuse_nulls` per target | A separate `apps` target writes ConfigMap `apps-values`. While a value it needs is null, it renders nothing and says which values are missing; `--check` accepts that. The apps layers read `apps-values` and cannot reconcile until it exists |
| C2 | **The migration SQL has no home in the cluster.** The images are distroless (no shell to unpack the jar) | `services/*/Dockerfile:21` | render generates a ConfigMap of each service's `db/migration` files, plus a Job named with their hash. `flyway/flyway` (local's 11.7.2, by digest) runs them as `<svc>_owner`. `--check` keeps them equal to the source |
| C3 | **auth_app could do nothing.** auth's migrations grant nothing, and auth migrated at startup as its own user | `db/migration/V1..V10` (no GRANT) | auth's Job adds an infra-owned `afterMigrate.sql` granting `auth_app` USAGE and DML on schema `auth`, plus default privileges. The app runs as `auth_app` with `SPRING_FLYWAY_ENABLED=false`. No service change (L19) |
| C4 | **The migration Job must not be re-run or edited in place.** A Job's template is immutable, and a TTL would make Flux recreate it | k8s Job semantics | The name carries the migrations' hash; no `ttlSecondsAfterFinished`; Flux prunes the old Job |
| C5 | **R29's "stops the rollout"** | Flux `wait` + `dependsOn` | Layer `apps-<svc>-migrate` (wait, Job Complete) before `apps-<svc>`. A failed Job keeps the first not Ready, so the Deployment is never updated |
| C6 | **notification ×1 (FU-INFRA-1):** a rolling surge briefly runs two | R31, L19 | `strategy: Recreate` for notification only; the gap is FU-INFRA-1's known cost |
| C7 | **`preStop` needs a binary** the distroless image lacks | — | Kubernetes' native `lifecycle.preStop.sleep` (1.37). Grace period = preStop + the 20 s shutdown phase + 10 s |
| C8 | **"Different nodes" and "across zones"** both | R30, R31 | hostname spread `DoNotSchedule` (maxSkew 1) and zone spread `ScheduleAnyway`. A surge pod still fits with one node down (2/1) |
| C9 | **Missing outputs** | `security.py`, `data.py` outputs | Add `AttestationKeyArn`, `MfaKekArn`, `ReceiptsBucketName`, `ObservationsBucketName`; `inventory.py` adds them and `ecr_registry` to `platform-outputs`, validated |
| C10 | **Secrets nobody generates yet** | `auth` `JWT_*`, `*_SERVICE_CLIENT_SECRET` | `platform-passwords.py` also writes the RSA key (PKCS#8 PEM, from `cryptography`), its kid, and the three client secrets, once. Check auth's PEM format first |
| C11 | **The kind budget** | 7.8 GiB | Stage `apps`: T20's Postgres patched to 1 instance; Kafka layers dropped and stand-in `kafka-*` Secrets (startup only; readiness is `readinessState`); auth and payment built from the repo, pushed to the test registry and referenced **by digest**, ×1. It measures R29 (order and failure), real Secrets and C3 |
| C12 | **The landing page is the frontend image** | `frontend/Dockerfile:30-38` | Two Deployments in `web`, landing with `nginx -c /etc/nginx/landing.conf`. Both need `/tmp` writable for a read-only root |
