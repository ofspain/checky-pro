# infra · T05 · Phase 10 — Test Manifest

Suites:
- `cdk/tests/test_t05_app.py`: app, guards, exports, classification, entry point.
- `cdk/tests/test_t05_guard.py`: the driver on the real CLI, and the commit messages.
- `cdk/tests/test_app.py`: context, and cdk-nag can fail.
- `tools/tests/test_t02_tools.py`: the parser.

| Test | Verifies |
|---|---|
| `StacksTest.test_five_stacks_per_environment…` | AC1: names, region from the context |
| `…each_stack_is_given_exactly_the_stacks_it_may_use`, `…a_dependency_outside_the_order_fails_synth`, `…an_implicit_reference_outside_the_order_fails_synth`, `…an_allowed_reference_passes` | AC1, D01, IR02 |
| `…only_security_and_data_have_termination_protection` | AC4, L6 |
| `…the_recommended_feature_flags_are_set`, `…the_cli_and_the_tests_see_the_same_feature_flags` | IR11; flags reach the tests |
| `ShellTest` (2) | empty-stack acknowledgement lapses; without it synth fails |
| `TagsTest` (4) | AC2, R39: stack tags, a compliant resource passes, a missing tag fails, a wrong value fails |
| `StatefulTest` (5) | AC8, R11/L6: retained in data passes; no RETAIN fails; delete-only RETAIN fails; outside security/data fails; the four types |
| `EntryPointTest` (4) | IR09: subprocess synth per environment; unknown environment; `SynthFailed` → 1; `ValidationFailed` → 1 |
| `ExportsTest` | AC9, D07 |
| `ClassifiedTest` (2) | AC10, D09, IR10 |
| `SynthCheckedTest` (2) | an annotation fails synth with the flags, and without them |
| `GuardDriverTest` (8) | AC5, D05: unchanged baseline shows no differences; replacement blocked; `Allow-Replace` for that id only; a new resource is not a replacement; not deployed; refuses a diff without the stack header; a failing CLI fails; forced colour |
| `ChangeMessagesTest` (2) | D06, IR08 |
| `ReplacementGuardTest` (8) | §8 parser: real CLI fixture; both property markers; `may be replaced` header; a value with the words is not a replacement; unguarded types |
| `NagCanFailTest` | AC3 |
| CI: guard over both environments, and the must-fail fixture through `expect_fail.sh` | AC5 in CI |

**Each guard removed once:** Q1–Q19 (phase 6) and R1–R11 (phase 9), 30 rows, all killed, each by its own case,
with clean controls.
