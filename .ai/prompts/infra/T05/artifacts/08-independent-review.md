# infra · T05 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T05 — CDK app and guards |
| **Reviewed** | `infra/platform/cdk/app.py`, `infra/platform/cdk/stacks/base.py`, `infra/platform/cdk/stacks/guards.py`, `infra/platform/cdk/stacks/{network,security,data,cluster,ops}.py`, `infra/platform/cdk/tests/harness.py`, `infra/platform/cdk/tests/test_t05_app.py`, `infra/platform/cdk/tests/test_t05_guard.py`, `infra/platform/cdk/tests/fixtures/guard/*`, `infra/platform/cdk/write_exports.py`, `infra/platform/cdk/cdk.json`, `infra/platform/tools/cdk_guard.sh`, `infra/platform/tools/change_messages.sh`, `infra/platform/tools/replacement_guard.py`, `.github/workflows/infra.yml`, `.ai/prompts/infra/T05/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/T05/artifacts/07-self-review.md` |
| **Date** | 2026-12-27 |

Fresh, adversarial review of the completed T05 implementation. No code changes proposed. Tests and a manual `cdk synth` were run before writing this review. `shellcheck` is not installed locally.

---

## Findings

### T5-IR01 — `cdk_guard.sh` invokes `cdk diff` without `--no-color`; colored output breaks the guard (Medium)

- **Issue**: The driver validates the diff with `grep -qx "Stack $stack"` and pipes the text to a regex-based parser. When color is forced (e.g., a local TTY or `CDK="npx -y aws-cdk@... diff --color"`), ANSI escape codes are present on every line. The `grep` then fails to find the stack header, the script exits 2, and the regex cannot match resource lines.
- **Evidence**: `infra/platform/tools/cdk_guard.sh:36` and `infra/platform/tools/cdk_guard.sh:38`. A manual run with `--color` produced:
  ```
  Stack [1mthemistra-fixture-network[22m
  [0m[33m[~][39m [36mAWS::EC2::SecurityGroup[39m ... [31mreplace[39m ...
  cdk_guard: themistra-fixture-network: cdk diff printed no 'Stack themistra-fixture-network' section; refusing to judge it
  exit=2
  ```
- **Recommendation**: Add `--no-color` to the `cdk diff` invocation in `cdk_guard.sh` so the parser sees plain text regardless of environment. The default invocation should become `"${cdk[@]}" diff --no-color --app "$assembly" --template "$copy" "$stack"`.
- **Confidence**: High.

### T5-IR02 — `illegal_dependencies` runs before synthesis, so implicit cross-stack references slip through (Medium)

- **Issue**: `synth_checked()` calls `illegal_dependencies(app)` before `app.synth()`. CDK computes implicit stack dependencies from construct references during synthesis. A reference from an earlier stack to a later stack is therefore not visible to the pre-synth check, even though the synthesized manifest contains an illegal dependency.
- **Evidence**: `infra/platform/cdk/app.py:74-83` and `app.py:106-115`. A probe that added a `CfnOutput` in `network` referencing a resource in `ops` showed:
  ```
  illegal_dependencies before synth: []
  synth passed
  themistra-prod-network dependsOn: ['themistra-prod-ops', ...]
  ```
  This violates the declared order (`network` has no allowed deps).
- **Recommendation**: Keep the fast pre-synth check, but add a post-synth assertion on the cloud-assembly manifest's `dependencies` for each stack. Add a test that creates an implicit cross-stack reference and asserts `synth_checked` fails with an illegal-dependency message.
- **Confidence**: High.

### T5-IR03 — `cdk_guard.sh` uses `grep -qx` instead of fixed-string matching (Low)

- **Issue**: The stack-name check uses `grep -qx "Stack $stack"`. Stack names are currently `[a-z0-9-]`, but if an environment or stack name ever contains a regex metacharacter (e.g., a `.`), `grep` would match incorrectly.
- **Evidence**: `infra/platform/tools/cdk_guard.sh:38`.
- **Recommendation**: Change to `grep -qFx "Stack $stack"` so the stack name is treated as a literal string.
- **Confidence**: Low.

