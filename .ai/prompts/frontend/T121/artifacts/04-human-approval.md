<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: frozen brief). -->

# frontend · T121 · Phase 4 — Human Approval (frozen)

| | |
|---|---|
| **Consumes** | `03-design-challenge.md` (Kimi 2.7): lock OQ-T121-1 (a); clarify 2.4 |
| **Owner items** | **OQ-T121-1, frozen as (a)** (the owner's reply carried no override; open to it) |

| § | Finding | Verdict |
|---|---|---|
| 2.1 | a `Text` line atop the entry | **Accepted** (D2) |
| 2.2 | the strict reader | **Accepted** (D1) |
| 2.3 | no address, no fraud claim; the copy exactly | **Accepted** (AC4), **made concrete**. The entry renders no address today, so a bare "no 0x…" scan could pass by accident. The case asserts that neither the body's own `fromAddress` nor its `toAddress` appears, plus the 0x and Tron shapes |
| 2.4 | affected pins | **Accepted.** They are measured by the whole-suite run and recorded in 05, as in T119 |
| 2.5 | which entry holds it | **Accepted** (AC5) |
| 2.6 | text nodes joined apart | **Accepted** |
| 2.7 | REACHED | **Accepted** |
| 2.8 | no client-side comparison | **Accepted** (D3). The flag alone decides; a case with a flagged body whose `fromAddress` equals a previous sender's still warns, and an unflagged look-alike does not |
| 2.9 | key and key pin | **Accepted** |
| 2.10 | out of scope | **Accepted** |

## Decisions (frozen)

| # | Decision |
|---|---|
| D1 | `Payment` gains `addressPoisoningFlag: boolean`. `readPayments` requires a boolean, or fails the whole read |
| D2 | When it is true, `PaymentEntry` renders `<Text>{t('invoice.addressPoisoningWarning')}</Text>` first, before its field list, in every state. The copy is the OQ-T121-1 (a) text, verbatim |
| D3 | Nothing but the flag decides. The SPA reads no address to warn |
