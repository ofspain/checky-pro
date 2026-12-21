<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T121 · Phase 6 — Test Implementation

`features/invoices/addressPoisoningFlagShowsWarningOnPaymentAndReceipt.test.tsx` has **19 cases**. Every flagged body
is built (FU-T121-1).

| AC | Cases | What |
|---|---|---|
| AC1 (D1) | 4 | a flag that is absent, the string "true", null, or 1 fails the whole read |
| AC2 (D2) | 4 | flagged FINALIZED, ATTESTED, HELD and SEEN: the warning is the entry's **first** element, exactly once |
| AC3 | 7 | unflagged CREATED, WATCHING, SEEN, CONFIRMING, FINALIZED, ATTESTED and HELD: REACHED; no warning; the entry opens with its fields |
| AC4 | 1 | the copy is frozen verbatim; the entry, text nodes joined apart, holds none of the body's own `fromAddress`, token address or tx hash, no address shape, and no fraud word |
| AC5 (D3) | 2 | of two payments, only the flagged one warns; an **unflagged look-alike** sender (one character apart) warns nowhere |
| AC6 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 19/19 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3789/3789** over 103 files (3770 + 19) |