### T5-IR04 — `replacement_guard.py` can false-positive on property values that contain "replace" (Low)

- **Issue**: After matching a resource line, the parser flags any following property line that contains the word "replace", "requires replacement", or "may be replaced". If a non-replacing property change happens to use one of those words as its value (for example a tag or description changed to "replace"), the guard will report a blocked replacement.
- **Evidence**: `infra/platform/tools/replacement_guard.py:27` and `replacement_guard.py:41`.
- **Recommendation**: Tighten the heuristic so property-level replacements are only counted when the line includes the CDK replacement marker, e.g., match `\(requires replacement\)` or `\bmay be replaced\b` rather than the bare word `replace`.
- **Confidence**: Low.

### T5-IR05 — The must-fail fixture's "unchanged baseline" test does not actually prove the baseline is unchanged (Low)

- **Issue**: `test_the_committed_baseline_is_the_fixture_unchanged` asserts only that the guard exits 0 with "0 blocked replacement(s)". A stale baseline whose diff contains only non-replacing changes (e.g., a CDK metadata update or a tag change) would also pass, even though the baseline no longer matches the fixture synth.
- **Evidence**: `infra/platform/cdk/tests/test_t05_guard.py:48-51`. When the fixture and baseline are identical, `cdk diff` prints "There were no differences", but the test does not assert that string is present.
- **Recommendation**: Extend the test to assert that the diff output contains "There were no differences" (or "Number of stacks with differences: 0"), so a drifted baseline fails CI.
- **Confidence**: Medium.

### T5-IR06 — The replacement guard produces no persistent artifact for post-hoc review (Low)

- **Issue**: The guard step prints to stdout/stderr in GitHub Actions. There is no saved log or artifact showing which stacks were skipped, which had diffs, and which `Allow-Replace` lines were seen. Debugging a failed main run requires scrolling through the job log.
- **Evidence**: `.github/workflows/infra.yml:60-66` and `infra/platform/tools/cdk_guard.sh`.
- **Recommendation**: Optionally write a JSON summary (`$RUNNER_TEMP/cdk-guard-summary.json`) with one entry per stack: `status` (`skipped/blocked/allowed`), `blocked_logical_ids`, and the `Allow-Replace` ids found; upload it as an artifact. Keep the existing human-readable output.
- **Confidence**: Low.

### T5-IR07 — No manifest of expected deployed baselines, so an accidental deletion goes unnoticed (Low)

- **Issue**: `cdk_guard.sh` skips any stack whose baseline file is missing, treating it as "never deployed". If a deployed stack's committed baseline is accidentally deleted, the guard silently skips it, allowing a replacement to pass undetected.
- **Evidence**: `infra/platform/tools/cdk_guard.sh:31-35` and `infra/platform/cdk/deployed/README.md`.
- **Recommendation**: In task 11, when the first baselines are committed, add a test or a manifest that lists stacks that are expected to have baselines. The guard should fail if any expected baseline is missing.
- **Confidence**: Low.

### T5-IR08 — `change_messages.sh` does not distinguish "new branch" fallback from "full range" (Low)

- **Issue**: When `base` is empty or all zeros, the script falls back to the head commit message only. The guard has no indication that earlier commit messages were skipped, so an operator may not realize an `Allow-Replace` line in an earlier commit was ignored.
- **Evidence**: `infra/platform/tools/change_messages.sh:12-15`.
- **Recommendation**: Emit a short marker to stderr, e.g., `change_messages: new branch, using HEAD only`, when the fallback path is taken. The guard step can surface this in the GitHub Actions log.
- **Confidence**: Low.

### T5-IR09 — `app.py __main__` creates an unused probe `cdk.App()` and has no automated test (Low)

