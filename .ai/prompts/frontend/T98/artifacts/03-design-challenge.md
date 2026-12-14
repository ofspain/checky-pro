<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T98 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T98 — Invoice list states (`tasks.md:194`, R31) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: the first payments surface must establish patterns that later invoice tasks inherit

T98 is the first Phase 1b task. It introduces a new generated payments client, a new MERCHANT-gated route, a banner link, and the amount-scaling module that later tasks (T100–T104 and especially T131–T133) will depend on. The brief is mostly solid, but OQ-T98-1 and OQ-T98-2 need sharper definition, and several edge cases around the amount algorithm, reference handling, and role gating are still implicit.

---

## 2 · Findings

### 2.1 · OQ-T98-1: building amount scaling in T98 duplicates T131–T133 and leaves the algorithm underspecified

**Issue:** The brief proposes that T98 builds `features/invoices/amount.ts` because agents.md treats an unscaled display as a defect. However, `tasks.md` commissions `invoiceAmountRenderedAsDecimalStringOnly` (T131), `underpaymentDiscrepancyShown` (T132), and `overpaymentDiscrepancyShown` (T133) as later tasks that verify scaling as their own subject. Building it here risks creating a module that T131–T133 must either re-test, replace, or extend inconsistently. Additionally, the algorithm is only described by four examples; edge cases (leading zeros, zero amount, `tokenDecimals` 0, fractional part that is all zeros, very large whole part) are not defined.

**Severity:** Medium-High — architecture/duplication risk and precision gap.

**Evidence:**
- AC4: examples `"1500000"/6 → "1.5"`, `"42"/0 → "42"`, `"1"/6 → "0.000001"`, "a 30-digit amount exact".
- `agents.md`: amounts never a JS `Number`; display scales base unit by token decimals with string or bigint shifting.
- `tasks.md` named tests: `invoiceAmountRenderedAsDecimalStringOnly` (T131), `underpaymentDiscrepancyShown` (T132), `overpaymentDiscrepancyShown` (T133).

**Recommended brief amendment:**
> Either (a) move scaling ownership to T131 and have T98 show the raw base unit with a clear TODO, or (b) confirm that T98 owns the canonical `amount.ts` and T131–T133 only consume it. If (b), specify the exact string algorithm:
> - `tokenDecimals === 0`: amount as-is.
> - `amount.length <= tokenDecimals`: pad left with zeros to length `tokenDecimals + 1`, insert `.` at position `amount.length` from the right, trim trailing zeros and trailing point.
> - `amount.length > tokenDecimals`: insert `.` `tokenDecimals` places from the right, trim trailing zeros and trailing point.
> - Leading zeros in the input are preserved until the insertion step, then the whole part is normalized to have no leading zeros except a single `0` before the point.
> - `amount === "0"` displays as `"0"` regardless of decimals.
> - No `Number`, `parseInt`, `parseFloat`, or arithmetic operators on the amount string.

---

### 2.2 · OQ-T98-2: showing token by contract address and chain by raw value is hostile to merchants

**Issue:** OQ-T98-2 proposes displaying `tokenContractAddress` (a long hex string) and `chain` (`ETHEREUM`/`TRON`) because the contract carries no symbol. This satisfies the contract but creates a poor merchant experience and accessibility problems: a 40-character hex address is hard to read, hard to audit, and will wrap unpredictably in the list. The decision is acceptable only if explicitly acknowledged as following the contract, but the brief should at least consider a fallback (e.g., truncating the middle of the address with an ellipsis, or showing the first/last few characters).

**Severity:** Low-Medium — UX/copy policy.

**Evidence:**
- OQ-T98-2: "Token shown by contract address, chain by its contract value".
- `payments.yaml`: `tokenContractAddress` is a plain string with no symbol field; `chain` is string (create enum is `ETHEREUM`, `TRON` but response leaves it open).

**Recommended brief amendment:**
> State explicitly that `tokenContractAddress` and `chain` are rendered as plain text exactly as received, with no truncation, symbol lookup, or catalogue mapping. If truncation is desired, make it an owner decision and add an AC. Add a test with a long contract address asserting it renders literally and that markup in either value is escaped.

---

### 2.3 · Reference handling for empty string is ambiguous

