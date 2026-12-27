# infra · T05 · Phase 7 — Self-Review

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| SR1 | The guard has never run against a real deployed template: there is none until task 11 | Medium | the fixture baseline is real synth output, and the driver runs the real CLI; task 11 commits the first copies |
| SR2 | `R39Tags` checks only `TagManager.is_taggable` resources. CloudFormation types without tags (for example IAM policies) carry none, and R39 cannot apply to them | Low | inherent; the test covers a taggable resource of each kind used so far |
| SR3 | The fixture baseline embeds CDK metadata of 2.279.0. A library upgrade could change the fixture's diff | Low | a metadata change is not a replacement; `test_the_committed_baseline_is_the_fixture_unchanged` would show it |
| SR4 | On a squash merge, an `Allow-Replace` in a feature commit is lost | Low | documented; main's guard then fails loudly |
| SR5 | `illegal_dependencies` sees dependencies, including those from cross-stack references, only once they exist. Shells have none today | Info | the fixture adds one and fails synth |
| SR6 | The `__main__` exit path has no automated test; it was proven once by hand (`cdk synth` exit 1 on a probe annotation) | Low | recorded here; `synth_checked` itself is tested (Q9) |
