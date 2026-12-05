<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T70 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | **37 / 37 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2545 / 2545 passed**, 55 files |
| `python3 -I .ai/prompts/frontend/T70/artifacts/07-mutation-harness.py` | **41 / 41 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 7 claim exactly.

---

## Findings

### I1 · Copy-to-clipboard was built here, and correctly
· **Severity:** Positive
· **Evidence:** `MfaEnrollmentScreen.tsx:279` writes `recoveryCodes.join('\n')` to `navigator.clipboard.writeText`. AC14 has six cases covering one call, every code exactly once, newline separation, state-not-DOM, absent API, rejection, and no optimistic success.
· **Assessment:** Phase 3 overruled the brief on this point, and the implementation proves the overrule was right. A checkbox asking visitors to confirm they saved ten 43-character base64url strings without giving them a reasonable way to do so would have been a weaker gate. The clipboard write is optional, does not tick the box, and does not remove the codes.
· **Recommendation:** None.

### I2 · The Checkbox primitive follows the design-system rules
· **Severity:** Positive
· **Evidence:** `app/ui/Checkbox.tsx` has no `className`/`style` prop, type is hard-coded, association is explicit via `htmlFor`/`id` and `useId`, label is a `ReactNode`, and `onChange` returns a boolean.
· **Assessment:** The primitive correctly inverts control of copy and focus to the screen. The input nested inside the label is justified for layout while keeping the explicit association. The 24px target size is defended as a correctness claim.
· **Recommendation:** None.

### I3 · The gate is a state, not an action
· **Severity:** Positive
· **Evidence:** AC2/AC3 assert the onward `TextLink` appears on tick and disappears on untick. `TR-T70-3` targets a latching `onChange`.
· **Assessment:** This implements R11's "explicit acknowledgement" as a claim the visitor makes and can revise, rather than a one-way action. The affordance is withheld by absence, not by `aria-disabled` or styling.
· **Recommendation:** None.

### I4 · Acknowledging and copying do not remove the codes
· **Severity:** Positive
· **Evidence:** AC4 asserts the list and warning remain visible after tick and after copy. `TR-T70-5` and `TR-T70-6` target removal.
· **Assessment:** Correct. The codes are shown exactly once (T68) and the acknowledgement is a deliberateness device; removing them would make a mis-click irreversible.
· **Recommendation:** None.

### I5 · No network request or storage for the acknowledgement
· **Severity:** Positive
· **Evidence:** AC6/AC7 assert exactly two requests and no storage writes. `TR-T70-19` and `TR-T70-20` target these.
· **Assessment:** Correct. There is no contract operation for acknowledgement, and T69 already forbids persistence. The suite cites T69 rather than restating it.
· **Recommendation:** None.

### I6 · No `beforeunload` barrier
· **Severity:** Positive
· **Evidence:** AC9 source-scans for `beforeunload`, `pagehide`, `onbeforeunload`, and `useBlocker`/`unstable_usePrompt`. `TR-T70-36` targets registration of a `beforeunload` listener.
· **Assessment:** Correct. Browser-controlled generic text cannot honestly describe what has been lost, and the dialog fires after the codes are already gone.
· **Recommendation:** None.

### I7 · The relative `to="account"` bug was caught and fixed
· **Severity:** Positive
· **Evidence:** `TR-T70-8` and AC2's "adds no route" case assert the href is `${APP_BASENAME}/account` and the router location does not change on tick.
· **Assessment:** This was a real bug found by the suite. Using an absolute path or `useHref`-resolved path prevents `/app/account/mfa/account`.
· **Recommendation:** None.

### I8 · The clipboard outcome is reported after the promise settles
· **Severity:** Positive
· **Evidence:** `TR-T70-13` targeted optimistic success reporting; AC14's "reports nothing at all until the write settles" case uses a synchronous `act` to catch the intermediate state.
· **Assessment:** This is a subtle but important correctness claim. Visitors should not act on "copied" while a permissions prompt is still open.
· **Recommendation:** None.

### I9 · The scope table lives in T70's suite, not a shared module
· **Severity:** Observation
· **Evidence:** AC12 defines `LATER_TASKS` and `UNION` inside `recoveryCodesRequireAcknowledgement.test.tsx` rather than in a separate file. The comment explains why: a `.test.ts` would re-register cases in importers, a `.ts` under `src` would join `productionFiles()`, and a file outside `src` would not be type-checked or linted.
· **Assessment:** This is a deviation from Phase 3's recommendation of a shared `mfaScopeTable.ts`, but it is well-measured and defensible. The table still states the union once, applies it, and pins predecessors in both directions. The risk is that only T70 asserts the union; if T70 is deleted, the cross-suite rule vanishes. That risk exists with a shared module too, but is more obvious there.
· **Recommendation:** Accept for T70. Consider extracting the table to a shared `.ts` outside `src` if the project later adds a lint/type include for such files.

