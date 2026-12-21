<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T129 · Phase 4 — Frozen Brief

**OQ-T129-1 and OQ-T129-2 are frozen as (a)**: the user replied "kimi done" after being told that would freeze both.
Open to override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 server CSV unchanged; 2.2 UTC days | **accepted** |
| 2.3 validation | **accepted, amended.** `<input type="date">` is not a primitive this package has; the fields are `TextField`s. A real day is one that round-trips through `toISOString()`. Refusals mark the field and take focus, as the create form's do; they are not a live-region status |
| 2.4 request | **accepted** |
| 2.5 download | **accepted, amended.** The generated client reads the body, so `parseAs: 'blob'`, not `response.blob()` after it |
| 2.6, 2.8, 2.9, 2.10 | **accepted** |
| 2.7 compare the raw token | **accepted, with its cost stated** (D6) |

## 2 · Decisions

- **D1** `ExportForm.tsx`, on the invoices screen after the create form. Two `TextField`s, labelled UTC.
- **D2** `from` is `<day>T00:00:00Z`; `to` is `<day>T23:59:59.999999Z`. From after to marks the `to` field.
- **D3** `GET /api/v1/exports/transactions` with `from`, `to`, `format=csv`, `parseAs: 'blob'`. One at a time.
- **D4** Only a 200 whose content type is `text/csv` is saved, unchanged, as `transactions_<from>_<to>.csv`. The object URL
  is revoked. Anything else is "failed". A 401 is the boundary's.
- **D5** `preparing`, `saved` and `failed` go to the screen's one live region.
- **D6** The token at submit must still be the token held when the file arrives, or nothing is saved and the line says to
  try again. This reads no claim, so T30's guard and the owner's `sub` exception are untouched.
  **Cost:** an export whose own 401 is renewed would be refused although it succeeded. Renewal always rejects today, so
  this cannot happen yet. **FU-T129-1:** revisit when renewal is built.
- **D7** Leaving the screen saves nothing.
- **D8** The form says the file's amounts are base units and which column scales them.

## 3 · Acceptance criteria

AC1-AC5 of 01, with D1-D8.
