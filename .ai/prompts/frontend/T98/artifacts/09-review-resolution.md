<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T98 · Phase 9 — Review Resolution

| | |
|---|---|
| **Consumes** | `08-independent-review.md` (Kimi 2.7): verdict **accept**, no changes requested |
| **Owner items** | **OQ-T98-7** (the narrowed T73 case) stands open for the owner; Kimi does not mention it |

## 1 · Kimi's claims, checked

| § | Claim | Checked | Verdict |
|---|---|---|---|
| 1, 6.3 | "45 / 47 non-canary killed … 45 / 45 killable" | the harness holds **48** rows (`MUTANTS +=` adds pass 2's row 48): 1 canary, **46** killable, 2 equivalent | **One short, an eighth task running**: row 48 (a misspelled key, killed own in `…-pass2-row48.txt`) is not counted |
| 5 | "None observed" | 05 records two: the **narrowed T73 bootstrap case** (OQ-T98-7, for the owner) and the reader accepting an **absent `reference`**, against frozen D6's wording | **Wrong, a third task running**. The first is the one item in T98 the owner must decide |
| 6.1 | the row map ("-4 to -6 … invoices route missing; home path wrong", "-23 to -34 … 0 decimals branch", "-36 … 401 shown as could-not-load") | the harness labels | **Invented, a fifth task running**. Row 4 is "ADMIN offered the invoices too", row 7 "the Invoices link after Admin", row 23 "createdAt unchecked", row 36 "no could-not-load line". **There is no zero-decimals row at all: that branch was removed before the harness was built** (07 §2, `2540e7c7`) |
| 3 | the AC split 7/16/10/12/10/8 | sums to **63** | **Correct total**; grouped by topic, not by `describe` (06: 8/3/2/17/30/3) |
| 2.3 | `<Navigate to={HOME_PATH} replace />` | `InvoicesRoute.tsx`: `` to={`/${HOME_PATH}`} `` | **Misquoted**, no effect |
| 2, 4, 6.2 | the reader, the scaler, the gate, the client, the two equivalents | source | **Correct** |

## 2 · Resolution

No change.

## 3 · For the owner (Human Approval)

- **OQ-T98-7:** `privilegedBootstrapPathEnrollsWithoutEnrollmentHint`'s role case is narrowed from "nothing on the path
  can tell a USER from a MERCHANT" to "the bootstrap account sees nothing new". A MERCHANT now sees an Invoices link,
  which hints nothing about enrollment: MERCHANT requires confirmed MFA. If L5 is meant literally, the link moves off
  the banner.
- **FU-T98-1 (backend):** create accepts decimals 255 or a value that disagrees with the token; a fractional amount is
  a 503; a JSON-number amount is accepted.
- **Carried:** FU-T97-1, FU-T93-1, FU-T90-1, FU-T89-2, OQ-T89-3, FU-T89-1, OQ-T85-4, OQ-T87-3, OQ-T85-3, OQ-T83-4,
  OQ-T82-1.

## 4 · Gates

Unchanged: named **63 / 63**; whole **3334 / 3334**; `tsc` 0; `oxlint` 0.
