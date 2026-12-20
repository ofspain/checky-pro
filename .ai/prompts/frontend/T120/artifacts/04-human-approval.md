<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T120 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): fold in 2.1-2.4; 2.5-2.7 lower priority |
| **Owner items** | none |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | field is exactly the digits; Ethereum and built Tron | **Accepted** (D1) |
| 2.2 | no threshold words; the only number is the count, besides dates | **Accepted** (D2). Dates are removed by dropping the entry's `<time>` elements, not by matching date strings |
| 2.3 | the catalogue, comments stripped | **Accepted** (D3). The pattern also catches "N of M" templates such as `{{count}} of {{required}}` |
| 2.4 | the contract property scan | **Amended** (D4). Kimi scans the block's text, but `required: [ …, confirmations, … ]` is that block's own first line. The case reads the **property keys** (`properties:`, 8-space keys) and pins the confirmation-related keys **exactly**: `confirmations` and `confirmedAt`. Any new threshold key fails it, and so does any rename |
| 2.5 | REACHED | **Accepted** |
| 2.6 | no production change; nothing weakened | **Accepted** |
| 2.7 | Tron is labelled as built, with its reason | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | For WATCHING, SEEN and CONFIRMING, on Ethereum (live) and Tron (built), the Confirmations value is exactly `String(confirmations)` |
| D2 | The payment entry, without its `<time>` elements, has no threshold word, no "of N", no "N/M", and no digit run but the count |
| D3 | The catalogue, comments stripped, has no threshold copy and no `{{…}} of {{…}}` template |
| D4 | `PaymentResponse`'s confirmation-related property keys are exactly `confirmations` and `confirmedAt`, and none names a threshold |