### I10 · The primitive census is updated comprehensively
· **Severity:** Positive
· **Evidence:** AC17 asserts `Checkbox` appears in `PRIMITIVES`, `FOCUSABLE`, the element-count exception table, the labelled-pair order case, the ref-forwarding census, the utility-token table, and the barrel export.
· **Assessment:** T70 added the 16th census site by deriving `FOCUSABLE` from `PRIMITIVES` with an exact exemption table for `Heading` and `FocusHolder`. This fixes a previously silent gap.
· **Recommendation:** None.

### I11 · The harness had six instrument defects, found by audit rather than code reading
· **Severity:** Positive / Process
· **Evidence:** Phase 7 §2 lists six defects, including optimistic success, label/onward-link word claims, `autoFocus`, pinning a case title, a broken heuristic, and a file-scoped needle.
· **Assessment:** This is the strongest evidence yet for the project's per-case audit discipline. The headline `34/34 killed, 0 survivors` was wrong twice in this task while looking right. The audit is what made the suite trustworthy.
· **Recommendation:** None for the code; the process lesson belongs in project lore.

### I12 · The vacuity guard is source-pinned
· **Severity:** Positive
· **Evidence:** AC16 asserts the driver still checks that codes, gate, and confirm field rendered.
· **Assessment:** T70's claims are largely negative (no request, no storage, no focus move, no onward affordance). The driver assertion is essential and, like T69's guard, cannot be killed behaviourally.
· **Recommendation:** None.

### I13 · The acknowledgement label and onward link are tested as claims about words
· **Severity:** Positive
· **Evidence:** AC1 has two cases that forbid weak phrasings like "I understand", "Finish", "Done" and require "saved" / "account".
· **Assessment:** T68's lesson about catalogue mutations moving both sides of render assertions is applied correctly here. Both strings a reader acts on are pinned.
· **Recommendation:** None.

### I14 · T68's predecessor case is narrowed, not deleted
· **Severity:** Positive
· **Evidence:** AC13 asserts T68 still says the codes render without interaction and names T70 for the gate, but no longer asserts the screen has no checkbox.
· **Assessment:** Correct. Deleting the case would lose the claim that the codes themselves are not gated; keeping it narrowed preserves what is still true.
· **Recommendation:** None.

### I15 · The transport helper remains duplicated
· **Severity:** Observation
· **Evidence:** The comment calls `installTransport` "the eleventh copy of this transport helper (FU-T43-2, still open)".
· **Assessment:** This is pre-existing debt. T70 did not introduce it and should not fix it. A future refactoring should centralise the MFA transport helper.
· **Recommendation:** None for T70.

### I16 · T67's F6 remains unexamined
· **Severity:** Observation
· **Evidence:** Phase 7 §6 does not mention `WWW-Authenticate` CORS, and Phase 9 of T69 noted it was carried unexamined across reviews.
· **Assessment:** This is not a T70 defect, but it is a carried risk. It should be addressed in a dedicated pass or the next task that touches the auth boundary.
· **Recommendation:** None for T70.

### I17 · The scope table's citation check uses verification names, not task numbers
· **Severity:** Positive
· **Evidence:** `TR-T70-42` targeted a fake task number `T99`; AC12 now checks each row's `verifies` field against `tasks.md`.
· **Assessment:** A citation check that counts lines accepts any number. Checking the verification name is the right instrument.
· **Recommendation:** None.

---

## Summary

T70 closes R11 with a control that is both usable and honest. The implementation:

- Adds a Checkbox primitive that obeys the design-system layer.
- Gates an onward affordance on explicit acknowledgement.
- Makes acknowledgement a reversible state, not a one-way action.
- Keeps recovery codes visible after acknowledgement and copying.
- Provides copy-to-clipboard because asking visitors to acknowledge saving ten 43-character codes without a way to save them would be a weak gate.
- Reports clipboard outcomes only after the promise settles.
- Sends nothing and stores nothing about the acknowledgement.
- Refuses `beforeunload` as a barrier.
- Updates the design-system census comprehensively, including a newly derived `FOCUSABLE` list.
- States the union of predecessor scope scans and pins them in both directions.

The harness is clean: 41/41 regressions killed, canary killed, no survivors, no broken rows, no disagreements. The suite had to be audited to reach this state, which is the central process lesson of the task.

**No production code changes are required for Phase 8.**

| | |
|---|---|
| **Named suite** | 37 / 37 |
| **Whole suite** | 2545 / 2545 |
| **Harness** | 41 / 41 killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
