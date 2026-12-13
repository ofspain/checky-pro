<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T83 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T83 — `adminDeleteAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` (Claude Opus 5.5) |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminDeleteAccount_matchesRoleMatrix.test.tsx` | **21 / 21 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2855 / 2855 passed**, 67 files |
| `python3 -I .ai/prompts/frontend/T83/artifacts/07-mutation-harness.py` | **24 / 26 regressions killed**, canary killed, **2 predicted survivors**, **0 broken**, **0 disagreements** |

The named suite, whole suite, type-check, and lint results match the Phase 7 claims exactly. The harness result is equivalent to the Phase 7 claim of **24 / 24 killable regressions killed**: 26 non-canary rows exist, of which 2 are declared predicted survivors, leaving 24 killable regressions.

## 2 · Claims from Phase 7, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1 | Named 21/21, whole 2855/2855, 67 files, tsc 0, oxlint 0 | Direct runs | **Confirmed.** |
| 1 | Harness: 24/24 regressions killed, 2 predicted survivors (TR-T83-16, TR-T83-22), canary killed, 0 broken | Independent harness run | **Confirmed.** 24/26 killed; survivors are exactly the two predicted rows; canary killed; 0 broken; 0 disagreements |
| 2 | TR-T83-26: clearing the in-flight guard **after** the generation check left Delete dead for the next account | Source `AccountLookup.tsx:155-157` and AC7b test | **Confirmed.** `finish()` clears `deleteInFlight.current` before the generation check; AC7b kills the swapped mutant |
| 2 | TR-T83-27: COMPLIANCE case was strengthened to assert the lookup itself is absent | Test `:218-228` and harness row 27 | **Confirmed.** The case asserts `input`, `submitButton`, and `deleteButton` are all null; row 27 is killed |
| 2 | Row 18 (lookup leaves last delete state) was predicted to survive but did not | Harness row 18 result: KILLED/own | **Confirmed.** AC7's "no busy line after B" catches stale `deleting` |

## 3 · Source review

### 3.1 `AccountLookup.tsx`

| Decision | Source evidence |
|---|---|
| D1 — Delete only on a shown, non-`DELETED` account | Line 239: `{status === 'result' && account && account.status !== 'DELETED' ? (` |
| D2 — Target is `account.accountUuid`, never the field | Lines 258, 146: `confirmDelete(account.accountUuid)`; `target` passed through |
| D3 — Inline confirmation, Cancel focused, `aria-describedby` on both buttons | Lines 70-72, 254-260; both Cancel and Confirm carry `aria-describedby={DELETE_MESSAGE_ID}` |
| D4 — Generation bump on confirm; in-flight ref cleared before generation check | Lines 149, 155-157 |
| D5 — `parseAs: 'stream'`; 200 body read with `response.clone().json()` | Lines 168, 171 |
| D6 — Outcome in `FocusHolder` inside `StatusRegion`, focused | Lines 217-221, 75-77 |
| D8 — Non-200/transport clears the result | Lines 160-164, 173-178 |
| D9 — Delete while busy ignores press | Lines 245, 147 |

### 3.2 Census updates

| File | Update | Verified |
|---|---|---|
| `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | `DELETE` row for `features/admin/AccountLookup.tsx`, `reader` / `streams: true` | **Yes**, line 267 |
| `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | T56 pin: one module, one path literal, methods exactly `['DELETE', 'GET']` | **Yes**, lines 534-548 |
| `i18n/catalogue.ts` | Ten `admin.delete*` keys, all rendered through `t()` | **Yes**, lines 540-549 |

## 4 · Harness row summary

| Row | Description | Expectation | Independent outcome |
|---|---|---|---|
| TR-T83-1 | Canary: Delete never offered | `own` | KILLED/own |
| TR-T83-2 | Delete offered on `DELETED` account | `own` | KILLED/own |
| TR-T83-3 | Target is field text, not shown account | `own` | KILLED/own |
| TR-T83-4 | No confirmation step | `own` | KILLED/own |
| TR-T83-5 | Opening step moves no focus | `own` | KILLED/own |
| TR-T83-6 | Cancel does not return focus | `own` | KILLED/own |
| TR-T83-7 | Cancel deletes | `own` | KILLED/own |
| TR-T83-8 | Cancel not described | `own` | KILLED/own |
| TR-T83-9 | 200 body ignored | `own` | KILLED/own |
| TR-T83-10 | Any 200 body shown | `own` | KILLED/own |
| TR-T83-11 | Failed delete leaves old status | `own` | KILLED/own |
| TR-T83-12 | 409 reported as failure | `own` | KILLED/own |
| TR-T83-13 | 404 reported as failure | `own` | KILLED/own |
| TR-T83-14 | 403 reported as failure | `own` | KILLED/own |
| TR-T83-15 | Transport failure reports nothing | `own` | KILLED/own |
| TR-T83-16 | 401 reported as failure | `survivor` | SURVIVED (predicted) |
| TR-T83-17 | No generation check | `own` | KILLED/own |
| TR-T83-18 | Lookup leaves last delete outcome | `own` | KILLED/own |
| TR-T83-19 | No busy line | `own` | KILLED/own |
| TR-T83-20 | Delete not marked busy | `own` | KILLED/own |
| TR-T83-21 | Press while busy reopens step | `own` | KILLED/own |
| TR-T83-22 | `confirmDelete` in-flight guard | `survivor` | SURVIVED (predicted) |
| TR-T83-23 | Outcome not focused | `own` | KILLED/own |
| TR-T83-24 | Success not announced | `own` | KILLED/own |
| TR-T83-25 | Confirm does not return focus to Delete | `own` | KILLED/own |
| TR-T83-26 | Superseded delete never releases guard | `own` | KILLED/own |
| TR-T83-27 | COMPLIANCE offered the lookup | `own` | KILLED/own |

## 5 · Notable strengths

1. **TR-T83-26 fix is subtle and necessary.** Moving `deleteInFlight.current = false` before the generation check ensures a superseded delete does not permanently lock the guard. AC7b is the only case that catches it.
2. **The success path is treated like any other outcome.** The deleted message is announced and focused through the same `FocusHolder` mechanism as failures, avoiding the "Looking up…, then silence" defect from T82.
3. **The 200 body is validated.** `sameAccount(body, target)` refuses to show a different account's body after a delete; an unparseable or mismatched body still reports success but clears the stale result.
4. **COMPLIANCE case is robust.** It asserts absence of the entire lookup surface (field, submit, Delete), not just the Delete button, so it kills the matrix mutant that gives COMPLIANCE the lookup.

## 6 · Limitations honestly recorded

- **TR-T83-16 (401 survivor):** The session boundary signs out and unmounts before any line can render, so a 401 mutant is indistinguishable from the correct code. Documented as predicted survivor.
- **TR-T83-22 (`confirmDelete` in-flight guard survivor):** The step closes in the same event as the first Confirm, so a second Confirm cannot land during the same task; the reachable guard is the Delete button's `deleteInFlight` check (TR-T83-21). Documented as predicted survivor.
- **Per-case coverage:** 18/20 `it` instances are killed by non-canary rows. The two that are not (`ADMIN gets one Delete` and the `tasks.md` record) are acceptable: one is the canary's probe, the other is a static record check.

## 7 · Conclusion

T83's implementation and test suite are rigorous and fully audited. Every killable regression is killed, the two predicted survivors are well-documented, the canary proves the instrument is live, and the whole suite remains green.

**Recommended verdict: accept the implementation and suite as they stand. No changes are required.**

---

| | |
|---|---|
| **Named suite** | 21 / 21 |
| **Whole suite** | 2855 / 2855 |
| **Harness** | 24 / 26 regressions killed, 2 predicted survivors, canary killed, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
