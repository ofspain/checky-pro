<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T120 · Phase 6 — Test Implementation

`features/invoices/confirmationCountShownAgainstRequired.test.tsx` has **11 cases**. Its bodies are T119's live ones,
plus T119's built CONFIRMING and a **built Tron** SEEN body (count 7).

| AC | Cases | What |
|---|---|---|
| AC1 (D1) | 4 | WATCHING after a reorg, SEEN, CONFIRMING (Ethereum) and SEEN (Tron): the field is exactly the count |
| AC2 (D2) | 4 | the same four: the entry, with its `<time>` elements removed, has no threshold word, no "of N" or "N/M", and its only digit run is the count |
| AC3 (D3) | 1 | the catalogue's confirmation entries, by key or words, name no threshold and use no "N of M" template; the source, comments stripped, has no threshold key |
| AC4 (D4) | 1 | `PaymentResponse`'s confirmation keys are exactly `confirmations` and `confirmedAt`, and none names a threshold |
| AC5 | 1 | the record |

**Measured while writing AC3.** The first draft scanned every catalogue template for "N of M". It failed on
`'Page {{page}} of {{pages}}'`, which is pagination and legitimate. The scan is now scoped to the confirmation entries.

**Verified:**

| Check | Result |
|---|---|
| Named suite | 11/11 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3770/3770** over 102 files (3759 + 11) |
