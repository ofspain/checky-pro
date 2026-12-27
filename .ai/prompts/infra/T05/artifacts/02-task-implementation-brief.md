# infra · T05 · Phase 2 — Task Implementation Brief

**Task:** T5, CDK app and guards.

**Purpose:** turn T02's one stub into the app tasks 6–10 build into: five stacks, R39 enforced on every resource,
cdk-nag over all of it, the replacement guard wired into CI, and a test harness.

**Scope:**
- `app.py` with the stack registry.
- Five stack classes, no resources. Each later task fills its own.
- The R39 tagging aspect, with its check.
- Termination protection for security and data.
- Wiring the replacement guard into CI, with its baseline and the commit-message source.
- The harness.
- README.

**Out of scope:**
- Every AWS resource; those belong to tasks 6–10.
- Deploying anything (task 11).
- Writing deployed-template copies. There is no deploy yet, so there are none to write.

**Locked decisions:**
- **L4:** CDK owns every AWS resource.
- **L6:** stateful resources go in their own stacks, with `RETAIN` and termination protection.
- **agents.md:** the `cdk diff` rules.

**Dependencies:**
- T02 (app, guard, CI job).
- T01 (the config and the renderer).

**Inputs:** `generated/context.<env>.json`.

**Outputs:**
- Synthesized templates for 5 stacks × 2 environments.
- CI's guard result.

**Files to create:**
- `stacks/{network,security,data,cluster,ops}.py`
- `stacks/base.py` (the shared stack base and the tagging aspect)
- `cdk/deployed/README.md` (what goes there, and who writes it)
- `tests/harness.py`
- `tests/test_t05_app.py`
- `tools/cdk_guard.sh` (the CI driver)

**Files to modify:**
- `app.py`
- `stacks/platform_stub.py` (removed)
- `tests/test_app.py` (the stub tests are replaced)
- `infra.yml` (the guard step)
- `cdk/README.md`
- `tools/README.md`

**Files not to modify:**
- Anything outside `infra/platform/cdk`, `infra/platform/tools` and `infra.yml`.
- `replacement_guard.py`'s parsing, which T02 tested on real output, unless a measurement demands it.

**Required tests:**
- One per acceptance criterion.
- Must-fail fixtures: a missing tag; a nag finding; a replacing diff run through the CI driver.
- Mutation rows for each guard.

**Constraints:**
- No AWS credentials in CI for T05.
- Every version is pinned.
- Measure `cdk diff --template` behaviour at 2.1152.0 for a stack that has never been deployed.

## Open questions (a = recommended)

- **OQ-T05-1, the stack shells.**
  - **(a)** Create all five now, with names, dependency order, tags and termination protection, so those can be
    tested once. Empty stacks synthesize but cannot be deployed; task 11 deploys them only once they hold
    resources.
  - **(b)** Each task creates its own stack.
- **OQ-T05-2, R39.**
  - **(a)** Stack-level `Tags.of` propagates the tags. An aspect then checks every taggable `CfnResource`:
    CloudFormation types with a `Tags` property, where CDK's `TagManager.is_taggable` is true. Any missing or
    wrong value is an **error annotation**, which fails synth. Untaggable types cannot carry tags; the test lists
    them.
  - **(b)** Tags only, with a test after synth.
- **OQ-T05-3, the guard's baseline.**
  - **(a)** `cdk/deployed/<stack>.template.json`, committed by the deploy procedure (task 11 onward). A stack
    without a copy has never been deployed, so nothing can be replaced; CI reports it as "not deployed" and moves
    on.
  - **(b)** Diff against `main`'s synth. That compares against what is merged, not what is deployed, and would
    flag replacements of resources that do not exist yet.
- **OQ-T05-4, which messages count.**
  - **(a)** On a pull request, every commit message in `base..head`. On a push, `before..after`. A newly created
    branch falls back to the head commit only.
  - **(b)** The head commit only. A replacement allowed in an earlier commit of the same PR would then be lost.
- **OQ-T05-5, an R11 guard in the harness.**
  - **(a)** An aspect fails synth if a stateful type (S3 bucket, KMS key, ECR repository, EBS volume) lacks
    `DeletionPolicy` and `UpdateReplacePolicy` `Retain`, or if it sits outside the security or data stack. It
    costs a few lines, and it is the 2026-11-26 lesson; tasks 7 and 8 inherit it.
  - **(b)** Leave it to tasks 7 and 8.
- **OQ-T05-6, cross-stack values.**
  - **(a)** Pass constructs between stacks in Python, and let CDK create the exports. Any change that would
    remove an export a deployed stack imports gets a two-step deploy, as the README says. The harness lists every
    export, so a removed one shows in review.
  - **(b)** Use only SSM parameters between stacks.
