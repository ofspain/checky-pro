<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T128 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T128 — History is merchant-scoped (`tasks.md:238`; R36) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding a client-side owner check to the invoice list without turning the SPA into the access-control authority

T128 requires the invoice list to show only the signed-in merchant's rows. The server already scopes the response; this task adds a second line in the SPA that fails the whole read if a foreign row appears. The challenge is reading the token's `sub` through the existing decoder, threading the expected owner into `readInvoices`, and updating the existing list fixtures so their `merchantAccountUuid` matches the token's subject.

---

## 2 · Findings

### 2.1 · OQ-T128-1 must be locked to option (a): the SPA checks each row's owner and fails the whole read on a mismatch

**Issue:** Option (a) makes R36 true of the SPA and gives the named suite an observable outcome. Option (b) leaves scoping to the server alone. Option (c) would mask a serious server fault.

**Severity:** High — behavior decision.

**Evidence:**
- OQ-T128-1: options (a), (b), (c); (a) proposed.
- AC2: "A foreign row is never shown. One such row fails the whole read: 'failed' line, no list."
- Locked decision: "The server is the authority on access. Anything the SPA checks is a second line, never a replacement."

**Recommended brief amendment:**
> Lock option (a). `readInvoices` takes the expected owner and returns `null` if any row's `merchantAccountUuid` is missing, non-string, or not equal to the expected owner. The screen renders `invoices.failed` and no list.

---

### 2.2 · The token's `sub` must be read through the existing decoder pattern

**Issue:** The SPA already decodes the access token in `auth/roles.ts`. Adding a second decoder would duplicate the base64/JWT logic and risk divergent handling.

**Severity:** High — architecture.

**Evidence:**
- Brief "Files to Modify": `auth/roles.ts`, or a sibling: read `sub` through the **existing** token decoder rather than a second one.
- `auth/roles.ts:21` notes it is "The second module in the tree that decodes a token."

**Recommended brief amendment:**
> Add a `currentSubject(): string | null` helper in `auth/roles.ts` that follows the same pattern as `currentRoles()`: reads `accessToken.current()`, splits the JWT, decodes the payload, and returns `sub` only if it is a string. No signature verification. No caching.

---

### 2.3 · `readInvoices` must receive the expected owner and validate `merchantAccountUuid`

**Issue:** The current `readInvoices` does not know the signed-in subject. It must compare each row's owner at parse time.

**Severity:** High — mechanics.

**Evidence:**
- Brief "Files to Modify": `InvoicesScreen.tsx`: `readInvoices` takes the expected owner.
- AC1: "Every row whose `merchantAccountUuid` equals the token's `sub` is listed, in the server's order."
- AC2: "A foreign row is never shown... and for a token whose `sub` cannot be read."

**Recommended brief amendment:**
> Change the signature to `readInvoices(data: unknown, expectedOwner: string): Invoice[] | null`. Add `merchantAccountUuid: string` to the `Invoice` type and require it in parsing. After validating `merchantAccountUuid` is a string, assert `merchantAccountUuid === expectedOwner`; otherwise return `null`. The screen calls `readInvoices(data, currentSubject() ?? '')` inside the response callback; if `currentSubject()` is null, every row fails and the read fails.

---

### 2.4 · The owner must be read when the response is read, not at render or module scope

**Issue:** A renewal mid-read could change the token. The check must use the token held at the moment the response is handled.

**Severity:** Medium — correctness.

**Evidence:**
- Constraint: "Compare against the token held when the response is read. A renewal mid-read keeps the same `sub`."

**Recommended brief amendment:**
> Inside the `.GET('/api/v1/invoices').then(...)` callback, call `currentSubject()` and pass it to `readInvoices`. Do not read the subject at module scope or inside `useEffect` before the request resolves.

---

### 2.5 · Existing list fixtures must use a merchant UUID that matches the token's `sub`

**Issue:** Many existing invoice test fixtures use arbitrary UUIDs for `merchantAccountUuid` while the test token's `sub` is `'the-subject'`. Under the new check, those list rows would fail.

**Severity:** High — pin maintenance.

