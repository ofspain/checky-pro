# infra · T22 · Phase 7 — Self-review

Each finding was checked against the source before it was accepted.

| # | Finding | Evidence | Outcome |
|---|---|---|---|
| S1 | Auth's R10 breach check calls `api.pwnedpasswords.com` (`application.properties:84-85`, on by default). Design §4c's flows give auth no internet. `BreachCheckClient` fails open, so without the egress every password change waits 3 s and skips the check silently. | `BreachCheckClient.java:18-20,58` | **Fixed:** auth's CNP names that host. Spec amendment (design §4c's flow and FQDN lists) in phase 12. A sweep of every service's properties found no other outbound host (crypto's screening is off by default). |
| S2 | `THEMISTRA_CRYPTO_KMS_KEY_ID` binds `kms.key.id`, not `kms.key-id` (relaxed binding drops dashes), so the attestation key would silently stay `local-only-fake-kms-key-id`. | `application.properties:141` | **Fixed** to `…KMS_KEYID`. S1/S2 of the test fail on the old spelling (probe measured). |
| S3 | My first draft capped metaspace at 128 MiB and the stack at 512 KiB. Neither is in D06, and auth (SAS plus Hibernate) can need more metaspace. | D06 | **Removed;** `-Xmx` only. |
| S4 | The cluster entry listed `generated/platform-values.yaml` by name, so a rendered apps-values would never reach the cluster, and listing it before it exists breaks kustomize. | `clusters/*/kustomization.yaml` | **Fixed:** render writes `generated/kustomization.yaml`, and the entry names the directory. The CI dry run skips it. |
| S5 | Flux would substitute inside the migrations ConfigMap. Five migrations use `$$` (PL/pgSQL), which becomes `$`. | `grep -c '\$\$'` | **Fixed:** `kustomize.toolkit.fluxcd.io/substitute: disabled` on the ConfigMap only. B2 measures it. |
| S6 | Substituted integers (replicas, grace, preStop) are strings in git; kubeconform strict failed six Deployments. | measured | **Fixed:** the checks read `flux-substitute.py`'s copy (real platform-values, no stand-ins). |
| S7 | Crypto's token allowlist seeds placeholder contracts with `local-only-unsigned-placeholder` signatures. The services call real entries "an operational/deployment concern", and nothing says what signs them. | `application.properties:108-137` | **FU-T22-2, owner.** An exact, self-checking exemption in S2. Crypto must not run in prod before it. |
| S8 | Crypto's providers (`providers.chains[*]`) and their egress wait for Q9. | the T22 brief | **FU-T22-1, owner,** with the same exemption mechanism. |
| S9 | Only auth and payment are exercised in kind (D11). Crypto, notification and web are covered statically, and web by a `docker run` under its security context. | D11 | Accepted (memory: 7.8 GiB Docker). |
| S10 | A migration runs while the old version still serves. It must be backward compatible (expand, then contract). | R29 | That is the services' migration discipline, unchanged here. README note. |
| S11 | Notification's single copy plus a PDB of `maxUnavailable 1` means a drain stops it briefly. | R31, FU-INFRA-1 | Accepted, as R31 records. Recreate avoids two consumers during a rollout. |
| S12 | The `apps-*` layers depend on `data-kafka` and, except auth, on `apps-auth`: an auth failure holds every service. | D01 | Intended. Their tokens and JWKS come from auth. |
