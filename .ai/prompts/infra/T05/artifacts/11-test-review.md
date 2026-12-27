# infra · T05 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T05 — CDK app and guards |
| **Reviewed** | `.ai/prompts/infra/T05/artifacts/10-test-generation.md`, `infra/platform/cdk/tests/test_t05_app.py`, `infra/platform/cdk/tests/test_t05_guard.py`, `infra/platform/cdk/tests/test_app.py`, `infra/platform/tools/tests/test_t02_tools.py` (`ReplacementGuardTest`), `infra/platform/cdk/app.py`, `infra/platform/cdk/stacks/guards.py`, `infra/platform/tools/cdk_guard.sh`, `infra/platform/tools/change_messages.sh`, `infra/platform/tools/replacement_guard.py`, `infra/platform/cdk/cdk.json` |
| **Date** | 2026-12-27 |

Review of the T05 test suite against the frozen acceptance criteria and the Phase 8 independent review follow-ups. No code changes proposed. The full test suite was run before writing this review and passed; `shellcheck` is not installed locally.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: five stacks per env, names, region, dependency order | `StacksTest.test_five_stacks_per_environment_named_and_placed_from_the_context`, `test_each_stack_is_given_exactly_the_stacks_it_may_use`, `test_a_dependency_outside_the_order_fails_synth`, `test_an_implicit_reference_outside_the_order_fails_synth`, `test_an_allowed_reference_passes` | Good |
| AC2: R39 tags on every taggable resource | `TagsTest` (4 tests) | Good |
| AC3: cdk-nag fails synth | `NagCanFailTest` (T02), `EntryPointTest.test_a_cdk_nag_finding_makes_main_return_1` | Good |
| AC4: termination protection on security/data | `StacksTest.test_only_security_and_data_have_termination_protection` | Good |
| AC5: replacement guard in CI | `GuardDriverTest` (8 tests), `ChangeMessagesTest` (2 tests), `ReplacementGuardTest` (8 tests), CI must-fail fixture | Good |
| AC8: R11/L6 stateful resources RETAIN in security/data | `StatefulTest` (5 tests) | Good |
| AC9: committed exports match synth | `ExportsTest` | Good |
| AC10: every synthesized type guarded or classified | `ClassifiedTest` (2 tests) | Good |
| Phase 8 follow-ups: implicit deps, entry point, color, baseline drift, classification vacuousness, new-branch messages | `test_an_implicit_reference_outside_the_order_fails_synth`, `EntryPointTest` (4 tests), `test_colour_forced_by_the_environment_does_not_hide_a_replacement`, `test_the_committed_baseline_is_the_fixture_unchanged` (now asserts "There were no differences"), `test_on_real_resources_a_guarded_type_passes_and_an_unclassified_one_is_named`, `test_a_new_branch_gives_the_head_commit_only` | Good |

---

## Gaps

### T5-T01 — Misspelled feature flag in `cdk.json` is not caught by the tests (Medium)

- **Why it matters**: `cdk.json` contains `@aws-cdk/aws-route53-patters:useCertificate` (missing the second `n`). That key is not a recognized CDK feature flag, so the intended behavior is never enabled. The test suite only checks that flags listed in `cdk.json` are present in the app context; it does not validate them against the installed CDK's known flags.
- **Suggested test/fix**: Add a test that every key in `cdk.json["context"]` appears in the set of valid feature flags exposed by the installed `aws-cdk-lib` (or maintain an explicit allow-list). Fix the typo to `@aws-cdk/aws-route53-patterns:useCertificate`.
- **Evidence**: `infra/platform/cdk/cdk.json:29`; `infra/platform/cdk/tests/test_t05_app.py:88-96`.

### T5-T02 — No test exercises the real CLI entry point (`cdk synth -c env=...`) end-to-end (Low)

- **Why it matters**: `EntryPointTest` simulates the CLI by setting `CDK_CONTEXT_JSON` and running `app.py` as a subprocess. It does not actually invoke `npx aws-cdk@... synth -c env=...`, so a regression in how the CLI passes context to `app.py` would only be caught in CI.
- **Suggested test/fix**: Add a smoke test (skipped if `npx` is unavailable) that runs `cdk synth -c env=prod` against a temporary output directory and asserts the assembly contains the five expected stack templates.
- **Evidence**: `infra/platform/cdk/tests/test_t05_app.py:186-235`; `infra/platform/cdk/app.py:125-142`.

### T5-T03 — `test_the_recommended_feature_flags_are_set` relies on an arbitrary count threshold (Low)

- **Why it matters**: Asserting `len(flags) >= 100` is brittle and does not prove the *right* flags are set. A trim to 99 flags or an accidental addition of 100 irrelevant flags would both pass.
- **Suggested test/fix**: Replace the count assertion with an explicit allow-list of the flags the platform intentionally enables, and assert that list equals the keys in `cdk.json["context"]`.
- **Evidence**: `infra/platform/cdk/tests/test_t05_app.py:92`.

### T5-T04 — No test verifies the guard with a baseline that has only non-replacement changes (Low)

- **Why it matters**: The driver must exit 0 when a deployed template differs but nothing requires replacement. The `added` fixture covers adding a resource, but no fixture covers a property change that does not require replacement.
- **Suggested test/fix**: Add a baseline/synth pair where a tag or description that does not require replacement is changed, and assert exit 0 with "0 blocked replacement(s)" and "There were no differences" is **not** present.
- **Evidence**: `infra/platform/cdk/tests/test_t05_guard.py:63-66`.