**Evidence:**
- Brief "Files to Modify": "Fixtures in the five invoice suites that render the list, where `sub` is `the-subject` and the row's owner is a UUID. Measure the exact set; loosen no assertion."
- Fixtures in `invoiceListShowsStatesAndDecimalStringAmounts.test.tsx`, `invoiceAmountRenderedAsDecimalStringOnly.test.tsx`, `invoiceDetailOpensFromList.test.tsx`, `expiredInvoiceShownAsExpired.test.tsx`, `underpaymentDiscrepancyShown.test.tsx`, etc., contain `merchantAccountUuid` values.

**Recommended brief amendment:**
> Define a single merchant UUID constant (e.g., `MERCHANT_UUID`) and use it both as the `sub` in `tokenFor(MERCHANT_UUID)` and as `merchantAccountUuid` in every list fixture. Update only the suites that render the list; do not loosen any assertion. Suites that test detail/receipt screens and never render the list are out of scope.

---

### 2.6 · The request must still name no merchant

**Issue:** AC3 restates T98 AC1. No query parameter or path segment should carry a merchant id.

**Severity:** Low — guard.

**Evidence:**
- AC3: "The request names no merchant: no query, no merchant id in the URL."

**Recommended brief amendment:**
> Leave the `GET /api/v1/invoices` call unchanged. The named suite should assert the request path is exactly `/api/v1/invoices` with no query string and no merchant identifier.

---

### 2.7 · A second merchant in the same tab sees only their own list

**Issue:** AC4 requires that changing the signed-in merchant (via token) and re-reading the list shows only the new merchant's rows, with nothing of the first merchant's left.

**Severity:** Medium — correctness.

**Evidence:**
- AC4: "A second merchant in the same tab sees only their own list, with nothing of the first merchant's left."

**Recommended brief amendment:**
> In the new test, render the list for merchant A, change `accessToken` to merchant B, trigger a re-read (e.g., by simulating the create-success path or re-mounting), and assert the list contains only B's rows. Because the screen reads `currentSubject()` on each response, no stale A rows should remain.

---

### 2.8 · Failure copy stays generic

**Issue:** The SPA must not leak why the read failed.

**Severity:** Low — UX/security.

**Evidence:**
- Constraint: "The failure says nothing about why (the existing 'failed' line)."

**Recommended brief amendment:**
> On owner mismatch, `readInvoices` returns `null`, and the screen renders `invoices.failed`. Do not add a new key for "foreign row."

---

### 2.9 · The named suite must exercise one bad row, missing owner, non-string owner, and unreadable sub

**Issue:** AC2 lists four failure causes: foreign row, missing `merchantAccountUuid`, non-string value, and unreadable `sub`.

**Severity:** Medium — coverage.

**Evidence:**
- AC2: "The same holds for a missing or non-string `merchantAccountUuid`, and for a token whose `sub` cannot be read."

**Recommended brief amendment:**
> In `merchantSeesOnlyOwnHistory.test.tsx`, add cases for:
> - a list with one matching row and one foreign row → failed, no list;
> - a row missing `merchantAccountUuid` → failed;
> - a row whose `merchantAccountUuid` is a number → failed;
> - a malformed token (so `currentSubject()` returns null) with matching rows → failed.

---

### 2.10 · REACHED before every absence

**Issue:** Standard vacuity guard.

**Severity:** Low — consistency.

**Evidence:**
- Constraint: "REACHED before every absence."

**Recommended brief amendment:**
> For every assertion that a foreign row is not shown, first assert the matching row would have been shown in the success case. For the empty/failed line, assert the region rendered.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T128-1 | Should the SPA check row ownership | Owner decision at Phase 4; option (a) is proposed and should be locked. |

---

## 4 · Conclusion

T128 adds a defensive client-side owner check to the invoice list. The key decisions are locking OQ-T128-1 to option (a), reusing the existing token decoder, passing the expected owner into `readInvoices`, and updating existing list fixtures to use a matching merchant UUID. The biggest risks are duplicating the JWT decoder, reading the subject at the wrong time, and accidentally loosening assertions in older suites.

**Recommended verdict:** lock OQ-T128-1 to option (a) and proceed. Findings 2.2–2.5 (decoder, readInvoices signature, token-read timing, fixture updates) are the priority. Findings 2.6–2.10 are lower priority but should be folded in.
