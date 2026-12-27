# infra · T05 · Phase 4 — Frozen Task Brief

Frozen on the recommendations (owner practice; nothing conflicts with a LOCKED decision). Kimi's phase-3 findings
were checked against the source and folded in. Spec v0.3.5: task 10's trail bucket is created in the data stack
(L6).

## Decisions

- **D01 (OQ-T05-1 a, T5-D01): five stacks, a declared order.**
  - The stacks are `themistra-<env>-{network,security,data,cluster,ops}`, created in `app.py` from one registry
    that records, per stack, its class and the stacks it may depend on:

    | Stack | May depend on |
    |---|---|
    | network | — |
    | security | — |
    | data | security |
    | cluster | network, security, data |
    | ops | network, security, data, cluster |

  - A test fails if a synthesized stack depends on one not in its row; a dependency comes from a cross-stack
    reference or from `add_dependency`. The table is acyclic by construction.
  - Shells hold no resources. Task 11 deploys a stack only once it holds resources.
- **D02 (OQ-T05-2 a, T5-D06): R39.**
  - The base `PlatformStack` adds the three tags with `Tags.of`, which CDK runs at `MUTATING` priority (200).
  - A read-only aspect at `AspectPriority.READONLY` (1000, measured in aws-cdk-lib 2.279.0) runs after the tags.
    It annotates an error on any taggable `CfnResource` missing a tag or carrying a wrong value, including an
    `owner-stack` that is not its stack's name. The error fails synth.
  - A fixture that removes a tag from a resource must fail synth.
- **D03 (T5-D12): termination protection.**
  - Each stack class declares `TERMINATION_PROTECTION`: true for security and data, false otherwise.
  - A test pins the set.
- **D04 (OQ-T05-5 a, T5-D04): the R11 and L6 aspect.**
  - Covers `AWS::S3::Bucket`, `AWS::KMS::Key`, `AWS::ECR::Repository` and `AWS::EC2::Volume`.
  - Each such resource must have `DeletionPolicy` and `UpdateReplacePolicy` set to `Retain`, and must sit in the
    security or data stack. Otherwise synth fails.
  - **No opt-out.** An escape hatch would be the weakest point of the guard, and the only known exception (T10's
    trail bucket) is placed in the data stack instead (spec v0.3.5).
  - A new stateful type is added to the set by its task. D09 forces that decision.
  - Fixtures: a bucket without `RETAIN`, and a bucket in the cluster stack. Both fail.
- **D05 (OQ-T05-3 a, T5-D02, D07, D08, D11): the replacement guard in CI.**
  - **Driver:** `tools/cdk_guard.sh CLOUD_ASSEMBLY ENV MESSAGES_FILE`.
  - **Per stack:**
    - If `cdk/deployed/<stack>.template.json` is missing, print `<stack>: not deployed, nothing to replace` and
      continue.
    - Otherwise run `cdk diff --app CLOUD_ASSEMBLY --template <copy> <stack>` into `replacement_guard.py`.
  - **Exit:** non-zero if any stack is blocked.
  - **Measure at CLI 2.1152.0:** how a resource new in the template shows (it must not read as a replacement),
    and that no credentials are needed.
  - **`cdk/deployed/README.md`:** only the deploy procedure (task 11 onward) writes copies. T05 leaves the
    directory empty of templates.
  - **Tests:** the no-baseline path exits 0 with the notice. A baseline whose security-group description differs
    fails, and passes with `Allow-Replace`.
- **D06 (OQ-T05-4 a, T5-D03, D14): messages.**
  - On a pull request, `git log --format=%B base..head`. On a push, `before..after`. With a zero `before` (a new
    branch), the head commit only.
  - README: on a squash merge only the squash message survives, so an `Allow-Replace:` line must also be in that
    message. Without it, `main`'s run fails: a loud failure, not a silent pass.
  - The syntax, one id per line, is documented in `cdk/README.md`.
- **D07 (OQ-T05-6 a, T5-D05): exports.**
  - `cdk/exports.<env>.json` is committed: every `Outputs.*.Export.Name` per stack, from synth.
  - A test requires it to equal the synth, with a regeneration command in the failure message. An added or
    removed export therefore shows in review.
  - README: removing an export that a deployed stack imports takes two deploys (stop importing, deploy, then
    remove).
- **D08 (OQ-T05-6, AC6): harness.**
  - `tests/harness.py` synthesizes each environment once per test process (cached), with nag and aspects on.
  - It gives `stacks(env)`, `template(env, name)`, `resources(env, type=None)`, `exports(env)` and a `synth_fails`
    helper for fixtures.
- **D09 (T5-D10): every resource type is classified.**
  - A test requires every CloudFormation type in the synthesized templates to be in `replacement_guard.GUARDED`,
    or in a new `replacement_guard.UNGUARDED` map of type → reason.
  - Both are empty of synthesized types today. Each later task must decide, in the same commit, which bucket a
    new type goes in.
- **D10 (T5-D09): `REQUIRED`.** README: a new context consumer adds its path to `REQUIRED`;
  `ContextCoverageTest` enforces it.
- **D11 (T5-D13): `cdk` job order.**
  1. Assertion tests.
  2. Synth of both environments.
  3. The guard for both environments.
  4. The guard's must-fail fixture, through `expect_fail.sh`.
- **D12:** the stub stack and its tests are removed, and replaced by the shell tests above.

## Acceptance criteria

The ones from 01 stand, with these amendments:
- **AC1** includes D01's dependency test.
- **AC5** includes D05's no-baseline and fixture tests.
- **New:**
  - **AC8:** D04, the R11/L6 aspect.
  - **AC9:** D07, committed exports.
  - **AC10:** D09, every type classified.
