# infra · T04 · Phase 13 — PR Preparation

**Commit title:** `infra(T04): images workflow — arm64 builds, push by digest, keyless signatures, SBOMs`

**Commit message:**
```
Add .github/workflows/images.yml: build the five production images natively on GitHub's arm64 runner, test
the frontend image that will be published, and on a push to main push each to ECR, sign its registry digest
with cosign keyless and attach a signed syft SPDX SBOM. Publishing waits for task 8's role and registry
variables; pull requests never push or sign; nothing is written to the repository. Pin the service Dockerfiles'
base images by digest (L19 as amended by the owner).

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `.github/workflows/images.yml`, `infra.yml` (triggers, pin step)
- `services/*/Dockerfile` (`FROM` only)
- tools: `images_targets.py`, `images_publish.sh`, `images_dry_run.sh`, `images_digests.py`, `ci-versions.env`,
  `requirements-images.txt`, `cdk/requirements.txt`
- tests: `test_t04_images_workflow.py`; `T03_IMAGE_TAG` in `test_t03_frontend_image.py`
- drill: `drills/2026-12-27-t04-images-dry-run.md`
- spec v0.3.4: L19, and the task 8 push role

**Testing performed:**
- Tool suite: 111 passed, 9 skipped.
- `DryRunTest` on frontend and auth.
- actionlint, shellcheck and the pin check are clean.
- 22 mutation rows (M1–M9, the dry-run row, N1–N5, P1–P7), all killed, with clean controls.

**Specification references:** task 4; R22; F28; design §6; L19 (owner amendment, 2026-12-27); OQ-T04-1/-2/-3 (a);
frozen D01–D14; phase-8 R01–R12; phase-11 T01–T10.

**Pending [L]:** AC2 and AC3, at the first `main` run after task 8.
