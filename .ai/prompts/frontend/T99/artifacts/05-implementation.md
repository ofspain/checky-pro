<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation). -->

# frontend · T99 · Phase 5 — Implementation

**No production file changed** (OQ-T99-1). The scan found nothing to fix in T98's path.

## Deviation: D3 narrowed, against measurement

D3 froze "no `Number(`, `Number.` … in a module on the list". **`InvoicesScreen.tsx` calls `Number.isInteger(tokenDecimals)`**,
which validates the decimals, a count, and never touches the amount. A rule banning every `Number.` would have had to
excuse that line, or failed. The rule as built forbids a **numeric conversion whose argument names an amount**
(`Number`, `Number.parseInt/parseFloat`, `parseInt`, `parseFloat`, `Math.*`), a number method on an amount, any
`Intl.NumberFormat`, a unary sign on an amount, and `- * / %` with an amount operand. `BigInt` is allowed (D1, 2.1).
The sentinel case pins both sides: each forbidden shape is flagged, and `Number.isInteger(tokenDecimals)`,
`BigInt(amount)`, `amount + '0'` and the scaler's count arithmetic are not.

## Gates

`tsc` 0, `oxlint` 0, whole **3360 / 3360**, 83 files. No older suite was edited.
