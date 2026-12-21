<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T129 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T129 — Export is merchant-scoped (`tasks.md:239`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding a file-export form to the invoices screen while keeping the request merchant-agnostic and the live region shared

T129 lets a merchant export their attested transactions for a date range. The form must validate dates, build a request that names no merchant, save the server's file, and announce outcomes in the same live region as the create form. The trickiest parts are the date-to-instant conversion, the file download, and detecting a token change before the response lands without decoding `sub`.

---

## 2 · Findings

### 2.1 · OQ-T129-1 must be locked to option (a): the server-built CSV is saved unchanged

**Issue:** Option (a) keeps the SPA from owning a financial file format. Option (b) would require browser-side CSV escaping and scaled amounts; option (c) is not a file export.

**Severity:** High — behavior decision.

**Evidence:**
- OQ-T129-1: options (a), (b), (c); (a) proposed.
- `payments.yaml:128-179`: `/api/v1/exports/transactions` returns the tax-ready CSV (or JSON) built by the server.
- AC3: "The file is saved with the bytes the server sent."
- Constraint: L7 says amounts are never a `Number`; the server's CSV carries whole base units with a `tokenDecimals` column, which is text, not a JavaScript number.

**Recommended brief amendment:**
> Lock option (a). The form submits `format=csv` and saves `response.blob()` unchanged. Add a catalogue note (`export.amountsNote`) explaining that the CSV contains whole base units alongside `tokenDecimals`. Do not build or parse CSV in the browser.

---

### 2.2 · OQ-T129-2 must be locked to option (a): UTC days

**Issue:** UTC gives the same file for the same dates everywhere. Local days would make support confusing.

**Severity:** Medium — UX decision.

**Evidence:**
- OQ-T129-2: options (a), (b); (a) proposed.
- Constraint: "The last instant is `T23:59:59.999999Z`: both ends are inclusive and Postgres keeps microseconds."

**Recommended brief amendment:**
> Lock option (a). Labels say "UTC" or show dates in ISO form. For input `2026-12-21`, `from` becomes `2026-12-21T00:00:00.000000Z` and `to` becomes `2026-12-21T23:59:59.999999Z`.

---

### 2.3 · Date validation belongs in the form, before any request

**Issue:** Invalid dates and reversed ranges must be refused without a network request. Real-day checking is required (no 30 February).

**Severity:** High — correctness.

**Evidence:**
- AC2: "An invalid date, or from after to, is refused on the form with no request."
- Constraint: "Dates are `YYYY-MM-DD` text, checked to be real days."

**Recommended brief amendment:**
> In `ExportForm`:
> - Accept `YYYY-MM-DD` strings from `<input type="date">`.
> - Validate each by constructing a `Date` from `YYYY-MM-DDT00:00:00Z` and checking the resulting UTC year/month/date matches the input.
> - Validate `from <= to`.
> - If invalid, set `status='invalid'` and call `onStatus('invalid')`; do not call `onSubmit`.

---

### 2.4 · The request must name no merchant

**Issue:** The export endpoint scopes by the bearer. The SPA must not put a merchant id in the URL or query.

**Severity:** High — security/correctness.

**Evidence:**
- AC1: "The request is exactly `GET /api/v1/exports/transactions` with `from`, `to` and `format`, and the tab's bearer. No merchant id or token in the URL."
- L18: the boundary supplies the bearer.

**Recommended brief amendment:**
> Use the generated payments client: `createPaymentsApi(boundary).GET('/api/v1/exports/transactions', { params: { query: { from, to, format: 'csv' } } })`. Assert in tests that the request path is exactly `/api/v1/exports/transactions` and the query contains only `from`, `to`, and `format`.

---

### 2.5 · File download must use a blob object URL, then revoke it

**Issue:** Browsers block programmatic navigation to blobs in some contexts; the safest pattern is an invisible `<a download>` with `URL.createObjectURL`, triggered programmatically, then revoked.

**Severity:** Medium — mechanics.

**Evidence:**
- AC3: "The file is saved with the bytes the server sent, under a name built from the range; the object URL is revoked."
- agents.md: "Nothing else is persisted client-side."

**Recommended brief amendment:**
> On a 200 CSV response:
> 1. Create `URL.createObjectURL(response.blob())`.
> 2. Create an `<a>` element with `href` set to the object URL and `download="transactions_<from>_<to>.csv"`.
> 3. Append, click, remove.
> 4. Call `URL.revokeObjectURL(url)`.
> The filename uses the `YYYY-MM-DD` range, not the server's epoch-based `Content-Disposition` filename.

---

### 2.6 · Outcomes share the one live region

**Issue:** The screen already has a `StatusRegion` used by the list and the create form. Export status lines must join it, not create a second region.

**Severity:** Medium — UX consistency.

**Evidence:**
- AC4: "Outcomes are announced in the screen's one live region: preparing, saved, failed."
- Files to modify: `InvoicesScreen.tsx`: render the form; its lines join the one live region.

**Recommended brief amendment:**
> `ExportForm` reports `ExportStatus = 'idle' | 'invalid' | 'preparing' | 'saved' | 'failed'` upward via `onStatus`. `InvoicesScreen` renders export status lines in the same `StatusRegion` as the create form, after or before the create-form lines. One busy state does not disable the other.

---

### 2.7 · Detecting a token change before the response without decoding `sub`

**Issue:** AC4 says leaving, or another merchant's token arriving before the answer, saves nothing. The T30 guard currently allows `currentSubject()` only in `InvoicesScreen.tsx`. Calling it inside `ExportForm.tsx` would widen the exception.

**Severity:** High — design decision.

**Evidence:**
- Constraint: "`currentSubject()` may only be called from `InvoicesScreen.tsx` (T30's guard). If AC4's token check needs it here, that widens the owner's exception and must be asked. Comparing the token itself on arrival would refuse a same-merchant renewal. Phase 3 is asked for a way that needs neither."

**Recommended brief amendment:**
> Use the **raw token string** as a correlation id:
> - At submit, capture `const tokenAtSubmit = accessToken.current()`.
> - When the response lands, if `accessToken.current() !== tokenAtSubmit`, treat the response as stale: set status to `'failed'` and do **not** create the object URL or save the file.
>
> This requires no `sub` decoding, satisfies AC4 for leaving and for another merchant, and is conservative: a same-merchant renewal also aborts the save. If the owner wants same-merchant renewal to succeed, the exception must be widened to allow `currentSubject()` in `ExportForm`, and `sub` should be compared instead. **Phase 3 recommends the conservative path and asks the owner to confirm.**

---

### 2.8 · The two forms do not block each other

**Issue:** The create form and export form can both be busy at the same time. Neither should disable the other.

**Severity:** Low-Medium — UX.

**Evidence:**
- Constraint: "The export and the create form are separate; one busy does not disable the other."

**Recommended brief amendment:**
> Keep form state local to each component. `InvoiceCreateForm` continues to report `createStatus`; `ExportForm` reports `exportStatus`. `InvoicesScreen` renders both status lines independently.

---

### 2.9 · Existing suites may need count updates

**Issue:** Adding a second form with two date inputs and a submit button may change counts of fields, buttons, or headings in tests that scan the screen.

**Severity:** Low — pin maintenance.

**Evidence:**
- Files to modify: "Existing suites only where a measured count of fields or buttons on the screen moves."

**Recommended brief amendment:**
> After implementation, run the invoice suites and update only the tests whose counts or selectors change because of the new form. Do not loosen any assertion; scope selectors to the create form or export form by label/heading.

---

### 2.10 · Harness in two capped worktrees; REACHED before every absence

**Issue:** Standard constraints.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "Harness in two capped worktrees; REACHED before every absence."

**Recommended brief amendment:**
> Run the mutation harness in two worktrees as in T128. Every test that asserts no file was saved, no request was made, or no line was shown must first assert the positive state (form rendered, submit clicked, status reached).

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T129-1 | Export file source | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| OQ-T129-2 | Whose day | Owner decision at Phase 4; option (a) is proposed and should be locked. |
| AC4 same-merchant renewal | Should a same-merchant renewal abort the save? | The conservative path (abort on any token change) satisfies AC4 without widening T30. The owner must confirm this is acceptable. |

---

## 4 · Conclusion

T129 adds an export form that validates UTC date ranges, asks the server for a CSV, and saves it unchanged. The main design work is locking both open questions to option (a), keeping the request merchant-agnostic, sharing the live region, and handling the token-change guard without widening the T30 exception. The biggest open question is whether same-merchant renewal should abort the export; the conservative path is recommended.

**Recommended verdict:** lock OQ-T129-1 and OQ-T129-2 to option (a), confirm the conservative token-change guard, and proceed. Findings 2.3–2.7 (validation, request, download, region, token guard) are the priority. Findings 2.8–2.10 are mechanical and should be folded in.
