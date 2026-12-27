# infra · T04 · Phase 2 — Task Implementation Brief

**Task** — T4, Images.

**Purpose** — Build the five production images in CI from this repository, natively for arm64, push them to ECR
by digest, and sign each digest and its SBOM with cosign keyless, so T22 can admit only images this workflow made.

**Scope**
- **In:**
  - `.github/workflows/images.yml`.
  - Pins for its actions and tools.
  - The pin check extended to it.
  - Tests of its properties.
  - A local dry run of the sign and verify chain.
- **Out:**
  - ECR repositories, the OIDC provider and the push role (T07, per OQ-T04-1).
  - Digest commits (T22, F28).
  - Admission verification (T22).
  - Service Dockerfiles (L19).

**Business Rules** — R22 (digest, built in CI from this repo, keyless-signed).

**Locked Decisions**
- Task 4: arm64, five workloads, ECR by digest, cosign keyless, SBOM, no digest commits.
- Design §6.
- agents.md: pins, no secrets, measure.
- L19.

**Dependencies**
- Actions: configure-aws-credentials, amazon-ecr-login, setup-buildx, build-push, cosign-installer, and syft (by SHA).
- GitHub OIDC.
- Runner `ubuntu-24.04-arm` (public repository).
- From T07: the ECR repositories and the push role.

**Inputs**
- A push to `main` or a pull request touching a workload.
- Repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY`. They are not secrets, and they are unset until
  T07.
- The region from `config/prod.yaml`.

**Outputs**
- arm64 images in ECR by digest, each with a cosign signature and a signed SPDX SBOM attestation.
- The digests in the job summary.

**State Changes** — ECR contents only, once T07 exists. No repository writes.

**Files to Create**
- `.github/workflows/images.yml`
- `infra/platform/tools/tests/test_t04_images_workflow.py`
- the dry-run script and its drill record under `infra/platform/drills/`

**Files to Modify**
- `infra/platform/tools/ci-versions.env` (cosign and syft)
- the pin step in `infra.yml`, to also check `images.yml`
- `spec/infra/tasks.md` T7, if OQ-T04-1 (a)

**Files NOT to Modify**
- the five Dockerfiles
- `ci.yml`
- any service code
- `infra/deploy/**`, including `secrets/`

**Acceptance Criteria** — AC1–AC6 (Phase 1).

**Required Tests**
- actionlint and shellcheck.
- The pin check on `images.yml`.
- Property tests.
- The local sign-and-verify dry run (key-based), with a negative: a tampered or unsigned digest fails
  verification.
- The [L] first-run record after T07.

**Constraints**
- Job permissions are the minimum: `contents: read`, and `id-token: write` only in the publishing job.
- No long-lived AWS keys.
- No secret in the workflow.
- The workflow never writes to the repository.
- Each workload builds only when its paths change, or on manual dispatch.

**Open Questions**
- OQ-T04-1: the push role and OIDC provider go in T7. This is a spec amendment.
- OQ-T04-2: publish steps gated on repository variables.
- OQ-T04-3: syft SBOM with `cosign attest`.

None blocks the build; each follows the recommendation unless the owner decides otherwise.
