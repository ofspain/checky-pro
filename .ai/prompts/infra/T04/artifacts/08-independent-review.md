# infra · T04 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T04 — Images |
| **Reviewed** | `.github/workflows/images.yml`, `.github/workflows/infra.yml`, `infra/platform/tools/images_targets.py`, `infra/platform/tools/images_publish.sh`, `infra/platform/tools/images_dry_run.sh`, `infra/platform/tools/tests/test_t04_images_workflow.py`, `infra/platform/tools/ci-versions.env`, `services/{auth,crypto,payment,notification}/Dockerfile`, `.ai/prompts/infra/T04/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/T04/artifacts/07-self-review.md`, `infra/platform/drills/2026-12-27-t04-images-dry-run.md` |
| **Date** | 2026-12-27 |

Fresh, adversarial review of the completed T04 implementation. No code changes proposed. The non-dry-run Python tests and the workflow pin check were run before writing this review and passed; `shellcheck` is not installed locally, but the implementation notes report it clean.

---

## Findings

### T4-R01 — `digests` job fails when publishing is gated off because there are no artifacts to download (Medium)

- **Issue**: The `publish` job uploads artifacts only when `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` are set. The `digests` job runs whenever `publish` succeeds, even if no matrix leg uploaded anything. `actions/download-artifact` v4 fails if its pattern matches no artifacts, so every `main` run before task 8 will end with a red `digests` job.
- **Evidence**: `.github/workflows/images.yml:193-197`, `images.yml:200-209`.
- **Recommendation**: Gate the `digests` job on the same variables, e.g. `if: always() && needs.publish.result == 'success' && vars.ECR_REGISTRY != '' && vars.AWS_IMAGES_ROLE_ARN != ''`, or have the `publish` job emit an output from its gate step and check that output.
- **Confidence**: High.

### T4-R02 — `images_publish.sh` mounts the host Docker socket into the syft container (Medium)

- **Issue**: The SBOM generator gets full access to the runner's Docker daemon. A compromised syft image could escape, tamper with the just-built image, or exfiltrate. It also couples the SBOM to the local daemon rather than to the exact digest pushed to ECR.
- **Evidence**: `infra/platform/tools/images_publish.sh:27`.
- **Recommendation**: Scan the pushed ECR image by digest instead: `syft "$repository@$digest"`. The registry credentials from `amazon-ecr-login` are already available. This removes the socket mount and proves the SBOM matches what T22 verifies.
- **Confidence**: Medium.

### T4-R03 — Keyless signing and ECR push are unproven until after task 8 (Medium)

- **Issue**: The local dry run proves the sign/attest/verify mechanics with a throwaway key and a local registry, but the actual OIDC token exchange, ECR login, push and keyless signature are only exercised on the first real `main` run after task 8. A misconfiguration (trust policy, missing IAM permission, wrong region) will surface late.
- **Evidence**: `infra/platform/drills/2026-12-27-t04-images-dry-run.md:25-26`; self-review SR1.
- **Recommendation**: Keep the [L] first-run record, and add an optional pre-T8 smoke step in `publish` that assumes the role and lists ECR repositories (no push) when the variables are present, so trust and permission errors are caught before the first real publish.
- **Confidence**: Medium.

### T4-R04 — The `build` and `publish` jobs duplicate build and test steps (Medium)

- **Issue**: The two jobs contain identical `docker/build-push-action` blocks and frontend test steps. A future edit to one (build arg, label, test flag) could be forgotten in the other, causing PR builds to pass while `main` publishes a differently built image.
- **Evidence**: `.github/workflows/images.yml:97-126` and `images.yml:129-162`; self-review SR2.
- **Recommendation**: Extract the common build/test steps into a composite action under `.github/actions/build-image/action.yml`, or add a test that asserts the two jobs' build/test step definitions are identical.
- **Confidence**: Medium.

### T4-R05 — `actions/checkout` persists credentials in the publish job (Low)

- **Issue**: The publish job has `id-token: write` for cosign/AWS. The default `actions/checkout` leaves a temporary GitHub token on disk for the job duration; a lateral compromise in that job could use it.
- **Evidence**: `.github/workflows/images.yml:143`.
- **Recommendation**: Add `with: { persist-credentials: false }` to every `actions/checkout` step, especially in the publish job.
- **Confidence**: Low.

### T4-R06 — No job-level timeout is set (Low)

