# infra · T04 · Phase 0 — Repository Understanding

Read from the tree on 2026-12-27, after T03 (2a4c756c).

## 1. What T04 builds on

- **Five workloads, five Dockerfiles, all built from the repo root:**
  - `services/{auth,crypto,payment,notification}/Dockerfile`: maven 3.9 / temurin 21 build stage, distroless
    `java21-debian12:nonroot` runtime.
  - `frontend/Dockerfile` (T03): node 26.15.1 → nginx-unprivileged 1.30.6, by digest. The landing page is the
    same image, so the five workloads are five images.
- **Service image pins:** the service Dockerfiles pin their base images by **tag only** (`maven:3.9-eclipse-temurin-21`,
  `gcr.io/distroless/java21-debian12:nonroot`), with no digest. T03's Files NOT to Modify list kept them so. L19
  limits service changes.
- **Workflows:**
  - `ci.yml`: auth's suite and the frontend; `ubuntu-latest`, actions by tag.
  - `infra.yml` (T02): static checks; `ubuntu-24.04`, actions by SHA, and `check_workflow_pins.py` enforces SHAs
    in `infra.yml`.
  - There is no `images.yml`.
- **The repository is public** (`https://github.com/ofspain/checky-pro` answers 200), so GitHub's arm64 hosted
  runner `ubuntu-24.04-arm` is available free and images build natively, with no QEMU.
- **Migrations:** S2 ran Flyway from a pinned Flyway image, with the SQL from a ConfigMap
  (`spikes/s2-data/payment.yaml:12-20`). No migration image is needed; the Job's shape is T20/T22's.
- **T03's handoff:** `test_t03_frontend_image.py`'s runtime part runs with `T03_IMAGE_TESTS=1` on an
  arm64-capable host, and "T04's images.yml" is named as where it runs.
- **Config:** `config/<env>.yaml` holds `aws.region` (eu-west-1). It holds no account ID and no ECR names;
  `render.py --get ENV PATH` reads a value for a workflow.

## 2. Existing vs new

| Exists | New |
|---|---|
| five Dockerfiles; `ci.yml`, `infra.yml`; `check_workflow_pins.py`; `ci-versions.env` | `.github/workflows/images.yml`; pins for cosign, syft and the AWS and Docker actions; tests for the workflow's properties |

## 3. Patterns to follow

- Actions pinned by full SHA, resolved with `git ls-remote`, because the GitHub API is rate-limited.
- Tool images pinned by digest in `ci-versions.env`.
- `run:` steps as block scalars.
- actionlint and shellcheck clean.
- Must-fail fixtures prove each check can fail.

## 4. Testing conventions

- pytest under `infra/platform/tools/tests`.
- actionlint by digest.
- Mutation rows in scratch copies, with clean controls.

## 5. Known gaps / unknowns

- **No ECR repositories yet.** T08's data stack creates them ("ECR repositories with `RETAIN` and a lifecycle rule",
  tasks.md:44-45).
- **No task creates the GitHub OIDC provider and the push role** CI needs to reach ECR. I searched requirements,
  design and tasks for "GitHub" and "OIDC" and found only the cluster's own service-account issuer (L8). That is
  a spec gap.
- **No AWS account** is reachable here (the demo was destroyed, and no credentials are in use), so a real push
  and keyless signature cannot be run in T04.
- **Keyless signing** needs GitHub's OIDC token, which exists only inside a GitHub Actions run. I do not know of
  any way to produce a Fulcio certificate locally.
- **How the cluster verifies signatures (R22's admission half) is T22's**, and the tool is not chosen. The
  signing identity T04 produces is what T22 must check.
