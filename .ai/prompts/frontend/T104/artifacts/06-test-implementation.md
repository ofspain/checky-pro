<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T104 · Phase 6 — Test Implementation

## 1 · The suite

`features/invoices/invoiceCreateSubmitsThroughGeneratedClient.test.tsx`, **68 cases**. The split below is measured
from `vitest --reporter=verbose`:

| AC | Cases | What it holds |
|---|---|---|
| AC1 one valid POST, contract shape, through the generated client | 5 | the exact body (six keys, `"2.5"`/6 → `"2500000"`, decimals a number, the bearer) and the landing on `/app/invoices/<id>` with the detail heading; trimming, and a blank reference omitted; TRON with 18 decimals; the native radio group (legend, order, nothing checked, one `name`); a source scan: exactly one `createPaymentsApi(tabSessionBoundary(navigate)).POST('/api/v1/invoices'`, no other client call, no `fetch`, no URL |
| AC2 `toBaseUnits` | 24 | 8 exact shifts, including 2^53+1 at 0 decimals and uint256 max at 18; 16 refusals, including `"1.500"`/2, `"+1"`, `" 1"`, `"1.2.3"` and a non-ASCII digit |
| AC3 local refusals | 17 | an empty form marks five fields with their own lines, moves focus to the first radio, sends nothing and announces nothing. Decimals refused ×7, each also marking the amount it cannot scale. Amount refused alone ×5. Decimals 0 and 255 accepted. Reference 141 refused, 140 sent, after trimming. Blank token and pay-to. Marks clear once corrected |
| AC4 server answers | 16 | a live 400 naming all six fields gives six marks plus the not-created line, focus to the first, no server word anywhere. A live 400 naming one field marks that field alone and keeps every typed value. Six malformed 400s mark nothing and still say not created. A 400 after a local refusal replaces the marks. 503 (live TRON), 500, 403, 409, a 200 and a network failure each give the not-created line with no mark. 401 hands off to the boundary (sign-in), with no not-created line |
| AC5 one at a time | 2 | a held POST shows the creating line and `aria-busy`, and two more submits send nothing; once answered the line changes and a retry sends. A network failure frees the form too |
| AC6 on the invoices screen | 4 | the form is there with an empty list, a loaded list and a failed list. A 201 with an unusable id (`../admin`) stays put, reads the list again (two GETs, two rows), leaves no creating line, and does not take focus from the submit |

**Fixtures are live bodies**, captured 2026-12-19 from the local stack with a fresh `dev-account MERCHANT`:
- 201 with reference `t104-capture`;
- 201 with no reference key (stored `null`);
- the all-six 400 (`chain` "ethereum", blank token and pay-to, decimals -1, amount "0", a 141-character reference);
- the amount-only 400;
- the TRON 503 (`crypto-service-unavailable`).

The 400s carry `violations[{field,message}]`, as measured at Phase 0. A loaded list is the default, because a loaded
list puts no line of its own in the live region, so every line there is the form's.

**Drivers.** `submit()` focuses the button before clicking it ([[click-moves-no-focus]]). Without that, the AC6
"focus stayed" claim passed against the heading's mount focus. That was the first draft, and I caught it when the
claim failed for the wrong reason. Fields are found through their visible `<label>`'s `htmlFor`, not by selector.
`arriveAtForm` asserts that the form rendered before any case acts on it.

## 2 · Deviation: a defect in the frozen brief

**D2 contradicts itself.** Its rule says "with at most `decimals` fraction digits", and its own example list includes
`"1.500"`/2 → `"150"`, which has three fraction digits at two decimals. D5's frozen refusal copy says "no more decimal
places than the token has", so the rule, the copy and the implementation agree, and the example is the odd one
out. The implementation keeps the rule. The suite asserts `"1.500"`/2 → `null` and `"1.50"`/2 → `"150"`. This is the
fifth recited table in this pipeline found wrong when measured ([[recited-tables-are-wrong]]), and the second one
inside my own frozen brief.

## 3 · Verified

- `tsc --noEmit` 0, and `oxlint src` exit 0.
- The suite: 68/68.
- The whole suite: **3584/3584**, 88 files (3516 + 68).
