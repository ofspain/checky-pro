<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T122 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): lock OQ-T122-1 (a) and OQ-T122-2 (a) |
| **Owner items** | **OQ-T122-1 and OQ-T122-2, frozen as (a)** (the owner's reply carried no override; open to it) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | the warning in the region, after the status line | **Accepted** (D2) |
| 2.2 | a failure shows its line alone | **Accepted** (D3) |
| 2.3 | `StatusRead` carries `flagged` | **Accepted** (D1) |
| 2.4 | the T121 value, verbatim | **Accepted** |
| 2.5 | the signed fields unchanged | **Accepted, the count corrected.** Kimi says "15 signed field labels plus the amount-base-units row (16 total)". The measured list is T115's `LABELS`: **16 rows**, and T115 calls them "the fifteen signed fields". Fourteen strings plus `tokenDecimals` is 15 signed values, and `amount` is shown twice (scaled, and in base units). The suite reuses `LABELS` and `expectReceiptUnchanged` rather than recite them |
| 2.6 | the own payment's flag only, both directions | **Accepted** (AC6) |
| 2.7 | REACHED | **Accepted** |
| 2.8 | text nodes joined apart | **Accepted** |
| 2.9 | the T114 and T115 pins | **Accepted.** They are measured by the whole-suite run and recorded in 05 |
| 2.10 | two reads, no new call | **Accepted**: a case pins the request list |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `StatusRead`'s `known` kind gains `flagged: boolean`, taken from the receipt's own payment |
| D2 | When `flagged` is true, `<Text>{t('invoice.addressPoisoningWarning')}</Text>` follows the status line inside the `StatusRegion` |
| D3 | When the status read fails, `receipt.statusFailed` stands alone. No new copy and no new request |