- **Issue**: The `__main__` block instantiates a `probe` App only to read the `env` context, then calls `build()` which constructs a fresh App. This path is what the CDK CLI actually executes, but it is not exercised by `pytest` (only `build` and `synth_checked` are).
- **Evidence**: `infra/platform/cdk/app.py:118-124`. Self-review SR6 also notes this.
- **Recommendation**: Add a small smoke test that runs `python3 app.py` as a subprocess and asserts exit 0, and another that injects a broken context and asserts exit 1. This catches regressions in the CLI entry point.
- **Confidence**: Low.

### T5-IR10 — `ClassifiedTest` is vacuous for T05 because the five stacks are empty (Info)

- **Issue**: `test_every_synthesized_type_is_guarded_or_has_a_reason` passes because the real stacks synthesize no resources. It therefore does not exercise the `UNGUARDED` classification path or prove that future resource types will be classified correctly.
- **Evidence**: `infra/platform/cdk/tests/test_t05_app.py:171-178`; `infra/platform/cdk/exports.{prod,rehearsal}.json` are all empty arrays.
- **Recommendation**: Add a fixture that synthesizes one representative unguarded type and assert it passes classification. This is not required for T05 but makes the harness trustworthy for tasks 6–10.
- **Confidence**: Low.

### T5-IR11 — `cdk synth` emits "84 feature flags are not configured" on every run (Info)

- **Issue**: The app explicitly sets three feature flags from `cdk.json`. The CDK CLI warns that 84 flags are unconfigured. Today this is a warning and exit 0, but future CDK versions may treat unconfigured flags differently, and the message adds noise to CI logs.
- **Evidence**: Manual `cdk synth -c env=prod` output; `infra/platform/cdk/app.py:56-60`.
- **Recommendation**: Decide whether to pin the full set of recommended flags for `aws-cdk-lib@2.279.0` or document that only the three required flags are intentionally set. No code change needed for T05.
- **Confidence**: Low.

### T5-IR12 — The R11/L6 aspect allows no opt-out, which may force spec changes for edge cases (Info)

- **Issue**: `stacks/guards.py` states "No opt-out: a new exception is a spec change, not a flag." This is consistent with the frozen brief, but it means any later task that genuinely needs a stateful resource outside security/data (or with a non-RETAIN policy) must change the spec rather than annotate an exception.
- **Evidence**: `infra/platform/cdk/stacks/guards.py:5-6` and `guards.py:13-14`.
- **Recommendation**: Keep the rule, but ensure the spec/infra package.md and `cdk/README.md` explicitly state that any exception is a spec change requiring review.
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m venv .venv && .venv/bin/pip install -q pytest -r infra/platform/cdk/requirements.txt` | succeeded |
| `.venv/bin/python3 -m pytest infra/platform/cdk/tests -q -p no:cacheprovider` | 31 passed, 21 subtests passed in 19.70s |
| `.venv/bin/python3 infra/platform/cdk/app.py -c env=prod` | synth succeeded; emitted "84 feature flags are not configured" |
| `tools/cdk_guard.sh` with `--color` forced on the fixture | exited 2 with "cdk diff printed no 'Stack ...' section" (IR01) |
| implicit cross-stack reference probe (network → ops) | pre-synth `illegal_dependencies` empty; post-synth manifest contained the illegal dependency (IR02) |
| `shellcheck` on `cdk_guard.sh`, `change_messages.sh`, `expect_fail.sh` | not installed locally |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The most important residual risks are:

- **IR01**: a colored terminal or forced `--color` will break CI's replacement guard unless `--no-color` is added.
- **IR02**: implicit cross-stack references can violate `app.ORDER` without failing synth; a post-synth dependency check is needed before task 6 adds real cross-stack references.
- **IR05**: the fixture-baseline "unchanged" test is weaker than its name suggests.

These are acceptable for the T05 boundary, but IR01 and IR02 should be fixed before tasks 6–10 begin adding real resources and cross-stack references.
