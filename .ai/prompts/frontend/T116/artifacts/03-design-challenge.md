<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T116 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T116 — Receipt not cached (`tasks.md:217`, R34, R57) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: proving the receipt never persists in the browser without retesting the service worker policy

T116 is a **test-only task**. It must show that the signed receipt and its status read are not cached by the service worker and that the invoice feature code never writes the receipt to any client storage. The challenge is doing this by citation and targeted spies rather than by restating T11's comprehensive service-worker policy suite.

---

## 2 · Findings

### 2.1 · AC1 should cite T11's receipt row, not re-prove NetworkOnly

**Issue:** T11 already proves that `/api/v1/receipts/{uuid}` and `/api/v1/invoices/{uuid}/payments` are NetworkOnly (via the `/api` prefix default-deny). T116 should cite that row rather than duplicate the Workbox/strategy assertions.

**Severity:** Medium — scope/test duplication.

**Evidence:**
- Brief constraint: "Cite T11's receipt row, and do not restate it."
- T11's `serviceWorkerNeverCachesApiResponses.test.ts:172` includes `['receipt', '/api/v1/receipts/0b7f6a9e-1c2d-4e5f-8a9b-0c1d2e3f4a5b']`.

**Recommended brief amendment:**
> Define AC1 verification:
> - Read `src/pwa/serviceWorkerNeverCachesApiResponses.test.ts` at test time.
> - Assert the file contains a row naming `"receipt"` with a path starting with `/api/v1/receipts/`.
> - Import `isNetworkOnlyRequest` from `src/pwa/apiRequestPolicy.ts` and assert both `GET /api/v1/receipts/{uuid}` and `GET /api/v1/invoices/{uuid}/payments` URLs are network-only.
> - Do not assert Workbox strategy internals; that is T11's responsibility.

---

### 2.2 · Runtime storage spies must be installed before render

**Issue:** AC2 requires spying on `Storage.prototype.setItem`, `caches.open`, and `indexedDB.open` while rendering the receipt. The token suite measured that a late spy sees nothing and passes for the wrong reason. The spies must be in place before `render()`.

**Severity:** High — correctness of the negative assertion.

**Evidence:**
- Constraint: "The spies are installed before render (the token suite measured a late spy seeing nothing)."
- AC2: "across the attested receipt, the held receipt, and the path from the invoice detail through the link, these are never called."

**Recommended brief amendment:**
> Define the spy setup:
> - In `beforeEach`, stub `globalThis.caches` and `globalThis.indexedDB` with `vi.fn()` (jsdom provides neither).
> - Spy on `Storage.prototype.setItem` with `vi.spyOn(Storage.prototype, 'setItem')` before any render.
> - For each scenario (attested receipt, held receipt, invoice-detail link), render, settle, assert signature is visible (REACHED), then assert:
>   - `Storage.prototype.setItem` was not called;
>   - `caches.open` was not called;
>   - `indexedDB.open` was not called.
> - Finally assert `localStorage` and `sessionStorage` contain no receipt substring (e.g., the signature).

---

### 2.3 · `caches` and `indexedDB` stubs must be asserted reachable

**Issue:** Because jsdom lacks these APIs, a missing stub would mean the code cannot call them. The test must prove the stubs are actually present so that "not called" is meaningful.

**Severity:** Medium — vacuity guard.

**Evidence:**
- Constraint: "jsdom has no `caches` and no `indexedDB`, so both are stubbed with spies, and the stubs are asserted reachable."

**Recommended brief amendment:**
> Add a setup test or assertion:
> - `expect(typeof (globalThis as any).caches.open).toBe('function')` after stubbing.
> - `expect(typeof (globalThis as any).indexedDB.open).toBe('function')` after stubbing.
> This proves the spy was successfully injected into the global object.

---

### 2.4 · The source scan must exclude test files

**Issue:** AC3 scans every file under `features/invoices/` for storage API names. The new test file itself will contain those names as regex literals and string values. If the scan includes `.test.tsx` files, it will fail.

**Severity:** High — implementation feasibility.

**Evidence:**
- AC3: "no module under `features/invoices/` names `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `cookieStore` or `document.cookie`, comments stripped."
- The test file must reference these APIs to write the assertions.

**Recommended brief amendment:**
> Clarify: the scan covers production modules only — files matching `features/invoices/**/*.ts(x)` that do **not** end with `.test.ts` or `.test.tsx`. The scan must still read every production file.

---

### 2.5 · The source scan must be probed with a sentinel

**Issue:** A scan that silently reads zero files or strips everything would pass vacuously. The brief requires a sentinel.

**Severity:** Medium — vacuity guard.

**Evidence:**
- Constraint: "The scan: ... is probed with a sentinel; ... reads every file under the folder."

**Recommended brief amendment:**
> Include a sentinel file or sentinel string in a known production module that the scan is guaranteed to see. For example, add a comment `// T116-sentinel: features/invoices/ReceiptScreen.tsx` to `ReceiptScreen.tsx` during implementation, or probe by asserting the scan encounters at least one known existing string (e.g., `export function ReceiptScreen`).

---

### 2.6 · The scan should strip comments but preserve string literals

**Issue:** The scan must detect actual API usage, not mentions in comments. However, it must still catch API names inside string literals used for feature detection or keys.

**Severity:** Low — correctness.

**Evidence:**
- Constraint: "strips comments."

**Recommended brief amendment:**
> Use a comment stripper that removes `//` and `/* */` blocks, then run the regex for storage API names. Do not strip string literals; a literal like `"localStorage"` may indicate feature detection.

---

### 2.7 · The invoice-detail path must also be covered

**Issue:** AC2 says the spies run across "the path from the invoice detail through the link". This means the test must render an invoice detail with an ATTESTED or HELD payment, click the receipt link, and verify no storage APIs were called during the whole flow.

**Severity:** Low-Medium — coverage completeness.

**Evidence:**
- AC2: "across the attested receipt, the held receipt, and the path from the invoice detail through the link."

**Recommended brief amendment:**
> Add a test case that:
> 1. Renders the invoice detail for an ATTESTED payment with a receipt.
> 2. Clicks the "View receipt" link.
> 3. Waits for the receipt screen to render.
> 4. Asserts the spies were not called and storage holds no receipt value.

---

### 2.8 · No production change expected

**Issue:** The brief explicitly says "No production change." A failing case means either the test is wrong or an existing production module is violating R57.

**Severity:** Low — scope guard.

**Evidence:**
- Brief "Scope": "**No production change.**"
- Brief "Files NOT to Modify": "Everything else."

**Recommended brief amendment:**
> State: if the source scan finds a storage API in a production module, that is a production bug under R57, not a reason to weaken the test.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| None | — | The brief explicitly states "None for the owner." |

---

## 4 · Conclusion

T116 is a focused, test-only compliance task. The brief is sound once it clarifies that the source scan excludes test files, that storage spies are installed before render, and that AC1 cites T11 rather than restating it. No production change is expected.

**Recommended verdict:** freeze the brief after adding findings 2.1 (cite T11), 2.2 (spies before render), 2.3 (reachable stubs), and 2.4 (exclude test files). Findings 2.5–2.8 are lower priority but should be folded in if accepted.
