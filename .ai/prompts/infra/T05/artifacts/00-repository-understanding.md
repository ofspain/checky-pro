# infra · T05 · Phase 0 — Repository Understanding

## What exists (from T02, measured 2026-12-27)

- **`infra/platform/cdk/app.py`:**
  - `build(env)` reads `generated/context.<env>.json`, which `tools/render.py` writes from the config.
    `validate_context` refuses a context missing any key in `REQUIRED`.
  - It synthesizes **one tags-only stub stack**, `themistra-<env>-stub` (`stacks/platform_stub.py`). The stub
    adds the `project` and `environment` tags from the context, and `owner-stack` set to its own id.
  - cdk-nag `AwsSolutionsChecks` runs as a CDK **validation plugin**: any finding fails synth.
- **`cdk/tests/test_app.py`:**
  - The stub test: per-environment region, the R39 tags, no resources.
  - The context-coverage test (every renderer path for `cdk` is in `REQUIRED`).
  - `NagCanFailTest`: a bad bucket must fail synth.
- **`tools/replacement_guard.py`:**
  - Parses `cdk diff` output.
  - `GUARDED` holds 14 stateful and network CloudFormation types.
  - A replacement passes only with `Allow-Replace: <logical id>` in `--message`.
  - It is tested on real `cdk diff --template` output (`tools/tests/fixtures/cdk-diff/`) and **not wired to CI**.
- **T02's record (`06-implementation-notes.md` item 2):** `cdk diff --template` against a committed template needs
  no AWS credentials, and "T05 commits the deployed templates".
- **`.github/workflows/infra.yml` job `cdk`:**
  - `pip install -r cdk/requirements.txt`.
  - The assertion tests.
  - `cdk synth -q` for `prod` and `rehearsal` with `aws-cdk@${CDK_CLI_VERSION}` (2.1152.0, from
    `ci-versions.env`).
- **Pins:** aws-cdk-lib 2.279.0, cdk-nag 3.1.0, constructs 10.8.1; `cdk.json` has two feature flags.

## Spec layout the app must take (design.md)

- **§ layout, line 319:** `cdk/ app.py, stacks/{network,security,data,cluster,ops}.py, constructs/, tests/`.
- **L6:** stateful resources live in their own stacks with `RETAIN` and termination protection. Those stacks are
  **security** (KMS) and **data** (S3, ECR). Destroying the network or cluster stack deletes no data.
- **Tasks 6–10 fill one stack each:** network, security, data, cluster, ops. Task 11 is the first live deploy (to
  the rehearsal environment).

## Touch points for T05

- `app.py`, `stacks/`, `tests/`.
- The `cdk` job in `infra.yml`.
- `replacement_guard.py`, to wire it in.
- `cdk/README.md`.
- No service code and no other infra layer.

## Risks seen

- **The stub test asserts "creates no resources yet".** It is replaced, not deleted silently.
- **Cross-stack references.** CDK turns them into exports. An export blocks changing or deleting the resource it
  names: the "deadly embrace" on the next deploy. T05 sets the convention, and T06–T10 follow it.
- **CloudFormation refuses to deploy a stack with no resources.** T05 deploys nothing, but an empty shell must
  never reach a deploy.