### T5-T05 — `test_colour_forced...` does not isolate the ANSI strip fallback (Low)

- **Why it matters**: The test passes if `--no-color` alone suppresses color. If a future CLI version makes `FORCE_COLOR` override `--no-color`, the `sed` strip in `cdk_guard.sh` must work, but the test does not exercise it in isolation.
- **Suggested test/fix**: Add a test that sets `CDK` to a fake command emitting a colored diff containing a replacement, and assert the guard still blocks.
- **Evidence**: `infra/platform/cdk/tests/test_t05_guard.py:78-82`; `infra/platform/tools/cdk_guard.sh:36-38`.

### T5-T06 — No test exercises the guard with mixed baseline states across multiple stacks (Low)

- **Why it matters**: The production assembly has five stacks; some will have baselines and some will not. The driver must skip the undeployed ones and judge the deployed ones, aggregating the result.
- **Suggested test/fix**: Create a two-stack assembly with one deployed baseline and one missing baseline; assert the guard exits according to the deployed stack's diff and logs both "not deployed" and the diff.
- **Evidence**: `infra/platform/tools/cdk_guard.sh:29-50`.

### T5-T07 — No test covers merge commits or squash-merge behavior of `change_messages.sh` (Low)

- **Why it matters**: The design warns that `Allow-Replace` must survive squash merge. The current tests only cover linear `base..head` ranges and the new-branch fallback.
- **Suggested test/fix**: Add fixture repositories for a merge commit and a squash-merge scenario, and assert which messages the script collects.
- **Evidence**: `infra/platform/cdk/tests/test_t05_guard.py:89-119`; `infra/platform/tools/change_messages.sh`.

### T5-T08 — No test asserts that the guard's full diff output does not leak secrets (Info)

- **Why it matters**: `cdk_guard.sh` now always prints the full `cdk diff` output. Resources should never embed secrets, but a mistake could expose one in the CI log.
- **Suggested test/fix**: Document in `cdk/README.md` that the guard prints full diffs. Add a synthesized-template test that fails if any resource property named `Password`, `Secret`, `PrivateKey`, etc., contains a literal string.
- **Evidence**: `infra/platform/tools/cdk_guard.sh:39-41`.

### T5-T09 — `ReplacementGuardTest` is in the T02 tool suite, not with T05 tests (Info)

- **Why it matters**: The replacement guard parser is part of the T05 contract, but its unit tests live in `tools/tests/test_t02_tools.py`. A developer refactoring T05 tests may not realize the parser tests are elsewhere.
- **Suggested test/fix**: Move `ReplacementGuardTest` to `infra/platform/cdk/tests/test_t05_guard.py`, or add a prominent comment in `test_t05_guard.py` pointing to it.
- **Evidence**: `infra/platform/tools/tests/test_t02_tools.py:306-360`; `infra/platform/cdk/tests/test_t05_guard.py`.

### T5-T10 — No direct test for `synth_checked` when `app.synth()` raises `ValidationFailed` (Info)

- **Why it matters**: With the new feature flags, `app.synth()` itself raises on annotations. `test_without_the_flags_the_scan_still_fails_an_error_annotation` covers the fallback path, but no test asserts `synth_checked` handles a raised `ValidationFailed`.
- **Suggested test/fix**: Add a test that calls `synth_checked` on an app with a cdk-nag finding while feature flags are on, and asserts the expected exception/return path.
- **Evidence**: `infra/platform/cdk/tests/test_t05_app.py:276-283`; `infra/platform/cdk/app.py:107-122`.

### T5-T11 — `@aws-cdk/core:enableAdditionalMetadataCollection` is enabled without a documented decision (Info)

- **Why it matters**: This flag causes the CDK CLI to report additional usage metadata to AWS. It is set to `true` but not mentioned in the README or tests.
- **Suggested test/fix**: Document the deliberate choice in `cdk/README.md` and add an assertion that pins its value, or set it to `false` if the project does not want to share metadata.
- **Evidence**: `infra/platform/cdk/cdk.json:78`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| `EntryPointTest` monkeypatches `platform_app.build` in-process | `test_t05_app.py:201-219` | Restored in `finally`; acceptable |
| `GuardDriverTest` needs `npx` and downloads the pinned CDK CLI | `test_t05_guard.py:25` | Skipped cleanly when unavailable |
| `test_the_recommended_feature_flags_are_set` count threshold | `test_t05_app.py:92` | Replace with allow-list (T5-T03) |
| Misspelled feature flag goes undetected | `cdk.json:29` | Add validation (T5-T01) |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1: five stacks, names, regions, order | Yes | Implicit cross-stack reference now tested |
| AC2: R39 tags | Yes | Missing/wrong values covered |
| AC3: cdk-nag fails synth | Yes | Both direct and entry-point paths |
| AC4: termination protection | Yes | Only security/data |
| AC5: replacement guard in CI | Yes | Parser, driver, messages, must-fail fixture |
| AC8: R11/L6 stateful RETAIN | Yes | Location and both policies |
| AC9: committed exports | Yes | Drift caught |
| AC10: type classification | Yes | Empty-stack vacuousness fixed |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the T05 boundary and directly addresses all Phase 8 findings. The highest-value additions before tasks 6–10 are:

- **T5-T01**: fix the misspelled feature flag and add a validation test so future typos cannot slip through.
- **T5-T03**: replace the arbitrary `>=100` flag count with an explicit allow-list.
- **T5-T06**: test the guard against an assembly with mixed deployed/undeployed stacks, because that is the production shape from task 11 onward.
