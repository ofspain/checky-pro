# infra · T05 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T05 — CDK app and guards |
| **Target** | `.ai/prompts/infra/T05/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-27 |

Adversarial review of the T05 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T5-D01 — The stack dependency order is not specified (Medium)

- **Evidence**: AC1 says each stack has "the dependency order the later tasks need", but the brief and the open questions do not state what that order is. `app.py` will create five stacks with no explicit dependencies.
- **Issue**: Without declared dependencies, later tasks may add cross-stack references in an order that causes circular exports or unnecessary replacements. For example, the cluster stack will need the network stack's VPC and the security stack's KMS key; the ops stack will need outputs from data and cluster.
- **Recommended brief amendment**: Add the dependency order to the brief and enforce it in `app.py` with `network` → `security` + `data` → `cluster` → `ops` (or whichever order the design demands). Add a test that the synthesized templates contain no cross-stack references that violate this order, and a harness helper that lists every export.
- **Confidence**: Medium.

### T5-D02 — The replacement-guard driver and baseline handling are underspecified (Medium)

- **Evidence**: AC5 says the guard "diffs each stack against its committed deployed template" and reads `Allow-Replace:` lines. The brief lists `tools/cdk_guard.sh` as a file to create but does not say how it handles missing baselines, how it collects commit messages, or how it loops over five stacks.
- **Issue**: If the driver is written inconsistently, the guard may fail on empty stacks (which have no baseline) or miss an `Allow-Replace:` line in a multi-commit PR.
- **Recommended brief amendment**: Specify `cdk_guard.sh` behaviour:
  - For each stack, look for `cdk/deployed/<stack>.template.json`.
  - If missing, print `<stack> has no deployed baseline; skipping` and continue with exit 0.
  - If present, run `cdk diff --template <baseline> <stack>` and pipe to `replacement_guard.py --message "$msgs"`.
  - Collect messages with `git log --format=%B <base>..<head>` on PR/push; for a newly created branch, fall back to the head commit message.
- **Confidence**: High.

### T5-D03 — Commit-message collection does not survive squash-merge (Medium)

- **Evidence**: OQ-T05-4 recommends scanning every commit message in `base..head` on a pull request and `before..after` on a push.
- **Issue**: If a PR is squash-merged, GitHub creates a single commit whose message is usually the PR title, not the individual commit messages. An `Allow-Replace: X` line in a feature commit would be lost, causing the post-merge `main` run to fail.
- **Recommended brief amendment**: Document that any `Allow-Replace:` line must also appear in the merge/squash commit message. Alternatively, also read the PR body for `Allow-Replace:` lines on pull requests and copy them into the merge commit via a workflow step.
- **Confidence**: Medium.

### T5-D04 — The R11 retention aspect needs a clear exception path (Medium)

- **Evidence**: OQ-T05-5 recommends an aspect that fails synth if a stateful type lacks `DeletionPolicy`/`UpdateReplacePolicy` `Retain` or sits outside the security/data stack.
- **Issue**: Some stateful resources may legitimately live in another stack. For example, the GitHub OIDC provider (a stateful IAM resource) is created in task 8, but the brief does not yet decide whether it belongs in the security stack or the data stack. A blanket "only security/data" rule could block task 8 or task 9.
- **Recommended brief amendment**: Define the exact stateful types and the stacks where they are allowed. Provide an escape hatch: a resource can carry a `Reason: ...` annotation to opt out, with the reason logged and reviewed. Add a test fixture that exercises the opt-out so it cannot be silently broken.
- **Confidence**: Medium.

### T5-D05 — Cross-stack references via constructs can create undeclared exports (Medium)

- **Evidence**: OQ-T05-6 recommends passing constructs between stacks and letting CDK create exports. The repository understanding warns this creates a "deadly embrace" when an export is removed.
- **Issue**: The brief does not say how T05 (or later tasks) will detect, document or safely refactor exports. A removed export can block the next deploy.
- **Recommended brief amendment**: Require the harness to emit an `exports/<env>.json` file listing every cross-stack export after synth. Add a README rule: any new export must be documented, and removing one requires a two-step deploy (add the new reference, deploy, then remove the old export).
- **Confidence**: Medium.

### T5-D06 — The R39 tag-check aspect must run after tags are applied (Low)

- **Evidence**: OQ-T05-2 says an aspect checks every taggable `CfnResource` for the three tags. The base stack will apply tags via `Tags.of(self).add(...)`.
- **Issue**: Aspects run in the order they are added. If the R39 aspect is added before the stack-level tags are applied, it may see resources without tags and fail synth incorrectly.
- **Recommended brief amendment**: State explicitly that the R39 aspect is added in `app.py` **after** the stacks are instantiated and their tags are set, or that the aspect re-reads tags during the prepare phase.
- **Confidence**: Low.

### T5-D07 — There is no test for the "no deployed baseline" path (Low)

- **Evidence**: AC5 requires a must-fail fixture for a replacement, but no test is listed for the case where a stack has never been deployed and therefore has no baseline.
- **Issue**: A guard driver that treats a missing baseline as an error would make T05 CI fail for all five empty stacks.
- **Recommended brief amendment**: Add a required test: run the guard driver against a stack with no baseline and assert exit code 0 with a "not deployed" notice.
- **Confidence**: Medium.

### T5-D08 — The `cdk/deployed/` directory and who writes it are not created in T05 (Low)

- **Evidence**: The brief says deployed templates are committed from task 11 onward. AC5 says the guard diffs against `cdk/deployed/<stack>.template.json`.
- **Issue**: T05 must still create the directory and a README explaining that only task 11+ writes templates there, so the guard has a stable path to check.
- **Recommended brief amendment**: Add `cdk/deployed/README.md` (already listed) and require it to state: "Templates in this directory are written only by the deploy procedure in task 11+; T05 leaves it empty." Add the directory to git so the guard's path exists.
- **Confidence**: Low.

### T5-D09 — The `REQUIRED` context map will drift as tasks 6–10 add paths (Low)

- **Evidence**: `app.py` has a `REQUIRED` dict; `tests/test_app.py` checks that every path `render.TARGETS["cdk"]` emits is covered by `REQUIRED`. The brief says the harness uses the rendered context.
- **Issue**: Each later task that adds a new config path consumed by CDK must remember to update `REQUIRED`, or the context-coverage test will fail.
- **Recommended brief amendment**: Document in `cdk/README.md` that adding a context consumer requires adding the path to `REQUIRED`, and that the `ContextCoverageTest` enforces it.
- **Confidence**: Low.

### T5-D10 — The replacement guard's `GUARDED` list may need expansion for tasks 6–10 (Low)

- **Evidence**: `tools/replacement_guard.py` lists 14 CloudFormation types. Tasks 6–10 will add resources such as IAM roles, launch templates, Auto Scaling groups, CloudWatch alarms, SNS topics and SES identities.
- **Issue**: If a task adds a stateful or network type not in `GUARDED`, the replacement guard will not catch it. The brief says do not modify `replacement_guard.py` unless a measurement demands it, which pushes the decision to each later task.
- **Recommended brief amendment**: Add a handoff rule: each task that introduces a new stateful or network type must either add it to `GUARDED` (with a test fixture) or document why it is not guarded. T05 should provide the test harness for such additions.
- **Confidence**: Low.

### T5-D11 — `cdk diff --template` behaviour for a never-deployed stack must be measured (Low)

- **Evidence**: The brief's constraints say "Measure `cdk diff --template` behaviour at 2.1152.0 for a stack that has never been deployed."
- **Issue**: If `cdk diff` against a missing template prints "requires replacement" for a brand-new logical id, the guard could block legitimate first deployments.
- **Recommended brief amendment**: Make the measurement part of the implementation notes and, if necessary, adjust the guard or the driver to ignore replacement warnings for logical ids that exist only in the new template.
- **Confidence**: Low.

### T5-D12 — The base stack class needs a clean way to enable termination protection only for security/data (Low)

- **Evidence**: AC4 says only the security and data stacks have termination protection.
- **Issue**: If the base stack class hard-codes termination protection, all five stacks will have it; if it never sets it, the security and data stacks will not.
- **Recommended brief amendment**: Pass `termination_protection=True` from `app.py` only for the security and data stacks, or add a class-level flag in each stack subclass.
- **Confidence**: Low.

### T5-D13 — The CI `cdk` job step order is not specified (Low)

- **Evidence**: The brief says "wire the replacement guard into CI, with its baseline and the commit-message source."
- **Issue**: The guard must run after templates are synthesized but does not need `cdk-nag` to pass first. The order of synth, tests, guard and the must-fail fixture matters.
- **Recommended brief amendment**: Specify the `infra.yml` `cdk` job order: (1) assertion tests, (2) `cdk synth -q` for both environments, (3) `cdk_guard.sh` for both environments, (4) must-fail replacement fixture.
- **Confidence**: Low.

### T5-D14 — The `Allow-Replace:` convention is not documented outside the guard script (Low)

- **Evidence**: `replacement_guard.py` mentions the syntax, but the brief does not repeat it in constraints or README.
- **Issue**: Developers will not know how to allow a necessary replacement.
- **Recommended brief amendment**: Add the convention to `cdk/README.md` and to the commit-message guidelines: a line reading `Allow-Replace: <LogicalId>` (one per line) in the commit/merge message bypasses the guard for that logical id.
- **Confidence**: Low.

---

## Open Questions

- The stack dependency order (D01) is the most important unresolved structural decision; it affects how later tasks pass values.
- D02, D03 and D07 determine whether the replacement guard is usable from the first PR.
- D04 and D05 affect the safety of the security/data stack boundary and cross-stack references, both of which are hard to change after task 11 deploys.

## Sources

- `.ai/prompts/infra/T05/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T05/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T05/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/app.py`
- `infra/platform/cdk/tests/test_app.py`
- `infra/platform/cdk/stacks/platform_stub.py`
- `infra/platform/cdk/README.md`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/tools/render.py`
- `spec/infra/package.md` §8
- `spec/infra/agents.md`
