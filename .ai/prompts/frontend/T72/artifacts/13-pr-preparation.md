<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T72 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Produces** | `artifacts/13-pr-preparation.md` |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T72): regenerate recovery codes, shown exactly once (R13)
```

## Commit message

```
Add regeneration of recovery codes to the MFA management screen.

An enrolled visitor can replace their ten recovery codes. The action asks
for the current password and a live code, refuses locally while either is
missing, and sends exactly one POST /accounts/me/mfa/recovery-codes. The
new set replaces the old one in the shared R11 display, with the
acknowledgement gate and copy outcome re-armed, and is never stored.

Use a distinct 'regenerated' status rather than reusing 'confirmed', which
would announce "Your authenticator app is set up" after a regeneration.
Read the 400 by problem type, because a wrong password and a blank code
share the status. Treat 404 as "not enrolled", never "try again". Declare
the operation final-401.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | `'regenerating'`/`'regenerated'` statuses, the regenerate handler with a ref guard, a five-arm rejection, `showingCodes` derived from both success states, the affordance (outside the `<Form>`), focus arms, and the one `<Form>` switched three ways |
| `frontend/src/api/client.ts` | `'POST /accounts/me/mfa/recovery-codes'` in `AUTH_FINAL_401_OPERATIONS`, with the measured 400/401/404 shapes |
| `frontend/src/i18n/catalogue.ts` | 11 `mfa.regenerate*` keys |
| `frontend/src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | **new**: 60 cases, AC1–AC15 |
| 5 MFA predecessor suites (T66, T67, T68, T70, T71) | released `/regenerate/i` and `/recovery-codes/`; T70's union inverted to "the sequence is over", proven from the screen's three paths |
| 5 cross-cutting suites | L2 credential budget, census, primitives, SAS-refusal and profile scans updated for the new row/keys |

## Summary

R13 is built on the screen that already owned MFA. Three decisions carry it, each measured against the
running stack in Phase 4 before it was frozen:

- **D1, a distinct `'regenerated'` state.** Phase 3 proposed reusing `'confirmed'` because the display
  is identical. The display *is* shared (`showingCodes`), but the state cannot be. `'confirmed'` also
  drives the enrollment heading and success line, both false after a regeneration, and twelve
  predecessor assertions would have passed for the wrong reason. AC15 pins it.
- **D2, the 400 read by `type`.** On this path a wrong password (`current-password-mismatch`) and a blank
  code (`validation-error`) share the status. This is the first failure-path problem-type read in the tree.
- **The 404 is its own outcome.** Regenerating without an enrollment can never succeed, so the copy says
  what is true instead of "try again" (the opposite of `FU-T71-1`, which T72 found and recorded).

One deliberate widening of the frozen brief: the affordance also renders on `'regenerated'`. Without it, a
visitor could replace their codes only once per page load. Recorded in Phase 6 §3, accepted at Phase 8 and
Phase 12 §3.

## Testing performed

| | |
|---|---|
| Named suite `regenerateRecoveryCodesShowsOnce` | **60 / 60** |
| Whole suite | **2659 / 2659**, 57 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Mutation harness | **70 / 70 regressions killed**, 2 canaries killed, **0 survivors, 0 broken, 0 disagreements** |
| Per-case coverage | **60 / 60** cases kill at least one row, all with this suite among the failing files |
| Kimi gates | Phase 8: three observations, no defects. Phase 11: accept, no changes. |

### What the scoreboards read past

| Where | Score at the time | What was actually wrong |
|---|---|---|
| Phase 7 pass 1 | 46/50 | **The canary survived.** Every negative claim was satisfied by a screen that rendered nothing. |
| Phase 7 pass 2 | 49/64 | The table **ran as 50**: audit rows sat below `__main__`. |
| Phase 7 pass 3 | 62/64 | One broken (unbalanced-JSX) mutant; one case read its expectation from the catalogue it mutated. |
| Phase 7 pass 4 | **64/64 clean** | Four cases had never killed anything. |
| Phase 9 | 68/68 clean | AC10's success focus was **true before the click**. Deleting the arm passed 60/60. |
| Phase 10 | 69/69 clean | AC12's parser stopped at the first `]`, so a re-forbidden `regenerate` passed **107/107**. A vacuity guard was satisfied by a **string fragment**. AC14's guard could not fire. |

**Every finding was in an instrument or a case, not in the implementation.** Four clean scoreboards were
each followed by another finding.

## Specification references

| | |
|---|---|
| Task | `spec/frontend/tasks.md` **72** |
| Requirement | **R13** (`requirements.md:39-40`), "as in R11" |
| Contract | `contracts/api/auth.yaml`, `POST /accounts/me/mfa/recovery-codes` (`PasswordAndTotpRequest` → `RecoveryCodesResponse`) |
| LOCKED / rules | **L2** (password re-authenticates a management action, not a login), **L3/L16** (nothing stored), **L6** (generated client), **L14** (no route), Rule 3 (catalogue), primitives only |
| Frozen decisions | D1–D10, `artifacts/04-frozen-task-brief.md` |

## Carried out of T72

| Item | Note |
|---|---|
| **Two spec defects, now carried by seven reviews** | R11–R13 still say *"Blocked on Q1"* (Q1 closed 2026-10-08; all three are now built), and `design.md:128-129` lists T72's own endpoint under "do NOT invent". Phase 12 §5. `spec/**` is the owner's. |
| `OQ-T72-1` | `MfaEnrollmentScreen.tsx` is 843 lines across four flows. Split management from enrollment on the next task that touches the route. Joins `OQ-T71-4`. |
| `OQ-T72-2` | No cancel from the regenerate form. A design decision: it needs a transition and a catalogue key. |
| `FU-T71-1` | T71's disable 404 says "try again". Found in T72 Phase 0, T71's to fix. |
| `FU-T43-2`, T67's render-value guard in `confirm`, the harness's per-row `npx` | Carried unchanged. |
| The Phase 7 flake | One unnamed whole-suite failure in five runs, unreproduced in seven runs since (Kimi: three more). If it recurs, capture the case name and the seed. |

## Next

**T73: privileged bootstrap path** (`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`, R10, L5). It
exercises this screen as "the SPA's own wizard" but owns no word or endpoint here. T70's suite already
names it as a later task that mentions MFA (pinned by T72's AC12). **The MFA sequence on this screen is
complete.**

**T72: CLOSED, PASS.**