**Issue:** AC2 says Reference is shown or reads "None". OQ-T98-4 says `reference` is a string or null. The brief does not say whether an empty string reference should display as empty or as "None". Both are valid strings; displaying an empty row is confusing.

**Severity:** Low — edge-case ambiguity.

**Evidence:**
- AC2: "Reference (or 'None')".
- OQ-T98-4: `reference` a string or null.
- `payments.yaml`: `reference` nullable string, maxLength 140.

**Recommended brief amendment:**
> Define: render "None" when `reference` is null or an empty string; otherwise render the string as given. Add a test case for `reference: ""`.

---

### 2.4 · State labels need catalogue keys, but the constraint on "pending" must be preserved

**Issue:** AC3 lists the six state labels: Open, Paid, Underpaid, Overpaid, Expired, On hold. These are UI copy and must come from catalogue keys. The constraint says no catalogue word for an invoice state says "pending". The label "On hold" for `HELD` does not violate this, but the key name must not contain "pending" either (e.g., `invoices.stateHeld`, not `invoices.statePending`).

**Severity:** Low — copy/localisation.

**Evidence:**
- AC3 and brief constraint: "`HELD` reads 'On hold'; no catalogue word for an invoice state says 'pending'".
- L11: catalogue-only strings.

**Recommended brief amendment:**
> Add catalogue keys `invoices.stateOpen`, `invoices.statePaid`, `invoices.stateUnderpaid`, `invoices.stateOverpaid`, `invoices.stateExpired`, `invoices.stateHeld` mapping to the six labels. Add a test asserting `HELD` renders "On hold" and no key name or value contains "pending".

---

### 2.5 · The MERCHANT route guard and banner link need explicit patterns

**Issue:** The brief says create an `InvoicesRoute` gate like `AdminRoute` and a banner link for MERCHANT only. It does not specify where non-MERCHANT users are redirected, whether the link is visible to MERCHANT+ADMIN, or whether the route constant is exported for tests.

**Severity:** Low — implementation detail.

**Evidence:**
- AC1: "/app/invoices renders an 'Invoices' screen for MERCHANT ... any other role is sent to home".
- Brief: "`auth/roles.ts` (a MERCHANT check)".
- `routes.tsx`: `'invoices'` already appears in `AUTHENTICATED_ROUTE_PATHS` but is not exported as a constant.

**Recommended brief amendment:**
> Define:
> - `INVOICES_PATH = 'invoices'` exported from `routes.tsx`.
> - `InvoicesRoute` checks `hasRole(currentRoles(), 'MERCHANT')`; if false, renders `<Navigate to={HOME_PATH} replace />`.
> - The banner link is shown when `hasRole(currentRoles(), 'MERCHANT')` is true, including MERCHANT+ADMIN.
> - Add `canSeeInvoices(roles)` helper to `roles.ts` if the layout needs it.

---

### 2.6 · The "blocked on Q2" note in the task statement conflicts with proceeding

**Issue:** The task statement verbatim says "Blocked on Q2." The brief treats nothing as blocking. If Q2 was a real blocker, the brief should explain why it is now unblocked; otherwise the task should remain blocked.

**Severity:** Low — process clarity.

**Evidence:**
- Prompt task statement: "**Invoice list states.** ... Blocked on Q2."
- Brief: "Nothing blocks."

**Recommended brief amendment:**
> Record the resolution of Q2 (e.g., "Q2 answered: MERCHANT role exists and the payments client can be generated from `payments.yaml`"). If Q2 is not resolved, do not freeze the brief.

---

### 2.7 · Validation of `amount` and `tokenDecimals` needs exact rules

**Issue:** OQ-T98-4 says `amount` matches `^[0-9]+$` and `tokenDecimals` is an integer 0-255. It does not say what to do if the server sends an amount with leading zeros, an amount of `"0"`, or a `tokenDecimals` value outside 0-255. The reader should fail the whole list on invalid values (consistent with prior readers), but the boundary between valid and invalid must be explicit.

**Severity:** Low — precision gap.

**Evidence:**
- OQ-T98-4 validation rules.
- `payments.yaml`: `InvoiceResponse.amount` has no pattern; `tokenDecimals` is integer with no explicit min/max.

**Recommended brief amendment:**
> Define:
> - `amount` is valid only if it matches `^[0-9]+$`.
> - `tokenDecimals` is valid only if it is an integer in `[0, 255]`.
> - Any item failing either check fails the whole read.
> - Add test cases for `amount: "0"`, `amount: "007500000"` (leading zeros, displays as `7.5` with 6 decimals), `tokenDecimals: 256`, and negative decimals.

