<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T119 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): lock OQ-T119-1 (a); clarify 2.4 |
| **Owner items** | **OQ-T119-1, frozen as (a)** (the owner's reply carried no override; open to it) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | (a): WATCHING, SEEN and CONFIRMING only | **Accepted** (D2) |
| 2.2 | the strict reader | **Accepted** (D1) |
| 2.3 | exact digits | **Accepted** (D2) |
| 2.4 | update the label pins, none loosened | **Accepted.** The concrete list comes from the whole-suite run after the change, not from a recited list: per "recited tables are wrong" it is *measured*, and recorded in 05 |
| 2.5 | the announcement diffs state only | **Accepted**: unchanged, and a case pins it (D3) |
| 2.6 | no unknown-token copy | **Accepted** (D3) |
| 2.7 | `invoice.confirmationsLabel` | **Accepted** |
| 2.8 | REACHED first | **Accepted** |
| 2.9 | no required count; no backend workaround | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | **The reader:** `readPayments` requires `confirmations`, an integer ≥ 0, or fails the whole read. `Payment` gains it |
| D2 | **The entry:** "Confirmations" with `String(confirmations)`, after the status, **only when the state is WATCHING, SEEN or CONFIRMING**. Never from FINALIZED on, whatever the body says (FU-T119-1) |
| D3 | **No other change:** a confirmations-only change announces nothing (T110 diffs state). No "unknown token" in the catalogue or on screen |
