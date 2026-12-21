<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T128 · Phase 6 — Implementation Notes

## 1 · Production

| File | Change |
|---|---|
| `auth/roles.ts` | the decoder is one private `currentClaims()`; `currentRoles()` uses it unchanged in behaviour; new `currentSubject(): string \| null` |
| `features/invoices/InvoicesScreen.tsx` | `readInvoices(data, owner)`: a null owner, or any row whose `merchantAccountUuid` is not exactly it, fails the read |

No request, copy or route changed.

## 2 · Tests

- **New:** `features/invoices/merchantSeesOnlyOwnHistory.test.tsx`, **18 cases**: AC1 1, AC2 8, AC3 5, AC4 3, AC5 1.
- **Five list suites**, measured by running the whole suite with the check in: their tokens said `sub: 'the-subject'`
  while their rows belonged to a UUID. Each token now carries its rows' owner. One string per file; no assertion changed.
- **T30's guard** (`profileIsReadFromUserinfoAndAccountStatusFromMe`), by the owner's decision (04 §4): `sub` in
  `auth/roles.ts` is excepted and nothing else is. **2 cases added:** the read happens once and only the invoice list
  asks for it; a control that the exception reaches no other claim and no other file.
- `emailVerifiedClaimIsNotAccountState`: the reason text of the `roles.ts` row.

## 3 · Checks

| Check | Result |
|---|---|
| Whole suite (two shards) | **3916/3916**, 110 files: 3896 + 18 + 2 |
| `tsc` / `oxlint` | 0 / 0 |
| Live | **not run**: Docker is down |