---

### 2.8 · The payments client boundary wrapper must match auth client middleware order

**Issue:** The brief says `frontend/src/api/client.ts` gets `createPaymentsApi` with "the same middleware order" as `createAuthApi`. The exact middleware order and the base URL derivation need to be explicit so the wrapper is consistent with the auth client.

**Severity:** Low — implementation detail.

**Evidence:**
- Brief: "`frontend/src/api/client.ts` (`createPaymentsApi`, the same middleware order)".
- `frontend/src/api/client.ts`: currently only `createAuthApi`.

**Recommended brief amendment:**
> State the middleware order (e.g., baseUrl, accept JSON, bearer token, session boundary) and that `createPaymentsApi` uses the same `tabSessionBoundary` for 401 handling as `createAuthApi`.

---

### 2.9 · Census and pin updates need exact targets

**Issue:** The brief lists censuses generally but does not name the tests. T98 will likely break:
- `generatedClientCompiles.test.ts` (needs to reproduce `payments.ts` script text).
- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` (needs `GET /api/v1/invoices` reader row).
- Any route-resolution test that pins authenticated routes.
- Any banner-link test that pins navigation items.
- Any screen-count test that counts authenticated screens.

**Severity:** Low — mechanics, but high blast radius.

**Evidence:**
- Brief "Files to Modify": censuses as their failures name them.

**Recommended brief amendment:**
> List the expected census updates:
> - `generatedClientCompiles.test.ts`: add the `payments.ts` generation command text.
> - `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`: add `GET /api/v1/invoices` reader row for `InvoicesScreen.tsx`.
> - Route-resolution tests: add `/app/invoices` to the authenticated set.
> - Banner/navigation tests: add "Invoices" link for MERCHANT.
> - Role tests: add MERCHANT role assertions.

---

### 2.10 · Empty list vs invalid body must be distinguishable

**Issue:** AC5 says a "No invoices yet." line for empty list and a could-not-load line for invalid body. The brief does not clarify how the component distinguishes a valid `[]` response from an invalid non-array response. The reader should return an empty array for a valid `[]` and `null` for invalid shapes.

**Severity:** Low — safety.

**Evidence:**
- AC5: "Loading, could-not-load ... and 'No invoices yet.' lines".
- OQ-T98-4: body is an array.

**Recommended brief amendment:**
> Define: `readInvoices()` returns `[]` for a valid empty array and `null` for any non-array or invalid item. The component renders "No invoices yet." only for a valid empty array; invalid body renders the could-not-load line.

---

### 2.11 · The invoice list's live region behaviour should be explicit

**Issue:** AC5 mentions loading and could-not-load lines. The brief does not say whether the list is wrapped in a `StatusRegion`, whether the result count is announced, or how focus behaves on arrival.

**Severity:** Low — a11y detail.

**Evidence:**
- L11: live regions for async results.
- Prior tasks (T94–T97) use `StatusRegion` for async results.

**Recommended brief amendment:**
> State: the loading line, could-not-load line, and "No invoices yet." line live inside a `StatusRegion`. Focus on arrival goes to the screen heading, not the list.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T98-1 | Scaling ownership and exact algorithm | Risk of duplication with T131–T133; algorithm underspecified. |
| OQ-T98-2 | Token/chain display format | UX/accessibility concern; contract has no symbol. |
| FU-T98-1 | Backend accepts `tokenDecimals` 255 and fractional amount is 503 | Backend follow-up, not SPA-blocking. |

---

## 4 · Conclusion

T98 is a foundational task: it establishes the payments client, MERCHANT gating, and amount scaling. The brief is directionally correct, but OQ-T98-1 needs to be resolved to avoid conflicting with T131–T133, and the amount algorithm needs to be fully specified before implementation. OQ-T98-2 is acceptable if explicitly acknowledged. The remaining findings are precision gaps that should be folded into the frozen brief.

**Recommended verdict:** do not freeze the brief until OQ-T98-1 is resolved (scaling ownership and exact algorithm) and finding 2.3 (empty reference) is clarified. Once those are resolved, the brief can be frozen with findings 2.4–2.11 folded in as explicit constraints.
