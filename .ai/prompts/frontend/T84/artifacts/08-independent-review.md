<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T84 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T84 — `adminActivateAccount` (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` (Claude Opus 5.5) |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx` | **22 / 22 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2877 / 2877 passed**, 68 files |
| `python3 -I .ai/prompts/frontend/T84/artifacts/07-mutation-harness.py` | **23 / 24 regressions killed**, canary killed, **1 predicted survivor**, **0 broken**, **0 disagreements** |

The named suite, whole suite, type-check, and lint results match the Phase 7 claims exactly. The harness result is equivalent to the Phase 7 claim of **23 / 23 killable regressions killed**: 24 non-canary rows exist, of which 1 is declared a predicted survivor, leaving 23 killable regressions.

T83's named suite was also run as part of the whole suite and remains green, confirming the shared machinery did not change T83's observable behaviour.

## 2 · Claims from Phase 7, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1 | Named 22/22, whole 2877/2877, 68 files, tsc 0, oxlint 0 | Direct runs | **Confirmed.** |
| 1 | Harness: 23/23 regressions killed, 1 predicted survivor (TR-T84-13), canary killed, 0 broken | Independent harness run | **Confirmed.** 23/24 killed; survivor is the predicted row; canary killed; 0 broken; 0 disagreements |
| 2 | TR-T84-10: Kimi's Phase 3 `submit()` reset of in-flight guard killed by interleaving case | Test `:392-411` and harness row 10 | **Confirmed.** `submit()` does not reset `actionInFlight.current`; the double-send interleaving is impossible |
| 2 | Pass 2 rows 21-25 each killed by their targeted case | Harness rows 21-25 outcomes | **Confirmed.** Each targeted COMPLIANCE, generation check, 404, 403, and 500-to-conflict |
| 2 | Shared code: rows 4, 22-25 also fail T83's suite | Harness attribution shows both T83 and T84 suites failing | **Confirmed.** |

## 3 · Source review

### 3.1 `AccountLookup.tsx`

| Decision | Source evidence |
|---|---|
| D1 — `ActionName = 'activate' \| 'delete'`, shared state | Lines 24, 95-101 |
| D2 — Availability: Activate on `PENDING_VERIFICATION`, Delete on non-`DELETED`, order Activate-first | Lines 34-38, 276-277 |
| D3 — Literal calls per action, `parseAs: 'stream'`, 200 body read with `clone().json()` | Lines 214-221 |
| D4 — Per-action catalogue keys in `KEYS` record | Lines 41-56 |
| D5 — One confirmation at a time, one action in flight, both buttons `aria-busy` | Lines 184-190, 282-283, 285 |
| D6/D8 — Outcome in `FocusHolder` inside `StatusRegion`, result cleared on non-200 | Lines 192-202, 249-256 |
| `submit()` does not reset `actionInFlight` ref | Lines 121-128 (sets state but not ref) |

### 3.2 Census updates

| File | Update | Verified |
|---|---|---|
| `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | `POST` row for `features/admin/AccountLookup.tsx`, `reader` / `streams: true` | **Yes**, line 271 |
| `accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | T56 pin: one module, two paths, methods `['DELETE', 'GET', 'POST']` | **Yes**, lines 545-550 |
| `i18n/catalogue.ts` | Ten `admin.activate*` keys, plus Delete's ten keys unchanged | **Yes**, lines 540-561 |

## 4 · Harness row summary

| Row | Description | Expectation | Independent outcome |
|---|---|---|---|
| TR-T84-1 | Canary: Activate never offered | `own` | KILLED/own |
| TR-T84-2 | Activate offered in every state | `own` | KILLED/own |
| TR-T84-3 | Delete offered before Activate | `own` | KILLED/own |
| TR-T84-4 | Activate sends DELETE | `own` | KILLED/own |
| TR-T84-5 | Target is field, not shown account | `own` | KILLED/own |
| TR-T84-6 | No confirmation step | `own` | KILLED/own |
| TR-T84-7 | Cancel does not return focus | `own` | KILLED/own |
| TR-T84-8 | Activate step shows Delete's message | `own` | KILLED/own |
| TR-T84-9 | 409 reported as failure | `own` | KILLED/own |
| TR-T84-10 | Lookup releases in-flight guard | `own` | KILLED/own |
| TR-T84-11 | Only acting button busy | `own` | KILLED/own |
| TR-T84-12 | Press while busy opens step | `own` | KILLED/own |
| TR-T84-13 | Step renders without checking action still offered | `survivor` | SURVIVED (predicted) |
| TR-T84-14 | Activated line says deleted | `own` | KILLED/own |
| TR-T84-15 | Busy line says deleting | `own` | KILLED/own |
| TR-T84-16 | Activate 200 body not read | `own` | KILLED/own |
| TR-T84-17 | Activate transport failure reports nothing | `own` | KILLED/own |
| TR-T84-18 | 409 line is Delete's already deleted | `own` | KILLED/own |
| TR-T84-19 | Confirm does not return focus | `own` | KILLED/own |
| TR-T84-20 | Activate offered on DELETED too | `own` | KILLED/own |
| TR-T84-21 | COMPLIANCE offered the lookup | `own` | KILLED/own |
| TR-T84-22 | No generation check | `own` | KILLED/own |
| TR-T84-23 | 404 reported as failure | `own` | KILLED/own |
| TR-T84-24 | 403 reported as failure | `own` | KILLED/own |
| TR-T84-25 | Other status reported as conflict | `own` | KILLED/own |

## 5 · Notable strengths

1. **TR-T84-10 fix is subtle and correct.** The frozen brief rejected resetting `actionInFlight.current` in `submit()` because it would let a superseded request release the guard of a newer one. The interleaving test (A in flight → lookup B → act on B → A settles → second press on B sends nothing) catches this precisely.
2. **Shared machinery is pinned by both suites.** T84's harness rows 4, 22-25 also fail T83's suite, so the generalisation is regression-tested from both sides.
3. **Literal client calls preserve census accuracy.** A computed `client[method](path)` would be invisible to the client-census regex and T56's method pin. The switch with literal `.POST` and `.DELETE` keeps both scans working.
4. **Activate step replaces Delete step.** Opening Activate while Delete's step is open closes Delete's step, ensuring only one confirmation is visible and focus moves correctly.

## 6 · Limitations honestly recorded

- **TR-T84-13 is a predicted survivor:** the step render re-checks `OFFERED[confirmingAction](account)`. Removing the re-check has no observable effect because every path that changes the shown status also closes the step. Documented as equivalent.
- **Per-case coverage:** 21/22 instances killed by non-canary rows. The one left is the `tasks.md` record, which is a static check and acceptable.
- **OQ-T84-4 (COMPLIANCE's own actions ahead)** remains a design concern for T85-T87, not this task.

## 7 · Conclusion

T84's implementation and test suite are rigorous and fully audited. The generalisation of T83's action machinery is clean, T83's suite remains green, every killable regression is killed, the predicted survivor is well-documented, and the canary proves the instrument is live.

**Recommended verdict: accept the implementation and suite as they stand. No changes are required.**

---

| | |
|---|---|
| **Named suite** | 22 / 22 |
| **Whole suite** | 2877 / 2877 |
| **Harness** | 23 / 24 regressions killed, 1 predicted survivor, canary killed, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
