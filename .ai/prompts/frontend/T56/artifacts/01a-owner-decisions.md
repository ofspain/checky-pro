<!-- MODEL: Claude Opus 5 — owner decisions on Phase 1's open questions. -->

# frontend · T56 · Owner decisions (2026-12-01)

All three blockers from `00-repository-understanding.md` / `01-specification-extraction.md` were put to
the owner and answered. **T56 remains parked at Phase 1**; task 57 is built first.

| | Decision |
|---|---|
| **`OQ-T56-1`** contract gap | **Amend the contract first.** `contracts/api/auth.yaml` gains `400` + problem-detail schemas on the password endpoints, the client is regenerated, and T56 then proceeds as a normal screen task. Editing `contracts/` for this purpose is **approved**. Option (b) — hand-parsing outside the typed client — was **not** taken, so the LOCKED API-access rule stands unwaived. |
| **`OQ-T56-2`** LOCKED rule | **"Internal detail" means leakage.** `agents.md:66`'s prohibition targets stack traces and implementation internals. Server-authored user copy (`Password has appeared in a known data breach`) is **exempt**, so R17 and the locked rule do **not** conflict. NIST 800-63B recommends exactly this feedback. |
| **`OQ-T56-3`** R15 vs R17 on `/app/reset` | **R15 wins.** The specific requirement governs the general one. **T56 applies to `ChangePasswordScreen` and `RegisterScreen` only. T54 is not reopened** — its uniformity cases and mutants TR68/TR80 remain correct, and the settled answers to `OQ-T52-3` and `OQ-T54-4` stand. |
| **Sequencing** | **Build task 57 now.** `noClientSideBreachLookup` is independent and unblocked; it carries R17's other clause while the contract change is scheduled. |

## Consequences to carry into T56's Phase 2, when it resumes

1. **Scope is two screens, not three.** Reset is out by decision, not by omission.
2. **`D-T55-2` closes** when T56 lands: T55's generic `account.failureMessage` was an explicit stand-in
   for exactly this, and the contract amendment removes its cause.
3. **`OQ-T56-4` is still open** — whether `RegisterScreen` may gain a failure state at all. R2's identical
   acknowledgement means that screen was deliberately built without one (T47 closed on the acknowledgement
   being byte-identical whether or not the email exists), so a new failure state risks the enumeration
   protection if it is reachable by anything other than a policy rejection. **This must be answered before
   registration is touched**, and it does not block the change-password half.
4. **`OQ-T55-6` folds into the amendment**: `ChangePasswordRequest` declares no length bound while
   `PasswordAndTotpRequest.currentPassword` declares `maxLength: 128`. The same edit should settle both.

**Status: T56 PARKED at Phase 1 pending the contract amendment. Proceeding to task 57.**
