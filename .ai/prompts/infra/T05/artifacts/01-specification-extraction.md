# infra · T05 · Phase 1 — Specification Extraction

## Scoped requirements

- **R39:** every AWS resource SHALL carry the tags `project`, `environment` and `owner-stack`. [S]
- **package.md §8, CDK rows:**
  - `pytest` assertion tests on the synthesized templates, one per R-number. Fails when a security property is
    removed.
  - cdk-nag (AwsSolutions), suppressions only with a written reason.
  - Replacement guard: `cdk diff` parsed **in CI**. Any `replace` on a stateful or network resource fails the job
    unless the commit message carries `Allow-Replace: <logical id>`.
- **agents.md:**
  - Never deploy without reading `cdk diff`; "CI's replacement guard enforces it".
  - Never put a stateful resource in a stack that gets destroyed.
  - `RETAIN` in their own stacks.
  - Measure before writing.
  - Pin versions.
  - A second `cdk deploy` reports no changes.

## LOCKED decisions that bind T05

- **L4:** CDK owns every AWS resource.
- **L6:** stateful resources in the security and data stacks, with `RETAIN` and termination protection.
- **R11** (owned by tasks 7 and 8; T05 provides the harness): every stateful resource has deletion protection or
  `RETAIN`.

## Acceptance criteria (derived)

- **AC1:**
  - `app.py` builds the five stacks for each environment from the rendered context: network, security, data,
    cluster, ops.
  - Each stack is named `themistra-<env>-<stack>`.
  - Each has the region from the context, and the dependency order the later tasks need.
- **AC2:** an aspect enforces R39. Every taggable resource in every stack carries all three tags with the right
  values (`owner-stack` = its stack's name), or synth fails. This is proven with a fixture that drops a tag.
- **AC3:** cdk-nag still fails synth on any unacknowledged finding, across all five stacks. The existing must-fail
  fixture stays.
- **AC4:** the security and data stacks have termination protection (L6).
- **AC5:**
  - The replacement guard runs in CI on every PR and every push to main that touches `infra/platform/cdk`.
  - It diffs each stack against its committed deployed template, and reads the `Allow-Replace:` lines of the
    commits in the change.
  - A must-fail fixture proves the CI step fails on a replacement.
- **AC6:** an assertion-test harness. It synthesizes each environment once, and gives tests the templates per
  stack and helpers over resources, so tasks 6–10 add assertion tests without re-synthesizing.
- **AC7:** `generated/` context and render stay the only input; no value is typed in CDK code (`check_literals`
  stays at 0).
