# infra · T04 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T04 — Images |
| **Target** | `.ai/prompts/infra/T04/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-27 |

Adversarial review of the T04 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T4-D01 — Service Dockerfiles use mutable base-image tags, which conflicts with R22/agents.md (High)

- **Evidence**: `services/{auth,crypto,payment,notification}/Dockerfile` use `FROM maven:3.9-eclipse-temurin-21` and `FROM gcr.io/distroless/java21-debian12:nonroot` with no digest. `agents.md` says "Pin versions … every chart and image"; R22 says images are referenced by digest and built in CI from this repo. The brief lists the five Dockerfiles under **Files NOT to Modify**.
- **Issue**: If `images.yml` builds from these Dockerfiles as-is, the workload images depend on mutable base tags. A republished base image can change the resulting digest and SBOM without any repo change, breaking reproducibility and making the signed artifact hard to reason about.
- **Recommended brief amendment**: Either (a) move the five Dockerfiles to **Files to Modify** and pin their `FROM` lines to multi-arch index digests (preferred), or (b) require `images.yml` to generate a pinned Dockerfile in a temporary workspace by resolving each base tag to its current digest and substituting it before build. If (b), document that local builds still use mutable tags and are not the signed artifact.
- **Confidence**: High.

### T4-D02 — Pushing by digest only leaves untagged images in ECR, which a lifecycle rule may delete (High)

- **Evidence**: The brief's outputs say "arm64 images in ECR by digest" and AC1 says "pushed to ECR by digest". `tasks.md:45` mentions "ECR repositories with `RETAIN` and a lifecycle rule". The brief does not mention image tags.
- **Issue**: ECR lifecycle policies commonly prune untagged images. If the workflow pushes only by digest, the signed image may be removed after the lifecycle window, leaving T22 referencing a non-existent digest.
- **Recommended brief amendment**: Require each built image to be tagged (e.g., with the short commit SHA and/or `latest`) in addition to being addressable by digest. T22 will still reference the digest; the tag only keeps the image alive and human-traceable.
- **Confidence**: High.

### T4-D03 — The OIDC provider and image-push role are not in any task's scope except a proposed T07 amendment (High)

- **Evidence**: `spec/infra/tasks.md:44-46` lists ECR repositories in T07's data stack but does not mention a GitHub OIDC provider or an IAM role for the image workflow. The brief's OQ-T04-1 recommends T07 create them.
- **Issue**: Without a firm decision and task assignment, the image workflow cannot authenticate to AWS or ECR. The brief's dependency on T07 is correct, but the spec amendment must be explicit and tracked.
- **Recommended brief amendment**: Add to **Files to Modify** `spec/infra/tasks.md` with exact wording: T07's data stack creates the ECR repositories, the GitHub OIDC identity provider (if not present), and an IAM role `ImagesPushRole` trusted only by `repo:ofspain/checky-pro:ref:refs/heads/main` and scoped to `ecr:BatchCheckLayerAvailability`, `ecr:PutImage`, `ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`, `ecr:BatchGetImage` on the five repositories.
- **Confidence**: High.

### T4-D04 — Keyless signing identity is not specified for the T22 handoff (Medium)

- **Evidence**: AC2 says "signed with cosign keyless, with the identity being this repository's `images.yml` on `main`". The brief does not state the exact certificate claims T22 must enforce.
- **Issue**: T22 cannot write an admission policy without knowing the expected Fulcio certificate subjects (repository, workflow path, ref). A vague identity makes the handoff error-prone.
- **Recommended brief amendment**: Document the expected cosign certificate extensions: `issuer` = `https://token.actions.githubusercontent.com`, `subject` = `repo:ofspain/checky-pro:ref:refs/heads/main`, `repository` = `ofspain/checky-pro`, `workflow_ref` = `ofspain/checky-pro/.github/workflows/images.yml@refs/heads/main`, `ref` = `refs/heads/main`. Add a pytest that parses `images.yml` and asserts the workflow name and ref constraints match these claims.
- **Confidence**: Medium.

### T4-D05 — The dry-run cannot prove keyless signing; it only proves cosign mechanics (Medium)

- **Evidence**: The brief requires "A local dry run of the sign and verify chain (key-based), with a negative: a tampered or unsigned digest fails verification". The repository understanding notes keyless signing needs GitHub's OIDC token inside an Actions run.
- **Issue**: A key-based dry run validates `cosign sign`/`verify` and SBOM attachment, but it does not validate the exact identity, issuer, or the OIDC path the production policy will rely on.
- **Recommended brief amendment**: Keep the local dry run, but mark AC2 as [L] (live) until the first real `images.yml` run on `main` after T07, where the signature and certificate claims are recorded in `infra/platform/drills/2026-12-27-t04-images.md`.
- **Confidence**: High.

### T4-D06 — Per-workload path filters are not defined (Medium)

