<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T128 · Phase 9 — Review Resolution

Kimi's Phase 8 review (7bdc778d) recommends accepting.

## 1 · Kimi's statements, checked

| Kimi says | Checked | Verdict |
|---|---|---|
| 18/18; 3916/3916 over 110 files; `tsc` 0; `oxlint` 0; harness 13/13 and the canary | matches 07 | **right** |
| Fixture updates include `underpaymentDiscrepancyShown` | not in the diff. The fifth suite is `invoiceCreateSubmitsThroughGeneratedClient` | **wrong file** |
| The T30 guard was updated in `emailVerifiedClaimIsNotAccountState.test.tsx` | the exception is in `profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx`. The named file (a `.ts`) changed only a reason text | **wrong file** |
| Row 11 "confirms this exception is in place" | row 11 shows another claim is refused. That `sub` is allowed only there is shown by the guard's control case | **right result, wrong evidence** |
| The exception is narrow (5.9) | the guard pins one read of `sub`, its one caller and that call's exact text | **right** |
| 6.2 no other deviations | 04; the exception itself is the amendment in 04 §4 | **right** |
| Accept | — | **agreed** |

## 2 · A correction to 07

07 says every named case fails "on its own assertion". For **"neither merchant's id is on the screen"** that was not
shown: every row failed it at its first line, the refusal, and never at the id check.

**Measured now**, by hand on the named suite and restored: showing the owner's id in the chain field fails that case
alone, at `merchantSeesOnlyOwnHistory.test.tsx:192`, with 17 passing. So the check on a **shown** list works. The same check
on a **refused** list (line 188) has not been made to fail; it repeats what the refusal already asserts, and stays as a
second line.

No production or test change.
