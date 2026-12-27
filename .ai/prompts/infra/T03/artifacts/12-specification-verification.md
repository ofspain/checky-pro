# infra · T03 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 notification's guard | **Accepted, documented (delegated)** | AC6 for notification is met by T22's non-optional `secretKeyRef`, as recorded in phase 9 R01, in the profile, and here. A service-level validator is new code beyond L19 |
| T02 PLAINTEXT downgrade | **Rejected** | pinning SASL_SSL in code would break the local stack, which is PLAINTEXT. The protocol is the profile's to set, and whoever can set a pod's environment can also replace its credentials, so the pin would not protect anything |
| T03 full suites not gated | **Rejected for T03; raised as FU-T03-1** | measured: `ci.yml:45` runs only auth's suite; crypto, payment and notification run in no CI job. That predates T03, and fixing it is outside L19 |
| T04 crypto/payment bootstrap | **Accepted** | `spring.kafka.producer.bootstrap-servers` is honoured, a case a map built from the shared property alone would miss (test; mutant L1 killed) |
| T05 labels | **Accepted** | static test; L3 killed |
| T06 lockfile regex | **Accepted** | YAML parser. It found that pnpm 12 writes two documents; the test requires exactly one `pnpm@12.14.0` resolution |
| T07 configs copied | **Accepted** | static test for both configs and the landing files; L4 killed |
| T08 blank JAAS | **Accepted** | each secret blanked in turn, refused by its key; L2 killed |
| T09 builder capability | **Accepted** | the runtime class skips with a reason when the host cannot run a `linux/arm64` container |
| T10 inherited env | **Rejected** | the runtime stage is NGINX (its `NGINX_VERSION`-style variables are not environment-specific), and there is no `ARG` or `ENV` of ours, which is tested |

## Traceability

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| L19 producers from Boot's properties, settings pinned last | Yes | auth `KafkaProducerConfig.java:34, 43`; crypto and payment `:32, 37` | `KafkaProducerConfigTest` × 3 | — | crypto/payment bootstrap from the property, as before (R03) |
| AC6 missing or blank secret refused by name | Yes for the 3 producers | `refuseUnresolved` at auth `:55`, crypto and payment `:49` | missing + blank × 3 | notification → T22 | **delegated**, recorded |
| R20 SCRAM-SHA-512 over TLS | Yes (client side) | `application-prod.properties:22` (notification `:25`) | profile test × 4 | users/ACLs are T21's | — |
| R30/R32 groups, graceful drain at 20 s | Yes | `application-prod.properties:11, 16` × 4 | profile tests × 4 | pod side is T22's | — |
| R33 auth requires keys | Yes | auth `application-prod.properties:30` | 4 auth tests incl. the real `JwksConfig` bean | two-copy interoperability is live (T22/T27) | — |
| L19 frontend image, unprivileged NGINX, `/app` | Yes | `frontend/Dockerfile:13, 30, 36, 38`; `frontend.conf:40`; `landing.conf:35` | 17 image tests | — | landing in the same image, by command (OQ-T03-1 a) |
| §4c routes, 404 otherwise | Yes | both configs | runtime route tests | — | — |
| AC5 local unchanged, suites green | Yes, for what runs here | — | `theLocalProfileIsUnchanged` × 4; auth 837, crypto 854 | 9 tests need the stopped shared broker | recorded, not passed |
| agents.md pins, no secrets | Yes | digests; pnpm sha512 from the lockfile | static tests; gitleaks (none in T03 files) | — | — |

## Principal-engineer answers

1. **Complete?** Yes: everything L19 asks of the services, plus the frozen amendments and the accepted findings.
2. **Every acceptance criterion?** AC1–AC5, AC7 and AC8 are met. AC6 is met for the three producers; for
   notification it is delegated to T22 with a stated requirement.
3. **LOCKED decisions violated?** None. Nothing outside L19 was changed. FU-T03-1 (CI runs only auth's suite) is
   raised, not fixed.
4. **Remaining risks:**
   - 9 integration tests not run here.
   - notification's guard depends on T22.
   - The first full prod boot (SCRAM Kafka, TLS Postgres) happens in T22.

**PASS** — the services take their production settings from the environment and refuse missing secrets and keys,
and one pinned arm64 image serves both static sites.
