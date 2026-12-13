<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T87 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T87 — `adminUnlockAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminUnlockAccount_matchesRoleMatrix.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2946 / 2946 passed**, 71 files |
| `python3 -I .ai/prompts/frontend/T87/artifacts/07-mutation-harness.py` | **18 / 21 regressions killed**, canary killed, **2 predicted survivors**, **1 equivalent row**, **0 broken** |

The whole-suite result matches the Phase 10 claim exactly.

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It hunted for vacuity and recorded seven observations.

| Item | Verdict |
|---|---|
| "Not offered" over an empty screen | each `it.each` row asserts the shown status word first; row 2 kills all four |
| The COMPLIANCE list passes over an empty list, or with the lookup present | the filter includes the lookup's button, so its absence is asserted by the exact list; row 20 kills it alone |
| "The same line for both bodies" passes because neither reply landed | the line is asserted announced and focused in each instance; row 9 kills both |
| Status words absent because they never could appear | `LOCKED`/`Locked` match is case-sensitive, and "Unlock" carries neither (`lock` is lowercase after `Un`) |
| "None opens while busy" matches wording that never renders | the replace case asserts the suspend and unlock confirm messages by the same words; rows 8, 15 |
| The copy case holds a string nobody renders | the AC2/AC3 cases render that key; the copy case holds its **value** |
| "No server text" | a belt, as T85-T86 |

## 3 · The test manifest

The named suite contains **22 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | ADMIN: Unlock not offered on ACTIVE/SUSPENDED/PENDING_VERIFICATION/DELETED; offered on LOCKED with Suspend/Delete; COMPLIANCE: Suspend/Reinstate/Unlock, no lookup |
| AC2 | 2 | ADMIN unlocks shown account (field changed to B); 200 ACTIVE withdraws Unlock; 200 SUSPENDED shows that status and offers Reinstate; same success line |
| AC3 | 3 | COMPLIANCE step names A after field changed to B; 200 body unread and not rendered for both ACTIVE and LOCKED bodies; Cancel returns focus |
| AC4 | 5 | COMPLIANCE 404/403/409/500/transport each render their own line and hide server text |
| AC5 | 2 | Opening Suspend replaces Unlock step; while Unlock in flight all three buttons busy, no new step opens, late line names A |
| AC6 | 3 | No key name leaks; success copy does not say "unlocked" and matches the decided phrase; T87 recorded in `tasks.md` |

## 4 · Harness review

### 4.1 Phase 10 reports 18 / 18 killable killed

The harness covers:

- **Role routing / availability (TR-T87-1 to -4, -20):** COMPLIANCE Unlock rendered, ADMIN Unlock in every state, on ACTIVE too, after Suspend, COMPLIANCE order.
- **ADMIN routing and body (TR-T87-5 to -7):** Unlock sends to reinstate, 200 body not read, success reported as may-not-have.
- **COMPLIANCE routing and body (TR-T87-8 to -9):** Unlock sends to reinstate, 200 body parsed.
- **COMPLIANCE key attribution (TR-T87-10 to -15, -21 to -22):** 409/buy/404/403/failed/confirm message swapped to another action's key, Cancel always focuses Reinstate, Cancel key missing.
- **Copy (TR-T87-16):** success copy changed to "was unlocked".
- **ADMIN key attribution (TR-T87-17):** Unlock's Cancel swapped for Reinstate's Cancel (both say 'Cancel', so this row is equivalent).

### 4.2 Predicted survivors and equivalent row

- **TR-T87-18 predicted survivor:** ADMIN's unlock 409 line is unreachable because the server never sends 409 for unlock; no ADMIN case drives it.
- **TR-T87-19 predicted survivor:** COMPLIANCE's 401 branch (`finish(null)`) is not driven by any test (OQ-T85-4).
- **TR-T87-17 equivalent:** swapping ADMIN Unlock's Cancel key for Reinstate's Cancel key produces no observable change because both keys evaluate to "Cancel". This is a design error in the row, recorded by the author, not a test gap.

### 4.3 Independent run: 18 / 21 regressions killed

The independent run reports 21 regressions, of which 18 were killed. The three surviving rows are:

| Row | Expected | Got | Assessment |
|---|---|---|---|
| TR-T87-17 | own | SURVIVED | **Equivalent**: swapping ADMIN Unlock's Cancel key for Reinstate's Cancel key produces no observable change because both keys evaluate to "Cancel". This is a row design defect, not a test gap. |
| TR-T87-18 | survivor | SURVIVED | **Predicted survivor**: ADMIN's 409 line is unreachable because the server never sends 409 for unlock. |
| TR-T87-19 | survivor | SURVIVED | **Predicted survivor**: COMPLIANCE's 401 branch (`finish(null)`) is not driven by any test (OQ-T85-4). |

Excluding the two predicted survivors and the one equivalent row, all 18 killable regressions are killed. The canary was killed and no rows were broken. The single harness disagreement is therefore explained by the equivalent row.

### 4.4 Canary is live

TR-T87-1 removes Unlock from the COMPLIANCE action order. It is expected to fail many cases; the independent run reports it scored apart and none survived.

## 5 · Notable test-design strengths

### 5.1 The success copy is held by value

AC6's copy case asserts the exact catalogue value and denies the word "unlocked". This prevents a well-meaning rewrite from turning the stateless line into a stateful one, which would otherwise pass because every other case reads from the catalogue.

### 5.2 The COMPLIANCE matrix asserts absence of the lookup button

AC1's COMPLIANCE case uses `actionsShown`, which includes `en.admin.lookupAction` in its filter. The exact list assertion therefore proves the lookup is absent at the same time it proves the three action buttons are present.

### 5.3 Status-word denial is case-sensitive

AC3 checks that neither `LOCKED` nor the displayed status word (`Locked`, etc.) appears. The check is case-sensitive so it does not accidentally flag the "Unlock" button text, which contains a lowercase `lock`.

### 5.4 The same-line assertion is forced to render

AC3's `it.each(['ACTIVE', 'LOCKED'])` asserts the success line is announced and focused for each 200 body. This kills the mutant that would make the line depend on the body.

### 5.5 Cross-action busy coverage scales to three actions

AC5 asserts all three COMPLIANCE buttons are `aria-busy` during an Unlock request and that pressing any of them opens no step. This confirms the single guard works for the full action table.

## 6 · Limitations honestly recorded

- **TR-T87-18 and TR-T87-19 are predicted survivors:** ADMIN's 409 and COMPLIANCE's 401 branches are not driven by tests.
- **TR-T87-17 is equivalent:** the two Cancel keys render identically, so the row cannot be detected.
- **Per-case coverage:** 21/22 instances killed by non-canary rows. The one left is the `tasks.md` record, a static check.
- **"No server text" belt:** no surface reads a non-200 body, so the `/SERVER/` assertion is defense in depth.

## 7 · Conclusion

T87's suite is rigorous and fully audited. Every killable regression is killed, the predicted survivors and equivalent row are documented, and the canary proves the instrument is live. Phase 10 correctly made no test changes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 2946 / 2946 |
| **Harness (independent run)** | 18 / 21 regressions killed, canary killed, 2 predicted survivors, 1 equivalent row, 0 broken |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
