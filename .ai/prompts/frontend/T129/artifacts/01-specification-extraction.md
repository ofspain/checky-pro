<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T129 · Phase 1 — Specification Extraction

## Business Rules
- **R36**: "WHEN a merchant requests history or an export, THEN the SPA SHALL show only that merchant's data and present
  every amount as a decimal string."

## Locked Decisions
- L6 generated client; L7 amounts never a `Number`; L14 no new route; L18 the boundary supplies the bearer.
- `agents.md`: "Showing the raw base unit as a human amount is a defect." "Nothing else is persisted client-side."

## Acceptance Criteria (proposed)
1. **The request is exactly** `GET /api/v1/exports/transactions` with `from`, `to` and `format`, and the tab's bearer. No
   merchant id or token in the URL, whatever the token holds. One request per submit.
2. **The range**: the first instant of the from day to the last of the to day. An invalid date, or from after to, is refused
   on the form with no request.
3. **The file** is saved with the bytes the server sent, under a name built from the range; the object URL is revoked.
4. **Outcomes** are announced in the screen's one live region: preparing, saved, failed. A 401 goes to the boundary.
   Leaving, or another merchant's token arriving before the answer, saves nothing.
5. The record.

## Open Questions
- **OQ-T129-1 (owner): what does an export give the merchant?**
  - **(a)** The server's CSV, saved unchanged. It is the tax-ready file the backend built. Its amounts are whole base units
    next to a `tokenDecimals` column (1500000 with 6 is 1.5), and the form says so.
  - **(b)** A CSV built in the browser from the JSON, with scaled amounts. Friendlier, but the SPA then owns a financial
    file format and its escaping, and the file differs from the backend's.
  - **(c)** The rows shown on the screen, scaled, with no file.

  **(a) is proposed**, unless a base-unit amount in the file counts as "shown" under L7. Then (b).
- **OQ-T129-2 (owner): whose day is it?**
  - **(a)** UTC days, and the labels say UTC. The same dates give the same file everywhere.
  - **(b)** The browser's local days.

  **(a) is proposed.**
