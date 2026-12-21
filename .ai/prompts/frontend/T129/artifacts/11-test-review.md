<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T129 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T129 — Export is merchant-scoped (`tasks.md:239`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/exportRequestScopedToMerchant.test.tsx` | **33 / 33 passed** |
| `vitest run` (key invoice suites incl. T128) | **266 / 266 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3966 / 3966 passed**, 112 files |

## 2 · Test suite summary

The named suite is `src/features/invoices/exportRequestScopedToMerchant.test.tsx`:

- **33 vitest tests** across **5 ACs**.
- **28 mutation-harness rows**: 1 canary, 27 regular (all own to T129).
- Phase 10 reports **28 / 28 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.
- The independent Phase 8 run also reported **28 / 28 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Request names nobody: exact URL, only `from`/`to`/`format`, bearer only difference | 3 | Strong. Asserts query params, empty body, same URL for two merchants, single request while in-flight, second request after first completes. |
| AC2 | Range checked on the form: invalid/malformed dates and reversed range refused | 11 | Very strong. Parameterized over 8 bad date strings in both fields, both-wrong case, reversed range, leap-day/padding acceptance and refusal-clearing. |
| AC3 | File is the server's: bytes unchanged, named by range, URL revoked, note shown | 3 | Strong. BOM + non-UTF8 byte preserved, object URL create/click/revoke sequence, no `<a>` left, note text present. |
| AC4 | Outcomes announced; failures recoverable; 401 to boundary; token/unmount guards; create form free | 15 | Very strong. Busy/saved transition, 9 failure/recovery cases, refusal clears outcome, 401 boundary message, another merchant token aborts, unmount aborts, create button not busy/disabled. |
| AC5 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Nothing saved" passes because the save is never caught | AC3 catches the saved blob; rows 17–20 make each failure case catch a file. |
| A bad date is refused for its order, not its shape | The refusal's exact words are asserted; row 27 shows the wrong ones. |
| The late answers never landed | Rows 19 and 20 save the file after a held response / token swap. |
| The 401 case passes on any failure | Row 26 fails it alone at the session-ended line. |
| jsdom's fake save hides a real one that fails | The same `save()` implementation was verified in real Chrome (06 §3). |

## 5 · Quality observations

### Strengths

1. **REACHED before every absence.** Cases that assert nothing was saved first assert the request was made or the export was preparing.
2. **Parameterized shape and order refusals.** 8 bad date strings × both fields, plus both-wrong and reversed-range cases, share the same refusal assertions.
3. **Strict content-type gating.** AC4 covers `200` responses with JSON, HTML, missing, and wrong CSV-like types, all failing as expected.
4. **Status-code coverage.** 400, 403, 500, 201, and network failure are all tested for "failed, recoverable."
5. **Token-change guard tested.** The held-response case swaps the token to another merchant and asserts the file is not saved.
6. **Unmount guard tested.** The screen is removed while the export is in flight; the response that arrives after unmount saves nothing.
7. **Create-form independence.** A dedicated case asserts the create button is neither busy nor disabled while an export is preparing.
8. **Object URL lifecycle.** The suite asserts create → click → revoke in order, even when the browser's click throws.
9. **No leaked anchor.** The saved-file case asserts no `<a download>` remains in the DOM.
10. **401 reaches the boundary.** The session-ended message is asserted, and no save steps occur.
11. **Note text pinned.** The form's base-unit explanation is asserted to contain the expected wording.

### Minor notes

1. Row 25 in the harness kills because the create button is missing, not because its `aria-busy` check fails. The behavior is still covered by the dedicated create-form case.
2. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T129's test suite is comprehensive and vacuity-free. It validates merchant-agnostic export requests, date validation, unchanged CSV saves, outcome announcements, token/unmount guards, and form independence. The mutation harness killed every regression in both the self-review and the independent Phase 8 run, and the whole suite remains at **3966 / 3966**.

**Recommended verdict: approve the tests for T129.**

---

| | |
|---|---|
| **Named suite** | 33 / 33 |
| **Whole suite** | 3966 / 3966 |
| **Harness (Phase 10 reported / Phase 8 independent)** | 28 / 28 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
