# infra · T04 · Phase 4 — Frozen Brief

STATUS: FROZEN (2026-12-27)

**Owner decision (2026-12-27, D01): "Amend L19, pin by digest".** L19 now allows pinning the two `FROM` lines of
each service Dockerfile to their multi-arch index digests, the same versions and nothing else (spec v0.3.4).
Other questions frozen on the recommendations:
- **OQ-T04-1 → (a):** task **8** gets the OIDC provider and push role. Phases 0–2 said T7: that was my error,
  since the data stack is task 8 (`tasks.md:44`); it is corrected in 00–02 and in the spec. Kimi's 03 inherited
  it.
- **OQ-T04-2 → (a):** publishing is gated.
- **OQ-T04-3 → (a):** syft SBOM with `cosign attest`.

## Kimi's findings (03-design-challenge.md), each checked

| ID | Verdict | Amendment |
|---|---|---|
| D01 service bases by tag | **Accepted, owner amended L19** | the four service Dockerfiles: `FROM maven:3.9-eclipse-temurin-21@sha256:…` and `gcr.io/distroless/java21-debian12:nonroot@sha256:…`, resolved on the day, with a version comment. A test requires a digest on every `FROM` of all five Dockerfiles |
| D02 untagged images pruned | **Accepted** | each image is also tagged `sha-<40-hex commit>`; T22 still references the digest. T8's lifecycle rule must expire only untagged images or keep the last N tagged (handoff) |
| D03 push role unassigned | **Accepted, corrected** | spec task 8 amended (v0.3.4). Kimi's action list missed `ecr:GetAuthorizationToken`, without which the login fails; it is included |
| D04 identity for T22 | **Accepted, corrected** | a Fulcio certificate's identity is the workflow URI, not `repo:…`. T22 verifies with `--certificate-identity https://github.com/ofspain/checky-pro/.github/workflows/images.yml@refs/heads/main` and `--certificate-oidc-issuer https://token.actions.githubusercontent.com`. Stated in the workflow header; a test checks the workflow file's path and its `main`-only gate |
| D05 dry run cannot prove keyless | **Accepted** | AC2 and AC3 are [L]: recorded at the first `main` run after T8 in `drills/<date>-t04-images.md`. The local dry run proves the mechanics, with a key |
| D06 path filters | **Accepted, other content** | the filters come from what the Dockerfiles `COPY`. For a Java workload that is `pom.xml`, `services/*/pom.xml` (each Dockerfile copies all four), `services/<svc>/src/**` and its Dockerfile. `libs/java` and `contracts` are **not** image inputs (tests only, `-DskipTests`). For the frontend: `frontend/**`, `libs/ts/api-client/**`, the three root pnpm files and `infra/local/landing/{index.html,logo.png}`. All five also rebuild on `images.yml`. A test derives each Dockerfile's `COPY` sources and asserts its filter covers them |
| D07 PR must not publish | **Accepted** | the publish job runs only if `github.event_name == 'push' && github.ref == 'refs/heads/main'` and both variables are set. `id-token: write` is granted only to that job |
| D08 versions via `with:` | **Accepted** | cosign is installed by `cosign-installer` at an exact `cosign-release`, and syft runs from a digest-pinned image. Both pins live in `ci-versions.env`; a test checks `images.yml` uses exactly those values |
| D09 machine-readable digests | **Accepted** | an `image-digests.json` artifact (workload → registry, digest, tag), with the same table in the job summary |
| D10 frontend image tests | **Accepted** | the frontend build job runs `T03_IMAGE_TESTS=1 pytest …test_t03_frontend_image.py` on the arm64 runner |
| D11 untested images | **Accepted, documented** | images publish only from `main`, after merge. The service suites belong to `ci.yml` (FU-T03-1: only auth's is there today). Running them here would fail the 9 broker-dependent tests |
| D12 cache | **Accepted** | `cache-from/to: type=gha`, scoped per workload (GitHub's cache is per-branch, so a PR cannot seed `main`) |
| D13 comment | **Accepted** | `ci-versions.env` names both workflows |
| D14 repository names | **Accepted** | `themistra/{auth,crypto,payment,notification,frontend}`, in the workflow's matrix and in task 8's text |

## Frozen scope (changes from the Phase 2 brief)

- **Files to Modify, added:**
  - the four service Dockerfiles, `FROM` lines only (D01, L19 as amended);
  - `spec/infra/{design,tasks,package}.md` (done in v0.3.4).
- **Files to Create, added:** the local dry-run script `infra/platform/tools/images_dry_run.sh` and its drill record.

## Frozen acceptance criteria

- **AC1–AC6** of Phase 1. **AC2 and AC3 are [L]**, recorded at the first `main` run after T8.
- **AC7:** every `FROM` in the five Dockerfiles carries a digest (D01).
- **AC8:** pull requests build and test, and never push or sign (D07).
- **AC9:** the path filters cover every `COPY` source (D06).
- **AC10:** `image-digests.json` is uploaded (D09).
- **AC11:** the local dry run signs, attests and verifies by digest, and rejects an unsigned or other digest.
