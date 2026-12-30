# infra · T22 · Phase 8 — Independent review

**Self-produced.** The owner ended the Kimi gates on 2026-12-30. This is an adversarial second pass over the
committed build (10cb95cd), in a reviewer's role. Every claim was checked against the source.

| # | Finding | Evidence | Verdict |
|---|---|---|---|
| IR01 | The phase-7 exemption only documents FU-T22-1/2. Once Q6 and the digests are given, apps-values renders and `apps-crypto` applies. Crypto's `TokenAllowlistSeeder` then writes the placeholder contracts into `chain.token_allowlist`, rows that persist past any later fix. | `TokenAllowlistSeeder.java` (an ApplicationRunner; upsert, skip-if-present) | **Accepted, fixed:** `apps-crypto` is `suspend: true`, with the reason in the file. The owner resumes it once Q9 and the real allowlist are in. `apps-crypto-migrate` (DDL) is not suspended. `LayerTest` pins both. |
| IR02 | Does payment's token client match a client auth registers? | auth `services[0].client-id=payment-service`; payment `CRYPTO_AUTH_CLIENT_ID:payment-service` | No defect. Crypto and notification request no tokens; their registered secrets are unused but harmless. |
| IR03 | The resource servers set both `issuer-uri` (public host) and `jwk-set-uri` (internal). Would Spring fetch the issuer's discovery document at startup, reaching the internet? | Boot uses `jwk-set-uri` when set and validates `iss` against `issuer-uri` | No defect; nothing goes to the public host. B5 also shows auth serving its keys internally. |
| IR04 | `KMS_PUBLIC_KEYS_URL` points at the public verification host, but payment's CNP cannot reach it. | design §4c ll. 187-190: payment embeds it in every receipt, never fetches it | No defect. |
| IR05 | Notification sends through SES before FU-T08-1 (SES waits for Q6). | `EMAIL_TRANSPORT=ses` | No defect: apps-values (and so every apps layer) waits for Q6 too. |
| IR06 | Is a migration safe while the old version serves? | R29 | Phase 7 S10 already records it. No new action. |
