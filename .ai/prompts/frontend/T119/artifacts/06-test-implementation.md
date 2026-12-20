<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T119 · Phase 6 — Test Implementation

`features/invoices/unknownTokenAndConfirmationCountShownTruthfully.test.tsx` has **17 cases**. Its live bodies are the
VERBATIM T105, T106 and T108 captures; the built ones are labelled.

| AC | Cases | What |
|---|---|---|
| AC1 (D1) | 5 | a count that is absent, a string, negative, not whole, or null fails the whole read ("The payments could not be loaded.", no entry) |
| AC2 (D2) | 4 | WATCHING after a reorg (1), SEEN (2), CONFIRMING (built, 3), and a count of 1234567 shown as `1234567` |
| AC3 (D2) | 5 | FINALIZED, ATTESTED and HELD (live, each with count 0), FINALIZED with a count of 64 (built), and CREATED: no count, and the entry holds the status alone |
| AC4 (D3) | 2 | a refresh changing only the count updates it and announces nothing; no "unknown token" in the catalogue or on screen |
| AC5 | 1 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 17/17 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3759/3759** over 101 files (3742 + 17) |
