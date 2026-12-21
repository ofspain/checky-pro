<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T128 · Phase 4 — Frozen Brief

**OQ-T128-1 is frozen as (a)**: the user replied "kimi done" after being told that would freeze it. Open to override.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1 lock (a) | **accepted** |
| 2.2 `currentSubject()` in `auth/roles.ts` | **accepted, amended.** "Follows the same pattern" would copy the decoder. One private function decodes; both readers use it |
| 2.3 `readInvoices(data, expectedOwner)` | **accepted, amended.** `currentSubject() ?? ''` would accept a row whose owner is `''`, and would show an empty list as "No invoices yet" with no known owner. A null owner fails the read. The owner is not added to the `Invoice` type: nothing shows it |
| 2.4 read when the response is read | **accepted** |
| 2.5 fixtures | **accepted, narrowed.** `underpaymentDiscrepancyShown` is a detail suite. The set is whatever fails when measured |
| 2.6 request | **already pinned** by T98 AC1; cited |
| 2.7 second merchant | **accepted**: by leaving and arriving again. Adds the token changing while a read is out |
| 2.8 generic copy; 2.10 REACHED | **accepted** |
| 2.9 "a malformed token" | **rejected as written.** A malformed token has no roles, so the route sends it home and the list is never asked. The case is a readable MERCHANT token whose `sub` is missing, blank or not a string |

## 2 · Decisions

- **D1** One decoder in `auth/roles.ts`; `currentSubject(): string | null` returns a non-blank string `sub`, else null.
- **D2** `readInvoices(data, owner: string | null)`: null owner, or any row whose `merchantAccountUuid` is not exactly
  `owner`, returns null. The screen shows the existing failed line.
- **D3** The subject is read in the response callback.
- **D4** Exact comparison. Both sides are the server's own UUID text.
- **D5** `auth/emailVerifiedClaimIsNotAccountState.test.ts` lists what each decoder reads; its `roles.ts` row gains `sub`.

## 3 · Acceptance criteria

1. Own rows show, in the server's order.
2. A foreign, missing, null, non-string or empty owner on any row, first or last, fails the read, and nothing of any row
   shows.
3. A MERCHANT token with an unusable `sub` fails the read, for an empty list too.
4. A second merchant in the tab sees only their own list; a response landing under another merchant's token fails.
5. The record. (The request's shape is T98 AC1's.)

## 4 · Amendment, after the freeze (owner, 2026-12-21)

The first measured run failed a guard neither the brief nor Kimi's challenge had found:
`profileIsReadFromUserinfoAndAccountStatusFromMe` (T30 F4) forbids reading `sub` off **any** token, "outright, with no
exception", as linkable identity under R20. Kimi's 2.2 and my D1 both broke it.

Put to the owner with three options (a narrow exception; `GET /accounts/me`; no check). **The owner chose the narrow
exception:**

- **D6** `auth/roles.ts` alone may read `sub`, in one place, through `currentSubject()`; `InvoicesScreen.tsx` is its only
  caller, and only compares it. It is never shown, stored or logged.
- **D7** T30's scan stays strict for every other claim in `roles.ts`, for `sub` in every other file, and for who calls
  `currentSubject`. Controls show each still fires.
