# infra · T04 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 pin check outside pytest | **Accepted** | `test_the_workflow_is_fully_pinned` calls `check_workflow_pins.problems` (P6 killed) |
| T02 `image-digests.json` schema | **Accepted** | the inline merge became `tools/images_digests.py`, which refuses a malformed digest or tag, extra or missing fields, and a duplicate workload; 4 tests (P1–P3, P7 killed) |
| T03 dry run, one workload | **Accepted** | `DryRunTest` runs frontend (NGINX) and auth (distroless Java), with 5 PASS each, in 66 s |
| T04 dispatch could publish | **Rejected: already asserted** | `test_only_publish_may_mint…` requires `github.event_name == 'push'` in publish's condition, so a dispatch cannot satisfy it |
| T05 `--all` | **Accepted** | test: five workloads, `any=true` |
| T06 identity test needs the origin | **Accepted** | it pins `ofspain/checky-pro`, the identity task 8 and T22 trust, and skips on a fork |
| T07 `sha-<commit>` tag | **Accepted** | test (P4 killed); `images_digests.py` also refuses another tag form |
| T08 upload and download names | **Accepted** | test (P5 killed) |
| T09 malformed publish JSON | **Rejected: covered** | the dry run parses the publish script's JSON, and `images_digests.py` now refuses a malformed one |
| T10 matrix shape | **Rejected: covered** | the matrix is built from `targets()`, and the CLI and `--all` tests assert its shape |

## Traceability

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| R22 built in CI from this repo, arm64, five workloads | Yes | `images.yml:77` targets, `:101` build, `:135` publish; `images_targets.py:17` | WorkflowTest, TargetsTest | first GitHub run | — |
| R22 push by digest | Yes | `images_publish.sh` (digest read from the registry) | dry run (registry digest = signed digest) | ECR (task 8) | — |
| R22 cosign keyless | Yes (static) | `images.yml:7` identity, `:142` id-token, `images_publish.sh:37` | identity test; dry run with a key | **[L]** first main run after task 8 | — |
| Task 4 SBOM attached | Yes | `images_publish.sh:34` (syft from the registry by digest), `:38` attest | dry run (SPDX verified) | [L] as above | — |
| F28 no digest commits | Yes | no write permission, no git writes | `test_the_workflow_reads_but_never_writes…` | — | — |
| agents.md pins | Yes | actions by SHA; cosign, syft and images in `ci-versions.env`; service `FROM` at `:9` and `:21` × 4 | pin tests, `DockerfilePinsTest` | — | L19 amended by the owner |
| T03 handoff (image tests in CI) | Yes | build and publish frontend-test steps on the image being published | `test_the_tested_frontend_image_is_the_one_published` | — | — |
| OQ-T04-1 push role | In spec | `tasks.md:47` (task 8) | — | built in task 8 | — |

## Principal-engineer answers

1. **Complete?** Yes for T04's boundary. Publishing switches on when task 8 sets the two variables.
2. **Every acceptance criterion?** AC1 and AC4–AC11 are met. AC2 and AC3 are met statically and in the key-based
   dry run; their [L] record is due at the first `main` run after task 8.
3. **LOCKED decisions violated?** None. The L19 change was made by the owner (v0.3.4).
4. **Remaining risks:**
   - The first GitHub run, on the PR, covers runner differences and the GHA cache.
   - IAM trust and the keyless identity are not exercised before task 8.

**PASS** — the five images build natively for arm64 from pinned bases, and the publish chain (push by digest,
keyless signature, signed SBOM) is wired, gated and proven offline.
