# infra · T22 · Phase 9 — Review Resolution

Self-produced, as phase 8 was (owner, 2026-12-30). This resolves phase 8's findings and the defects CI's kind
runs found after it. The `apps` stage could not run on this 8 GiB machine (reaped for memory), so it ran on
GitHub's runners, CI runs 6–20, until run 20 (0e89274b) was green in all 12 jobs.

## Phase 8's findings

| ID | Decision | Reason / change |
|---|---|---|
| IR01 placeholder allowlist | **Accept, fixed in phase 8** | `apps-crypto` is `suspend: true` until Q9 and the real allowlist are in (FU-T22-1/2); `apps-crypto-migrate` is not. `LayerTest` pins both |
| IR02 payment's token client | **No defect** | `payment-service` on both sides |
| IR03 issuer discovery at startup | **No defect** | `jwk-set-uri` is used when set |
| IR04 `KMS_PUBLIC_KEYS_URL` | **No defect** | Embedded in receipts, never fetched |
| IR05 SES before FU-T08-1 | **No defect** | Every apps layer waits for Q6 |
| IR06 migration while the old version serves | **Already recorded** | Phase 7 S10 |

## Defects the kind runs found (CI)

| ID | Sev | Decision | Reason / change |
|---|---|---|---|
| K1 the migrate Jobs' policies | High | **Accept, fixed** (aabd65a2) | Each `<svc>-migrate` CNP lived in `apps/<svc>/network.yaml`, the service layer, which waits for the migrate layer. So under default-deny the Job could not resolve Postgres ("UnknownHost"; the run-8 DNS probe showed "no servers could be reached" while CoreDNS was Running), and the two layers deadlocked. Each CNP moved to `apps/<svc>/migrate/network.yaml`, in the layer it serves. First measured as a musl/short-name cause; that hypothesis was wrong. The FQDN URL it produced (`themistra-pg-rw.postgres.svc.cluster.local`) is harmless and kept |
| K2 `auth_app` could delete Flyway's history | High | **Accept, fixed** (02957d39) | D05's own check: `after-migrate.sql`'s `ALL TABLES` grant includes `auth.flyway_schema_history`. `REVOKE ALL` on it follows the grant. The check then passed (runs 13–20) |
| K3 Kafka unresolvable in the apps stage | — | **Accept, kind stand-in** (c6baf0f2) | The stage leaves Kafka out, and the client refuses an unresolvable bootstrap name. An endpoint-less Service gives it a name that never answers. Production has Kafka (T21) |
| K4 the migrations check after task 23 | — | **Accept, fixed** (c6edd12c) | T23 D06 added afterMigrate callbacks for payment and crypto (the CNPG exporter's grants). `test_t22` and the kind check named auth only; both now name auth, payment and crypto explicitly, not from which files exist |
| K5 ECR Public's data limit | — | **Accept, CI only** (02957d39, 55e44291) | "toomanyrequests: Data limit exceeded" for the pod-identity webhook on shared runners. The kind nodes pull `public.ecr.aws` through the test registry first, seeded by digest from an actions/cache copy; the digest is checked after the copy. Production pulls from ECR Public as before |

S1 (auth's `api.pwnedpasswords.com` egress, fixed in phase 5) still owes its spec amendment: design §4c's auth flow
and FQDN lists, in phase 12.

## Checks after the fixes

tools suite 200 passed, 9 skipped; render `--check` clean; check_literals 0; kubeconform 0 invalid; kube-linter
clean; conftest 1872/1872; shellcheck and actionlint clean. CI run 20: all 12 jobs green. Phase 10 cites the
`apps` stage's checks from the next green run, which posts them as public notices.
