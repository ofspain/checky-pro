# infra · T05 · Phase 13 — PR Preparation

**Commit title:** `infra(T05): CDK app — five stacks, synth-time guards, replacement guard in CI`

**Commit message:**
```
Build the network, security, data, cluster and ops stacks per environment from the rendered config, in a
declared order that synth enforces (before and after synthesis). Synth fails on a missing or wrong R39 tag, on a
stateful resource without RETAIN or outside security/data, on any cdk-nag finding and on CloudFormation template
validation. Adopt aws-cdk-lib's recommended feature flags before anything is deployed, checked against the
library's own tables. Run the replacement guard in CI against committed deployed templates, reading
Allow-Replace from every commit in the change; a fixture proves it can fail.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/app.py`, `cdk/flags.py`, `cdk.json`, `stacks/*`, `write_exports.py`, `exports.*.json`, `deployed/README.md`
- `cdk/tests/*`
- `tools/cdk_guard.sh`, `tools/change_messages.sh`, `tools/replacement_guard.py`
- the `infra.yml` `cdk` job
- READMEs
- spec v0.3.5

**Testing performed:**
- cdk tests: 50 passed. Tool tests: 113 passed, 9 skipped.
- CLI synth of both environments.
- actionlint, shellcheck, render, literals and pins are clean.
- 38 mutation rows (Q1–Q19, R1–R11, F1–F5, G1–G3), all killed, each by its own case, with clean controls.

**Specification references:** task 5; R39; R11; L4; L6; package.md §8; frozen D01–D12; phase-8 IR01–IR12;
phase-11 T01–T11.

**Follow-ups:** FU-T05-1 (removals unguarded; owner); the expected-baseline list (task 11).
