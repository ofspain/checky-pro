<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T129 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T129 — Export is merchant-scoped (`tasks.md:239`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-deviation.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/exportRequestScopedToMerchant.test.tsx` | **33 / 33 passed** |
| `vitest run` (key invoice suites incl. T128) | **257 / 257 passed** |
| `vitest run` (all suites) | **111 files, 3949 / 3949 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `python3 -I .ai/prompts/frontend/T129/artifacts/07-mutation-harness.py` | **28 / 28 regressions killed**, canary killed, no survivors, no broken, no disagreements |

## 2 · What the implementation does

T129 adds a merchant-scoped transaction-export form to the invoices screen. The form collects two UTC dates, validates them, requests `GET /api/v1/exports/transactions?from=...&to=...&format=csv`, and saves the returned CSV bytes unchanged.

### Production changes

- **`frontend/src/features/invoices/ExportForm.tsx`** (new):
  - Two `TextField` inputs labelled as UTC `YYYY-MM-DD`.
  - `isDay()` checks shape and real-calendar round-trip; `from > to` marks the `to` field.
  - On submit, captures `accessToken.current()` (the raw token string) before calling the generated payments API with `parseAs: 'blob'`.
  - On response, checks `response.status === 200` and `content-type` matches `text/csv`.
  - Compares the current raw token with the captured one; any change aborts the save (D6).
  - Uses `useEffect` cleanup to set `left.current = true` so a response after unmount does nothing.
  - Saves via `URL.createObjectURL`, invisible `<a download>`, and revokes the URL in a `finally`.
  - Reports `ExportStatus` (`preparing` | `saved` | `failed` | `null`) upward.

- **`frontend/src/features/invoices/InvoicesScreen.tsx`**:
  - Imports and renders `ExportForm` after `InvoiceCreateForm`.
  - Adds `exportStatus` state and renders the export status line in the same `StatusRegion` as the create form and list states.

- **`frontend/src/i18n/catalogue.ts`**:
  - Adds `export.*` keys for note, labels, submit, preparing/saved/failed, and invalid/order messages.

- **`spec/frontend/tasks.md`**:
  - Records T129 as completed and names the `exportRequestScopedToMerchant` suite.

### Test changes

- **`frontend/src/features/invoices/exportRequestScopedToMerchant.test.tsx`** (new): 33 tests covering AC1–AC5.
- No existing invoice suites were changed; the new form did not move any measured field/button counts.

## 3 · Test manifest

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Request names nobody: exact URL, only `from`/`to`/`format`, bearer only difference | 3 | Strong. Asserts query params, empty body, same URL for two merchants, single request while in-flight, second request after first completes. |
| AC2 | Range checked on the form: invalid/malformed dates and reversed range refused | 11 | Very strong. Parameterized over 8 bad date strings in both fields, both-wrong case, reversed range, leap-day/padding acceptance and refusal-clearing. |
| AC3 | File is the server's: bytes unchanged, named by range, URL revoked, note shown | 3 | Strong. BOM + non-UTF8 byte preserved, object URL create/click/revoke sequence, no `<a>` left, note text present. |
| AC4 | Outcomes announced; failures recoverable; 401 to boundary; token/unmount guards; create form free | 15 | Very strong. Busy/saved transition, 9 failure/recovery cases, refusal clears outcome, 401 boundary message, another merchant token aborts, unmount aborts, create button not busy/disabled. |
| AC5 | `tasks.md` record | 1 | Structural check. |

**Total: 33 tests.**

## 4 · Harness review (independent run)

### 4.1 Result

- **28 / 28 regular rows killed**, all own.
- **Canary killed**, scored apart.
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression coverage by area

| Area | Rows | Verdict |
|---|---|---|
| Request built and sent | TR-T129-1, 2, 4, 5, 6, 7 | All killed |
| Date range / UTC instant construction | TR-T129-3, 8, 9, 10, 11, 27, 28 | All killed |
| Field focus / error messages | TR-T129-12, 27, 28 | All killed |
| Blob handling / object URL lifecycle | TR-T129-13, 14, 15, 16 | All killed |
| Content-type / status gating | TR-T129-17, 18 | All killed |
| Merchant-scoping by bearer / token change | TR-T129-19 | Killed |
| Unmount guard | TR-T129-20 | Killed |
| Outcome announcement | TR-T129-21, 22, 23 | All killed |
| Note text | TR-T129-24 | Killed |
| Create form independence | TR-T129-25, 29 | All killed |
| 401 boundary | TR-T129-26 | Killed |

## 5 · Notable implementation strengths

1. **Request names no merchant.** The URL is identical for two merchants; only the `Authorization` header differs.
2. **Strict response gating.** Only `200` with `content-type` matching `text/csv` is saved; any other status or type reports failed.
3. **Bytes preserved unchanged.** The harness's BOM + non-UTF8 byte array passes through `parseAs: 'blob'` and the object URL unchanged.
4. **Object URL lifecycle is safe.** Created, used, and revoked in a `finally`, even if the browser's `click()` throws.
5. **No leaked `<a>` element.** The temporary anchor is removed immediately after clicking.
6. **Token guard without decoding `sub`.** Capturing the raw token string at submit and comparing at response satisfies AC4 without widening T30's token-decoder guard.
7. **Unmount guard.** The `left` ref prevents saving a file after the screen has been removed.
8. **Shared live region.** Export status joins the same `StatusRegion` used by the list and create form.
9. **Forms remain independent.** The export's `aria-busy` state does not affect the create form's button.
10. **Date validation is thorough.** Shape regex plus `Date` round-trip catches invalid months/days and malformed strings; `from > to` gets its own message on the `to` field.
11. **Note explains base units.** The form tells the merchant the CSV contains whole base units and names the scaling column.

## 6 · Deviations and notes from the self-review

### 6.1 · D4 deviation — 401 branch removed

The frozen brief (D4) called for a special 401 path. The implementation instead lets 401 fall through the generic error handler; the session boundary still takes the screen because the payments client's interceptor triggers renewal, which always rejects today (FU-T129-1). The test asserts the boundary's "session ended" message appears and nothing is saved. This deviation is acceptable given the current renewal architecture, but it should be revisited when renewal is implemented.

### 6.2 · D6 cost — same-merchant renewal aborts the save

Because the guard compares raw token strings, any token renewal (even for the same merchant) aborts the export. The brief explicitly records this cost and flags it as FU-T129-1.

### 6.3 · Row 25 harness note

Row 25 (`the create form goes while an export is out`) kills its case because the create button is missing, not through its `aria-busy` check. The independent test suite directly asserts the create button is neither busy nor disabled while the export is preparing, so the behavior is covered; the harness row just happens to fail on a different assertion.

### 6.4 · CSV injection

Not handled because the server writes the file and none of its columns contain user-supplied text. All columns are UUIDs, chain ids, hashes, addresses, numbers, dates, or server URIs.

### 6.5 · Not verified in this review

- Live endpoint behavior in a real browser.
- Safari/Firefox object-URL revocation timing after an immediate revoke.

## 7 · Conclusion

T129 correctly implements the merchant-scoped export form. Dates are validated on the form, the request names no merchant, the server's CSV is saved unchanged with a range-based filename, object URLs are revoked, outcomes share the screen's live region, and the token-change guard prevents saving when the tab's token has changed. The independent mutation harness killed every regression, and the whole suite remains green.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 33 / 33 |
| **Whole suite** | 3949 / 3949 |
| **Harness (independent run)** | 28 / 28 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
