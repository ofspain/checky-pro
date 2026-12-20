<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T116 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T116 — Receipt not cached (`tasks.md:217`, R34, R57) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/receiptNeverCachedClientSide.test.tsx` | **8 / 8 passed** |
| `vitest run` (all invoice suites) | **154 / 154 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3742 / 3742 passed**, 100 files |
| `python3 -I .ai/prompts/frontend/T116/artifacts/07-mutation-harness.py` | **11 / 11 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3742 / 3742**, up by 8 tests from the T115 baseline of 3734, matching the new T116 suite.

## 2 · What the implementation does

T116 is a **test-only task**. No production code was added or changed. The new suite `receiptNeverCachedClientSide.test.tsx` verifies that the signed receipt is never held by the service worker or any client storage.

### Test file overview

- **8 vitest tests** across **4 ACs**.
- Uses T114/T115 fixtures: live receipt, payment, invoice, and the built held payment.

## 3 · Test manifest

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | NetworkOnly assertion for receipt and payments paths; citation of T11's receipt row. |
| AC2 | 3 | Runtime spies for `Storage.prototype.setItem`, `caches.open`, `indexedDB.open` across attested receipt, held receipt, and invoice-detail → receipt navigation. Also asserts no receipt value in `localStorage`/`sessionStorage`. |
| AC3 | 1 | Source scan of all non-test `.ts/.tsx` files under `features/invoices/` for storage API names, with comment stripping and a sentinel. |
| AC4 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **11 / 11 killable regressions killed** (canary scored apart).
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Retired broken row

The self-review notes TR-T116-8 was broken: deleting `'/api'` from `NETWORK_ONLY_PATH_PREFIXES` caused a file-load failure that prevented tests from running, so the row measured nothing. It was retired. This is not present in the independent run.

### 4.3 Regression rows sampled

| Row | What it checks | Verdict |
|---|---|---|
| TR-T116-1 | Canary: no receipt fields | Killed |
| TR-T116-2 | Receipt kept in sessionStorage | Killed |
| TR-T116-3 | Receipt kept in localStorage | Killed |
| TR-T116-4 | Receipt put in Cache API | Killed |
| TR-T116-5 | Receipt put in IndexedDB | Killed |
| TR-T116-6 | Held status kept in sessionStorage | Killed |
| TR-T116-7 | Link remembers the receipt it opens | Killed |
| TR-T116-9 | Storage call on a path never taken | Killed |
| TR-T116-10 | Another invoices module names a storage API | Killed |
| TR-T116-11 | Receipt is cacheable | Killed |
| TR-T116-12 | Payments list is cacheable | Killed |
| TR-T116-13 | T11 no longer names the receipt | Killed |

## 5 · Notable implementation strengths

### 5.1 Spies installed before render

The `beforeEach` stubs `caches` and `indexedDB` and spies on `Storage.prototype.setItem` before any test renders. This avoids the token-suite pitfall of a late spy seeing nothing.

### 5.2 Stubs are asserted reachable

`expectNothingStored` checks that `globalThis.caches.open` and `globalThis.indexedDB.open` are the exact stub functions, so "not called" cannot be explained by the stubs being absent.

### 5.3 REACHED assertions before negative checks

Each runtime case asserts the receipt signature is visible before asserting no storage was used. This prevents vacuous passes where the screen never rendered.

### 5.4 Source scan excludes tests and strips comments

The scan filters out `.test.ts(x)` files, reads every production module, strips `//` and `/* */` comments, and is probed with a sentinel: it asserts `ReceiptScreen.tsx` contains `export function ReceiptScreen` and that the regex catches a synthetic violation.

### 5.5 Cites T11 rather than restating it

AC1 imports `isNetworkOnlyRequest`/`isCacheableRequest` and asserts the two receipt-related paths are network-only. It also reads T11's test file and asserts it still names the receipt row, satisfying the "cite, do not restate" constraint.

### 5.6 Covers the navigation flow

The third AC2 case renders the invoice detail, clicks the "View receipt" link, and verifies no storage APIs were called during the entire flow.

## 6 · Deviations from the frozen brief

None observed.

## 7 · Conclusion

T116's test suite correctly enforces R57 for receipts without modifying production code. It combines service-worker policy citation, runtime storage spies, and a production-source scan. The independent harness killed every killable regression, and the whole suite is green at **3742 / 3742**.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 8 / 8 |
| **All invoice suites** | 154 / 154 |
| **Whole suite** | 3742 / 3742 |
| **Harness (independent run)** | 11 / 11 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
