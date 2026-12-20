<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T120 · Phase 0 — Repository Understanding

## 1 · The task, as restated

`tasks.md:224` reads "The confirmation count shows against the required count". The spec's own note restates it
(`tasks.md:181-182`): **"120 shows the count without a 'required' number, because finality is the chain's finalized
marker."** The restatement governs.

## 2 · Why there is no required number (measured)

| Source | Says |
|---|---|
| crypto-service R6 (`requirements.md:15`) | Ethereum finality is the beacon `finalized` checkpoint, "NOT a fixed confirmation count" |
| crypto-service R7 | Tron finality is a solidified block (about 19 confirmations), decided by the policy object |
| crypto-service `agents.md:90` | finality is a per-chain policy object, not a global constant |
| `contracts/api/payments.yaml:359, 375` | `PaymentResponse` carries `confirmations` and **no required or target count** |

No number exists that the count could be shown "against". Inventing one, even Tron's "~19", would claim a threshold the
server does not decide by.

## 3 · Where it lands

T119 already shows the count (WATCHING, SEEN and CONFIRMING) as a bare number. **T120 needs no production change**: it
pins that the bare number stays bare.
