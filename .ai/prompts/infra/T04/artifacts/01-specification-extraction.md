# infra · T04 · Phase 1 — Specification Extraction

## Business Rules

- **R22:** images are referenced by digest, built in CI from this repository, and signed with cosign keyless
  through GitHub OIDC. The cluster refuses an unverified image; that half is T22's.
- **R11** (context): ECR repositories are stateful and `RETAIN`, which is T07's.
- **R48** (context): the S3 gateway endpoint allows the ECR layer bucket, which is T08's.

## Locked Decisions

- **Task 4 as written:** `.github/workflows/images.yml`; arm64; five workloads; push by digest to ECR; cosign
  keyless; an SBOM attached; **no digest commits** (review F28: from T22 on).
- **Design §6:** `images.yml` (build, sign, push, digest commit; the digest commit is deferred by F28).
- **agents.md:** pins everywhere, no secrets, measure.
- **L19:** no service changes, so the service Dockerfiles stay as they are.

## Files involved

- **New:**
  - `.github/workflows/images.yml`
  - `infra/platform/tools/tests/test_t04_images_workflow.py`
- **Possibly extended:**
  - `infra/platform/tools/check_workflow_pins.py`, to cover `images.yml` (today it reads the file it is given).
  - `.github/workflows/infra.yml`'s pin step, to check `images.yml` too.
  - `tools/ci-versions.env`, for the cosign and syft versions.
- **Read only:** the five Dockerfiles, `test_t03_frontend_image.py`, `config/*.yaml`.

## Dependencies

- `aws-actions/configure-aws-credentials` and `amazon-ecr-login`.
- `docker/setup-buildx-action` and `build-push-action`.
- `sigstore/cosign-installer` (cosign v2 or v3, keyless) and syft (`anchore/sbom-action` or a pinned binary).
- GitHub OIDC (`permissions: id-token: write`).
- From T07, not yet built: ECR repositories and a push role.

## Acceptance Criteria

- **AC1 (R22):** on a push to `main`, each changed workload is built for `linux/arm64` on an arm64 runner and
  pushed to ECR by digest.
- **AC2 (R22):** each pushed digest is signed with cosign keyless, with the identity being this repository's
  `images.yml` on `main`.
- **AC3 (task 4):** each digest has an SBOM attestation, also signed.
- **AC4 (F28):** the workflow commits nothing.
- **AC5 (agents.md):** every action is pinned by SHA and every tool by version and digest; the job permissions
  are the minimum.
- **AC6 (T03 handoff):** the frontend's runtime image tests run in the workflow.

## Tests required

- actionlint and shellcheck.
- A pin check over `images.yml`.
- A pytest over the workflow's properties: arm64 runner and platform, push by digest, no `contents: write` and no
  `git push`, `id-token` only where signing happens, five workloads, identity.
- A local dry run of the build → push by digest → sign → attest → verify chain against a throwaway registry, with a
  throwaway key, because keyless needs a real Actions run.
- A [L] record of the first real run, which needs T07.

## Open Questions

- **OQ-T04-1 (spec gap): who creates the GitHub OIDC provider and the image-push role?**
  - (a) T07's data stack, next to the ECR repositories. The role may push only to the five repositories, and its
    trust is limited to `repo:ofspain/checky-pro:ref:refs/heads/main` (spec amendment).
  - (b) A new task.
  - Recommendation: (a).
- **OQ-T04-2: until the role and repositories exist, what does `images.yml` do?**
  - (a) On pull requests and on `main` it builds all five for arm64 and runs the frontend's image tests. The push,
    sign and attest steps run only when the repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` are
    set. Until then they are skipped with a notice, and AC1–AC3's [L] record is made at the first run after T07.
  - (b) Wait for T07.
  - Recommendation: (a).
- **OQ-T04-3: SBOM form?**
  - (a) syft SPDX JSON, attached with `cosign attest` under the same keyless identity, so T22 can verify both
    with one policy.
  - (b) BuildKit's own `--sbom` attestation, which is unsigned.
  - Recommendation: (a).
