<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T97 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T97 — `listAuditEvents` (`tasks.md:169`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/admin/adminOperation_listAuditEvents_matchesRoleMatrix.test.tsx` | **47 / 47 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3269 / 3269 passed**, 81 files |

The whole-suite count remains **3269 / 3269**, unchanged from Phase 8.

## 2 · Test suite summary

The named suite is `adminOperation_listAuditEvents_matchesRoleMatrix.test.tsx`:

- **47 vitest tests** across **6 ACs**.
- **43 mutation-harness rows**: 1 canary, 41 killable, 1 predicted equivalent survivor.
- Phase 7/8 harness result: **41 / 42 killed**, canary killed, 0 broken, 0 disagreements (independent run confirmed after an initial transient BROKEN).

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | ADMIN and COMPLIANCE both read on arrival; MERCHANT never reaches admin area; section labelled | 3 | Strong. Single GET per role on arrival; no query; COMPLIANCE retains its own form with no lookup. |
| AC2 | One entry per event in server order; all six fields; optional detail name | 13 | Strong. Timestamp primitive used; raw eventType; localised Succeeded/Failed; account/actor UUIDs or "None"; detail name only for non-empty string; markup escaped; unknown event types shown as sent. |
| AC3 | "Page N of M"; Older/Newer offered by flags; empty page past end | 7 | Strong. First/middle/last pages pinned; flags tested with `first: false, last: false` on page 1 of 1; no events shows "No events." with no list/buttons; past-end page shows "No events." with Newer offered. |
| AC4 | Account filter; UUID validation; blank clears; filter resets page; Enter applies | 9 | Strong. Valid UUID trimmed and sent as `accountUuid` from page 0; four non-UUID shapes refused; blank clears applied filter and refusal; paging keeps the filter; applied filter stated. |
| AC5 | Loading, could-not-load for failures, stale reads, 401 boundary | 10 | Strong. 403/500/transport/202-with-valid-page/array-body/missing-content/bad-booleans/negative-number/bad-totalPages/null-event/bad-id/missing-occurredAt/non-string-eventType/foreign-outcome all fail the whole read; stale success and stale failure ignored; 401 delegated to boundary. |
| AC6 | No `size`/`sort` sent; no key leaks; census/pin updates; `tasks.md` record | 5 | Strong. Asserts no `size` or `sort` on arrival, paging, and filter; key-leak check across loaded/loading/empty/failed/refused/filtered; census and pins updated. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed in prior phases:

| Suspicion | Resolution |
|---|---|
| "No size or sort" passes on an empty request list | Asserts **3** reads first; rows 5 and 6 killed. |
| The query assertions read a URL the client rewrites | Reads `Request.url`'s search, as sent; rows 4, 7, 26 killed. |
| "Not focused on arrival" passes because nothing is ever focused | Same helper asserts focus INSIDE the region after Older; rows 12 and 13 each killed. |
| The flags case passes because the counts agree | `first: false, last: false` on page 1 of 1; row 24 (counts) killed. |
| The fields case passes on whatever order the labels came | Pins label ORDER and the absence of ip/hash/trace. |
| The routed suites stop measuring their own calls | The route answers only `GET /admin/audit`; everything else still reaches `mockFetch`. |
| The moved body spies stop measuring the action's 200 | They start before the action is pressed and still assert never called. |

## 5 · Quality observations

### Strengths

1. **Every query parameter is asserted.** The suite reads `Request.url.searchParams` to verify `page` is only sent when non-zero, `accountUuid` only when applied, and `size`/`sort` are never sent.
2. **Pagination flags are tested independently of counts.** Row 24 specifically uses a page where `first === last === false` while `number + 1 === totalPages`, proving the buttons follow flags.
3. **Staleness is tested for both success and failure.** The Phase 7 disagreement led to a dedicated case where an older transport failure is ignored after a newer page lands.
4. **Validation is exhaustive.** The failure table covers structural page failures and per-event field failures, ensuring `readPage()` rejects the whole page on any bad shape.
5. **COMPLIANCE arrival is explicitly measured.** Unlike earlier admin-only tasks, this suite asserts COMPLIANCE reads on arrival and keeps its ID-only form, matching R27.
6. **L4 compliance is tested.** Row 43 ensures no catalogue string names an account state, even though event types like `account.deleted` are rendered as server data.
7. **Focus behaviour is split correctly.** Arrival does not move focus; user-initiated paging/filtering moves focus to the result line.

### Minor notes (no action required)

1. The 401 case is not killed by a production mutant because the boundary owns it; it is covered by the suite and by boundary tests.
2. The single equivalent harness survivor (TR-T97-9) is a genuine equivalent.
3. Phase 8's initial BROKEN result for TR-T97-11 was not reproducible; the confirming run showed 0 broken.

## 6 · Conclusion

T97's test suite is comprehensive, vacuity-free, and green. The named suite covers every AC; the mutation harness kills every killable regression; the predicted survivor is a genuine equivalent; and the whole suite remains at **3269 / 3269**.

**Recommended verdict: approve the tests for T97.**

---

| | |
|---|---|
| **Named suite** | 47 / 47 |
| **Whole suite** | 3269 / 3269 |
| **Harness** | 41 / 42 killed, 1 equivalent survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
