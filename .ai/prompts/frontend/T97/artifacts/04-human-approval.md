<!-- MODEL: Claude Opus 5.5 — Phase 4 (Human Approval: brief frozen; owner decision recorded). -->

# frontend · T97 · Phase 4 — Human Approval

## 0 · Owner decision (2026-12-14)

**OQ-T97-1 RESOLVED by the owner: "Full, as contract."** ADMIN and COMPLIANCE both get the audit list AND the account
filter, exactly as `auth.yaml` grants (`[ADMIN, COMPLIANCE]`, `accountUuid` query).

Before asking, the rules Kimi cited were read. **L4**'s text covers "every unauthenticated or low-trust caller … on every
public or self-service surface" (`design.md:21-26`). **D-033** is the carve-out that lets ADMIN's `adminGetAccount`
status view exist. Neither restricts an authenticated, RBAC-gated COMPLIANCE operator's audit read. COMPLIANCE's
ID-only form came from OQ-T84-4, because COMPLIANCE cannot call `adminGetAccount`, not from a rule that COMPLIANCE may
never learn an account's state. Kimi's 2.1 overstated the conflict. The owner was asked anyway: it is a policy choice,
and Kimi escalated it.

## 1 · Kimi's Phase 3, checked

| § | Finding | Checked | Verdict |
|---|---|---|---|
| 2.1 | Conflict with D-033/L4; do not freeze | §0 | **Resolved by the owner**; the conflict was narrower than stated |
| 2.2 | Only 200 in the contract | every status measured (00 §2) | **Rejected**, the eighth time: FU-T89-2 |
| 2.3 | Event types as sent; unknown and markup types | — | **Accepted**: rendered as text, no mapping; both pinned |
| 2.4 | Reuse `isValidUuid` from `./accountUuid` | `accountUuid.ts:10` exists | **Accepted** (D6) |
| 2.5 | Detail when `name` is absent or empty | — | **Accepted**: the Name row only for a non-empty string `name` (D4) |
| 2.6 | `totalPages` 0; an empty page past the end | measured | **Accepted** (D5). A page past the end cannot be reached by the buttons (Older is offered only when `last` is false), but the rule covers it |
| 2.7 | Catalogue keys for the outcome | — | **Accepted**; every word is a key anyway (L11) |
| 2.8 | Census targets; older suites "route it apart (return `[]`)" | the endpoint returns a PAGE object, not an array | **Accepted as a list; `[]` corrected**: routed reads answer an empty page |
| 2.9 | COMPLIANCE suites asserting no request on arrival | grep: seven admin suites assert `not.toHaveBeenCalled()` with COMPLIANCE | **Accepted**: every admin suite's fetch stub routes `GET /admin/audit` apart (D9) |
| 2.10 | Focus after Show events, Older, Newer | — | **Accepted** (D7) |
| 2.11, 2.12 | Assert no `sort` and no `size` is ever sent | — | **Accepted** |
| 2.13 | Region counts | — | **Accepted**: ADMIN 4, COMPLIANCE 2. The two suites that pin ADMIN's count (`createRole`: 3, `createRoleTemplate`: 3) are edited, recorded in 05 |
| 2.14 | An invalid body leaks nothing | — | **Accepted**: covered by the failure table |

## 2 · Frozen decisions

| # | Decision |
|---|---|
| **D1** | `AuditLog.tsx`, rendered by `AdminScreen` for ADMIN or COMPLIANCE, after the role's own sections |
| **D2** | One literal `GET '/admin/audit'`; `params.query` holds `page` only when it is not 0 and `accountUuid` only when a filter is applied; **never `size` or `sort`**. Read on arrival; its own generation ref, so only the newest read lands; only a 200 is read; a 401 sets nothing |
| **D3** | Valid: an object with `content` (an array), `first` and `last` (booleans), and `number` and `totalPages` (non-negative integers). Each event is an object with a number `id`, a string `occurredAt`, a string `eventType`, and `outcome` `SUCCESS` or `FAILURE`. Anything else fails the read. `accountUuid`/`actorUuid` are shown when strings, "None" otherwise; `details` is consulted only for `name` |
| **D4** | An `EntryList` "Audit events" in the server's order: When (`Timestamp`), Event (as sent), Outcome ("Succeeded"/"Failed"), Account, Actor, and Name (only for a non-empty string `details.name`) |
| **D5** | Inside its `StatusRegion`, in a `FocusHolder`: "Page N of M" when `totalPages` > 0 and the page has events, otherwise "No events.", or the could-not-load line. "Newer events" is offered when `first` is false, "Older events" when `last` is false. Loading is a plain line outside the region |
| **D6** | Filter: a `<Form>` with a `TextField` "Filter by account ID" and "Show events". Trimmed; blank clears the filter; otherwise `isValidUuid` must hold, or the refusal line shows (in the region) and nothing is sent. Applying resets to page 0. The applied filter is stated: "Showing events for account {{accountUuid}}." |
| **D7** | Focus: arrival moves none. After a read that Show events, Older or Newer started has landed, focus moves to the region's result line |
| **D8** | L4: no catalogue string says "deleted"; `eventType` is server data |
| **D9** | Every admin suite whose arrival now meets `GET /admin/audit` answers it apart with an empty page, in its fetch stub. No assertion changes except the two region counts (2.13) |

## 3 · For the owner

OQ-T97-1 closed (above). New backend follow-up **FU-T97-1**: `GET /admin/audit` answers **500** to a malformed
`accountUuid` and to an unknown `sort` property or direction (measured), where a 400 is due. The SPA never sends
either. Carried: FU-T93-1, FU-T90-1, OQ-T89-3, FU-T89-1, FU-T89-2 (now including this path), OQ-T85-4, OQ-T87-3,
OQ-T85-3, OQ-T83-4, OQ-T82-1.

**Brief FROZEN.**