- **Evidence**: The brief says "Each workload builds only when its paths change, or on manual dispatch" but does not list the paths. The existing `ci.yml` path filter includes `libs/java/**`, `libs/ts/**`, `contracts/**`, root `package.json`, etc.
- **Issue**: A change in `libs/java` or `contracts` must rebuild all service images; a change in root `pom.xml` must rebuild all four Java images. If the filters are too narrow, dependency updates won't be reflected in the published images.
- **Recommended brief amendment**: Add a path-filter table to the brief:
  - `auth`: `services/auth/**`, `libs/java/**`, `contracts/**`, `pom.xml`, `.github/workflows/images.yml`
  - same for `crypto`, `payment`, `notification`
  - `frontend`: `frontend/**`, `libs/ts/**`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.github/workflows/images.yml`
  - shared: `infra/platform/tools/ci-versions.env`, `infra/platform/config/**` when they affect the workflow.
- **Confidence**: Medium.

### T4-D07 — Push/sign steps should be gated on `refs/heads/main`, not only on repository variables (Medium)

- **Evidence**: OQ-T04-2 recommends gating publish steps on repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY`.
- **Issue**: If those variables are set repository-wide, a pull-request build could push and sign an image from an unmerged branch, polluting ECR and creating a signed artifact that did not come from `main`.
- **Recommended brief amendment**: Gate push/sign/attest on `github.ref == 'refs/heads/main'` (and the variables being set). On pull requests, build and run tests but never push or sign. Document that `id-token: write` is only granted in the publish job, which is skipped on PRs.
- **Confidence**: High.

### T4-D08 — `check_workflow_pins.py` does not check tool versions passed via `with:` (Medium)

- **Evidence**: `cosign-installer` takes `cosign-release: v2.x.y`; syft may be invoked by version in `ci-versions.env`. `check_workflow_pins.py` only checks `uses:` SHA and `image:` digest, not arbitrary version strings.
- **Issue**: A mutable `cosign-release` tag or an unpinned syft binary version would pass the pin gate while violating agents.md.
- **Recommended brief amendment**: Pin cosign to an exact version string (e.g., `v2.4.0`) and syft to an exact version/digest in `ci-versions.env`. Add a test that every version referenced in `images.yml` matches the value in `ci-versions.env` and that syft is invoked from a digest-pinned image or a binary with a verified checksum.
- **Confidence**: Medium.

### T4-D09 — Digest outputs are only in the job summary (Medium)

- **Evidence**: The brief's outputs say "The digests in the job summary." T22 needs the digests to commit them.
- **Issue**: A job summary is human-readable but not machine-consumable. T22's automation would have to scrape the summary or parse logs.
- **Recommended brief amendment**: Emit a JSON artifact (e.g., `image-digests.json`) mapping workload names to pushed digests, and attach it to the workflow run. The job summary can still display the same table.
- **Confidence**: Medium.

### T4-D10 — The frontend image test flag is not wired in the brief (Low)

- **Evidence**: AC6 says "the frontend's runtime image tests run in the workflow." `test_t03_frontend_image.py` needs `T03_IMAGE_TESTS=1` and an arm64 host.
- **Issue**: The brief does not explicitly state that the frontend build job must set `T03_IMAGE_TESTS=1` and run the runtime tests after building the image.
- **Recommended brief amendment**: Add a workflow step: after `docker buildx build --load` for the frontend, run `T03_IMAGE_TESTS=1 python3 -m pytest infra/platform/tools/tests/test_t03_frontend_image.py` (or run the runtime test class against the locally loaded tag).
- **Confidence**: Medium.

### T4-D11 — The service image build does not run the service test suites (Low)

- **Evidence**: The service Dockerfiles run `mvn -q -pl services/<name> package -DskipTests`. AC5 (T03) says existing suites are green, but that is `ci.yml`'s responsibility.
- **Issue**: If `images.yml` builds on `main` after `ci.yml` passed, this is fine. But if a workflow bypasses `ci.yml` or if `ci.yml` is not required, an untested image could be signed.
- **Recommended brief amendment**: State that `images.yml` depends on `ci.yml` success for the changed workloads, or require the build job to run the relevant Maven tests before building the image. At minimum, document the dependency.
- **Confidence**: Low.

### T4-D12 — No plan for image build cache (Low)

- **Evidence**: The brief does not mention `cache-from`/`cache-to` or layer caching for the five images.
- **Issue**: Building four Maven services from scratch on every relevant push will be slow and may hit runner time limits or Maven central rate limits.
- **Recommended brief amendment**: Add `cache-from: type=gha` and `cache-to: type=gha,mode=max` to the build-push step for each image, or document why caching is intentionally disabled (e.g., for reproducibility) and the expected build time.
- **Confidence**: Low.

### T4-D13 — `ci-versions.env` comment claims it is only for `infra.yml` (Low)

- **Evidence**: `infra/platform/tools/ci-versions.env:1` says "CI tool pins for `.github/workflows/infra.yml`".
- **Issue**: T04 will add cosign and syft pins used by `images.yml`. The comment will become misleading.
- **Recommended brief amendment**: Update the first line to "CI tool pins for `.github/workflows/infra.yml` and `.github/workflows/images.yml`".
- **Confidence**: Low.

### T4-D14 — ECR repository naming convention is not decided (Low)

- **Evidence**: The brief refers to `ECR_REGISTRY` but does not say how the five repositories are named.
- **Issue**: Without a convention, T07 may create names that the workflow does not expect, or T22 may reference different names.
- **Recommended brief amendment**: Define repository names in the brief, e.g., `auth-service`, `crypto-service`, `payment-service`, `notification-service`, `frontend`. Reference them in the workflow matrix and in the T07 handoff.
- **Confidence**: Low.

---

## Open Questions

- The base-image pinning decision (D01) is the largest blocker; it either changes the Dockerfiles now or adds complexity to `images.yml`.
- D03 and D07 must be resolved before T07 starts, because they determine the IAM trust boundary and the workflow's ref gating.
- D04 and D05 affect the T22 handoff and the live proof record.

## Sources

- `.ai/prompts/infra/T04/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T04/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T04/artifacts/02-task-implementation-brief.md`
- `spec/infra/tasks.md` §4, §7-9
- `spec/infra/agents.md`
- `services/{auth,crypto,payment,notification}/Dockerfile`
- `frontend/Dockerfile`
- `.github/workflows/infra.yml`
- `.github/workflows/ci.yml`
- `infra/platform/tools/check_workflow_pins.py`
- `infra/platform/tools/ci-versions.env`
- `infra/platform/config/prod.yaml`
