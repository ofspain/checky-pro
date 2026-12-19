<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T104 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Its counts are right: 71/71, 3587/3587, 55 rows, 52/52, equivalents 20 and 24.

Where it is wrong:

| Kimi says | Measured |
|---|---|
| §3: AC2 "body matches contract", AC5 "reached from list; MERCHANT only, non-MERCHANT redirected", AC6 "live region / focus" | AC2 is **`toBaseUnits`** (24 cases). AC5 is **one submission at a time** (2). AC6 is **the form on the invoices screen in every list state** (4). No case in this suite sends a non-MERCHANT token; the redirect is T98's `InvoicesRoute`. The AC names are invented again (twelfth task running) |
| §5.7: "comment stripping is verified by sentinel" | the T104 scan strips comments, but **no sentinel** probes it; there is no `sentinel` in the suite. Row 52 shows the scan fires on real code, which is the part that matters |
| §5 minor 3: "grew by 2 after Phase 8 (the frozen-copy case)" | the 2 are **AC7** (key leak, `tasks.md` record, 24edea95). The frozen-copy case landed before Phase 8 (e5d8df3b) and is in the 69 |

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| `tasks.md:199`: "The create form submits through the generated client only. Verifies `invoiceCreateSubmitsThroughGeneratedClient`" | the named suite exists, 71/71. AC1 sends one POST through `createPaymentsApi(tabSessionBoundary(navigate))`, the scan allows no other call and no `fetch`, and AC7 asserts the record | **met** |
| **L6** generated client only | `createPaymentsApi` wraps `createPaymentsClient` from `@themistra/api-client` (`api/client.ts:1,161`). The census row is added. Row 52 (a stray `fetch`) is killed by this suite and by `lintRejectsHandWrittenBackendFetch` | **met** |
| **L7** no JS `Number` on money; string or bigint shifting | `toBaseUnits` uses strings only. `InvoiceCreateForm` and `amount.ts` are scanned under `AMOUNT_MODULES`. Row 51 (float shift) is killed, and uint256 max at 18 decimals is exact. `Number(text)` reads the token **decimals** (at most 3 digits), not money (05 §2.4) | **met** |
| **R31** a merchant's invoices (create is the task's increment) | 201 lands on `/app/invoices/<id>`. An unusable id re-reads the list. The state and amount display are T98's and T100's, both unchanged and green | **met** |
| **L14** the route set is verbatim in §4c | **no path added**: the form is on `/app/invoices` (05 §2.2). The six route pins are untouched | **met, with OQ-T104-2 to the owner** |
| L11 copy in the catalogue | 17 `invoiceCreate.*` keys, pinned in the key set. Frozen copy word for word. No key leaks (AC7) | **met** |
| A11y (`agents.md:94-97`) | a native radio group with a legend; `aria-invalid` and `aria-describedby` on every refused control, including the fieldset; focus to the first refused field; one live region; `aria-busy` | **met** |

## 3 · Spec defects found

- **The frozen brief's D2 example** `"1.500"`/2 → `"150"` contradicts D2's own rule and D5's copy. The rule was kept
  (06 §2). The brief is a task artifact; no `spec/**` change.
- **No `spec/**` file is wrong.** L14 working as written is why there is no new route.

## 4 · Verdict

**PASS.**

Owner items carried:
- **OQ-T104-1:** the chain picker, open to override.
- **OQ-T104-2:** no `/app/invoices/new`; the author decides whether §4c gains it.
- **OQ-T98-7:** still open.

Backend follow-ups: **FU-T104-1** (a transient 401 on POST) and **FU-T104-2** (a bad address or token returns 503,
not 400).