- **Issue**: A stuck Maven dependency download, Docker build or ECR push could consume the runner's maximum six-hour window, delaying feedback and wasting minutes.
- **Evidence**: `.github/workflows/images.yml` has no `timeout-minutes` on any job.
- **Recommendation**: Add reasonable timeouts: e.g., 10 minutes for `targets`, 45 minutes for `build`/`publish` matrix legs, and 10 minutes for `digests`.
- **Confidence**: Low.

### T4-R07 — The SBOM is generated from the local tag, not the registry digest (Low)

- **Issue**: `images_publish.sh` scans `docker:$local_tag` and then signs `repository@digest`. The content should be identical, but there is no assertion that the bytes syft sees are exactly the bytes at the pushed digest.
- **Evidence**: `infra/platform/tools/images_publish.sh:23-32`.
- **Recommendation**: Either scan the pushed image by digest (see R02) or add an assertion that the local image's digest matches the registry digest before generating the SBOM.
- **Confidence**: Low.

### T4-R08 — Push, sign and attest have no retry (Low)

- **Issue**: `docker push`, `cosign sign` and `cosign attest` each run once. A transient ECR or Sigstore/Fulcio hiccup will fail the whole matrix leg.
- **Evidence**: `infra/platform/tools/images_publish.sh:22-32`.
- **Recommendation**: Wrap each network-dependent command in a small retry loop (e.g., 3 attempts with backoff) or document in the runbook that re-running the workflow is the recovery path.
- **Confidence**: Low.

### T4-R09 — The dry-run script does not verify the signed image digest matches the pushed digest (Low)

- **Issue**: `images_dry_run.sh` verifies the signature and attestation for the digest returned by `images_publish.sh`, but it does not independently re-read the registry digest and compare it. A bug in the publish script that returned the wrong digest would be masked.
- **Evidence**: `infra/platform/tools/images_dry_run.sh:39-55`.
- **Recommendation**: Add an independent `docker buildx imagetools inspect` call in the dry run to read the registry digest and assert it equals the signed digest.
- **Confidence**: Low.

### T4-R10 — `targets` job does not fail fast on a missing `images_targets.py` dependency (Low)

- **Issue**: The `targets` job invokes `python3 infra/platform/tools/images_targets.py` directly. If `requirements-images.txt` packages are missing, the failure message may be unclear.
- **Evidence**: `.github/workflows/images.yml:88-94`.
- **Recommendation**: Add a small step that imports `images_targets` and validates the workload map, or rely on the fact that the script only uses the standard library (`json`, `re`, `sys`, `argparse`). It does, so this is minor.
- **Confidence**: Low.

### T4-R11 — The `publish` job installs Python and pip dependencies even when not publishing (Info)

- **Issue**: When task 8 variables are unset, the `publish` job still installs Python and the tool requirements before reaching the gate. This adds a few seconds to every `main` run.
- **Evidence**: `.github/workflows/images.yml:156-158`.
- **Recommendation**: Move the Python setup and `pip install` steps after the gate step, or gate them with the same `steps.gate.outputs.publish == 'true'` condition.
- **Confidence**: Low.

### T4-R12 — `workflow_dispatch` on `main` never publishes (Info)

- **Issue**: The publish job requires `github.event_name == 'push'`, so a manual dispatch from `main` builds and tests but does not publish. This matches the frozen brief, but it may surprise an operator who expects a manual run to also publish.
- **Evidence**: `.github/workflows/images.yml:131`.
- **Recommendation**: Document this behaviour in the workflow header or in `frontend/README.md` so future operators know manual runs are test-only.
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m pytest infra/platform/tools/tests/test_t04_images_workflow.py -k 'not DryRunTest'` | 17 passed, 1 deselected |
| `python3 infra/platform/tools/check_workflow_pins.py .github/workflows/infra.yml .github/workflows/images.yml` | 0 unpinned references |
| `shellcheck` on `images_publish.sh` / `images_dry_run.sh` | not installed locally; implementation notes report clean |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The most important residual risks are:

- **R01**: the `digests` job will fail on `main` until task 8 sets the repository variables.
- **R02/R03/R07**: the SBOM generation and keyless signing paths are not fully proven without a real ECR/OIDC run.
- **R04**: duplicated build/test steps between `build` and `publish` create a maintenance hazard.

These are acceptable for the current task boundary, but R01 should be fixed before the next `main` push to avoid a red workflow.
