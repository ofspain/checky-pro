# infra · T05 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 "misspelled" route53 flag | **Rejected as a fix, accepted as a test** | `@aws-cdk/aws-route53-patters:useCertificate` is **CDK's own flag name**. The pinned library has that spelling once and the "corrected" one nowhere, so changing it would have disabled the flag. `FlagsTest` now checks every `cdk.json` key against the pinned library's flag table, evaluated by node from `cx-api/lib/features.js`, and pins this name (F1 killed) |
| T02 the real CLI | **Accepted** | `test_the_pinned_cli_synthesizes_the_five_stacks` |
| T03 the `>=100` count | **Accepted** | replaced by exact checks against the library's tables. Every live flag is set except `flags.UNSET`, and every recommended value is used except `flags.OVERRIDES` (F2, F3, F5 killed) |
| T04 non-replacing change | **Accepted** | a tag-only change passes, and its diff is shown |
| T05 strip fallback isolated | **Accepted** | a stand-in CLI prints a real diff recorded under `FORCE_COLOR`, whatever its flags. Only the driver's stripping saves it (G2 killed) |
| T06 mixed baselines | **Accepted, and it found a weak fixture** | two stacks, one deployed. Mutation row G1 (stop at the first undeployed stack) survived because that stack sorted last. It now sorts first, and G1 is killed |
| T07 merge and squash | **Accepted: merge; squash is documented** | a merge commit's range carries the branch's `Allow-Replace`. The squash message is written by GitHub, and the README requires the line in it |
| T08 secrets in printed diffs | **Rejected** | templates hold what the code holds. Secrets never enter code (agents.md), gitleaks scans the code, and `checkSecretUsage` errors on unsafe secret use |
| T09 parser tests elsewhere | **Accepted** | a pointer is in `test_t05_guard.py`'s docstring. The parser tests stay in the tool suite, which has no CDK |
| T10 `ValidationFailed` through `synth_checked` | **Accepted** | `test_a_cdk_nag_finding_fails_synth_checked` |
| T11 usage-data flag | **Accepted** | `enableAdditionalMetadataCollection` is `false` (in `flags.OVERRIDES`, with its reason; F4 killed) |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 5: `app.py` reads the config | Yes | `app.py` `build()`, `platform_context`, `REQUIRED` | ContextTest, ContextCoverageTest, EntryPointTest |
| R39 tagging aspect | Yes | `stacks/guards.py` `R39Tags`; `base.py` `Stack(tags=)` | TagsTest |
| cdk-nag | Yes | `app.py` plugin; acknowledgement form corrected | NagCanFailTest, nag through `main` and `synth_checked` |
| §8 replacement guard in CI | Yes | `tools/cdk_guard.sh`, `change_messages.sh`, `infra.yml` `cdk` job, must-fail fixture | GuardDriverTest, ChangeMessagesTest, ReplacementGuardTest |
| Assertion-test harness | Yes | `tests/harness.py` | used by every T05 test |
| L6 termination protection, stateful placement | Yes | `TERMINATION_PROTECTION`; `guards.Stateful` | StacksTest, StatefulTest |
| R11 RETAIN (harness for tasks 7 and 8) | Yes | `guards.Stateful` | StatefulTest |

## Principal-engineer answers

1. **Complete?** Yes.
2. **Every acceptance criterion?** AC1–AC10 are met. "Against a real deployed template" starts with task 11's
   first copies (SR1).
3. **LOCKED decisions?** None violated. Spec v0.3.5 moves T10's trail bucket into the data stack, which L6
   requires.
4. **Remaining risks:**
   - FU-T05-1: removals are not guarded; this is the owner's call.
   - IR07: the expected-baseline list arrives with task 11.

**PASS.**
