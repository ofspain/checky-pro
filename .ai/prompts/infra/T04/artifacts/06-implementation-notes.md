# infra · T04 · Phase 6 — Implementation Notes

Commit c3913d1c, following the frozen brief (04) and plan (05).

## Built

- **`.github/workflows/images.yml`:**
  - Jobs: `targets` → `build` (PRs and dispatch) | `publish` (a push to main) → `digests`.
  - Publish has the only `id-token: write`. Its push, sign and attest steps run only when `AWS_IMAGES_ROLE_ARN`
    and `ECR_REGISTRY` are set (task 8); until then it logs a notice.
  - The signing identity for T22 is in the header.
- **`infra/platform/tools/`:**
  - `images_targets.py`: the matrix, built from what each Dockerfile copies.
  - `images_publish.sh`: push, digest, syft, sign, attest.
  - `images_dry_run.sh`.
  - `requirements-images.txt`; `cdk/requirements.txt` now includes it, so no pin is typed twice.
  - `ci-versions.env`: cosign, syft, and the cosign and registry images.
- **Service Dockerfiles:** both `FROM` lines pinned by multi-arch digest, with a version comment. Nothing else
  changed (L19 as amended). `DockerfileModulePomsTest` passes.
- **`infra.yml`:**
  - It also runs when `images.yml`, a Dockerfile or `frontend/nginx/` changes, so the pin checks gate them.
  - Its pin step checks `images.yml`.
- **`test_t03_frontend_image.py`:** `T03_IMAGE_TAG` uses the given image instead of building one, so the image
  tested is the one published.

## Deviations

- The frozen brief says "one `image-digests.json` artifact". Each matrix leg uploads its own JSON, plus its SBOM,
  and the `digests` job merges them into `image-digests.json`. The result is the same file.
- Manual dispatch never publishes (the frozen D07 gate is a push to main only), even on main.

## Results

- **Tool suite:** 98 passed, 9 skipped. The 18 T04 tests include the dry run behind `T04_DRY_RUN=1`.
- **Workflows:**
  - actionlint, with shellcheck, is clean.
  - The pin check is clean on both workflows.
  - shellcheck on the two scripts shows only two SC2329 notices, both false positives, each disabled with a
    comment.
- **Dry runs:** frontend and auth, all checks PASS
  (`infra/platform/drills/2026-12-27-t04-images-dry-run.md`).
- **Mutation:** 9 workflow and target rows plus 1 dry-run row, all killed, with clean controls. M2's 19 failures
  are genuine breadth: every Java workload loses its four POM inputs.
