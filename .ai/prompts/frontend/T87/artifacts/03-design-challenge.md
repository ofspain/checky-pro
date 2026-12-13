<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T87 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T87 — `adminUnlockAccount` (`tasks.md:159`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: the last account operation, with a success line that must be true regardless of prior state

T87 adds `adminUnlockAccount` to both ADMIN and COMPLIANCE surfaces. Unlike suspend/reinstate, the server today sends no 409 for unlock: the operation is idempotent, and a 200 means the lockout is cleared whether or not the account was locked. The success copy must therefore be true in both cases and must name no state.

The design must:
- add `unlock` to the existing action tables in both modules;
- read ADMIN's 200 body to update the shown status (which may be `ACTIVE` or any other status), but keep COMPLIANCE's body unread;
- keep one in-flight guard per surface across now three COMPLIANCE actions;
- maintain the literal-call-per-action-per-module rule for the census;
- keep a stateless 409 line on both surfaces even though the server does not currently return it.

## 2 · ADMIN surface: `AccountLookup.tsx`

### 2.1 Action model

```ts
type ActionName = 'activate' | 'reinstate' | 'unlock' | 'suspend' | 'delete';

const ACTION_ORDER: readonly ActionName[] = ['activate', 'reinstate', 'unlock', 'suspend', 'delete'];
const OFFERED: Record<ActionName, (account: AccountResponse) => boolean> = {
  activate: (shown) => shown.status === 'PENDING_VERIFICATION',
  reinstate: (shown) => shown.status === 'SUSPENDED',
  unlock: (shown) => shown.status === 'LOCKED',
  suspend: (shown) => shown.status !== 'SUSPENDED' && shown.status !== 'DELETED',
  delete: (shown) => shown.status !== 'DELETED',
};
```

Order rationale (OQ-T87-2): routine (`activate`), restore (`reinstate`, `unlock`), restrict (`suspend`), terminal (`delete`). `reinstate` and `unlock` never coexist with each other or with `suspend`, so the visible order is always a coherent subset.

### 2.2 Keys

Add an `unlock` entry to `KEYS` with ten catalogue keys. The 409 key is `admin.unlockConflictMessage`, stateless on both surfaces (OQ-T87-3).

### 2.3 Literal POST call

Add an `unlock` branch to `confirmAction`:

```ts
} else if (name === 'unlock') {
  void client.POST('/admin/accounts/{accountUuid}/unlock', { params, parseAs: 'stream' })
    .then(async ({ response }) => settle(response.status, response.status === 200
      ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
}
```

The 200 body is read so the shown account updates to whatever status the server returns, and `unlock` is withdrawn because the account is no longer `LOCKED`.

## 3 · COMPLIANCE surface: `ComplianceAccountActions.tsx`

### 3.1 Action model

```ts
type ActionName = 'suspend' | 'reinstate' | 'unlock';
const ACTION_ORDER: readonly ActionName[] = ['suspend', 'reinstate', 'unlock'];
```

Unlock is appended after the two existing actions (OQ-T87-4). The existing action-table machinery scales to three actions without structural change.

### 3.2 Keys and shared settle

Add `unlock` to `KEYS` with the same ten keys as ADMIN, including the stateless `admin.unlockConflictMessage`. The shared `settle` function already maps 409 to `conflict`, so no new code path is needed.

### 3.3 Literal POST call

Add an `unlock` branch:

```ts
if (action === 'suspend') {
  // existing
} else if (action === 'reinstate') {
  // existing
} else {
  void client.POST('/admin/accounts/{accountUuid}/unlock', { params, parseAs: 'stream' })
    .then(settle, () => finish('failed'));
}
```

The body is never read; only `response.status === 200` is checked.

## 4 · Shared machinery

- `isValidUuid` from `accountUuid.ts` is reused unchanged.
- The COMPLIANCE state machine (`pending`, `busy`, `outcome`, `inFlight`) already supports any number of actions via `ActionName`; adding `unlock` requires only new keys and a new branch.
- The ADMIN action machinery already supports any number of actions via `ACTION_ORDER`, `OFFERED`, `KEYS`, and `confirmAction` branches.

## 5 · Census consequences

### 5.1 Client census

Add a `reader` row for `AccountLookup.tsx` and a `non-reader` row for `ComplianceAccountActions.tsx`, both `POST` `/admin/accounts/{accountUuid}/unlock` with `streams: true`.

### 5.2 T56 pin

`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` must expect:
- `AccountLookup.tsx`: paths include `/admin/accounts/{accountUuid}/unlock`; methods now include four `POST`s.
- `ComplianceAccountActions.tsx`: paths include `/admin/accounts/{accountUuid}/unlock`; methods now include three `POST`s.

The number of admin modules remains exactly two.

## 6 · T85/T86 suite impact

T85 and T86 each have a COMPLIANCE-matrix case that asserts the exact button list. T87 appends Unlock, so those cases must be updated:

| Suite | Current assertion | Updated assertion |
|---|---|---|
| T85 | `[en.admin.suspendAction, en.admin.reinstateAction]` | `[en.admin.suspendAction, en.admin.reinstateAction, en.admin.unlockAction]` |
| T86 | `[en.admin.suspendAction, en.admin.reinstateAction]` | `[en.admin.suspendAction, en.admin.reinstateAction, en.admin.unlockAction]` |

No other T85/T86 test logic changes.

## 7 · Catalogue additions

```ts
admin: {
  // ... existing keys ...
  unlockAction: 'Unlock this account',
  unlockConfirmMessage: 'Any lockout on account {{accountUuid}} will be cleared.',
  unlockCancelAction: 'Cancel',
  unlockConfirmAction: 'Unlock',
  unlockSubmitting: 'Clearing lockout…',
  unlockSucceededMessage: 'Any lockout on account {{accountUuid}} has been cleared.',
  unlockNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
  unlockForbiddenMessage: 'You do not have access to unlock account {{accountUuid}}.',
  unlockConflictMessage: 'Account {{accountUuid}} could not be unlocked in its current state.',
  unlockFailedMessage: 'Any lockout on account {{accountUuid}} may not have been cleared.',
}
```

The success line is deliberately the same phrase on both surfaces and true whether the account was locked or not. It names no state.

## 8 · Acceptance criteria design

### AC1 — matrix

| Roles | Rendered |
|---|---|
| `['ADMIN']` | `AccountLookup` with Unlock only on `LOCKED`; no Unlock on other statuses |
| `['COMPLIANCE']` | `ComplianceAccountActions` with Suspend, Reinstate, Unlock |
| `['ADMIN', 'COMPLIANCE']` | `AccountLookup` only |

### AC2 — ADMIN unlocks the shown account

- Look up locked A, change field to B, click Unlock, Confirm.
- Assert one `POST /admin/accounts/A/unlock`.
- On 200 `ACTIVE`: assert shown status is ACTIVE, Unlock withdrawn.
- On 200 `SUSPENDED` (lock already cleared elsewhere): assert shown status is SUSPENDED, Unlock withdrawn, Reinstate offered.
- Success line shown and focused in both cases.

### AC3 — COMPLIANCE unlocks by ID

- Type A, click Unlock, Confirm.
- Assert one `POST /admin/accounts/A/unlock` and no `GET`.
- Assert the 200 body is not parsed or rendered.
- Assert the success line is the same whether the mock returns `ACTIVE` or `LOCKED`.

### AC4 — outcomes on both surfaces

- 404 → `unlockNotFoundMessage` with UUID.
- 403 → `unlockForbiddenMessage` with UUID.
- 409 → `unlockConflictMessage` with UUID (kept though currently unreachable).
- 500/transport → `unlockFailedMessage`.
- Server text never shown.

### AC5 — one action at a time across three COMPLIANCE actions

- Open Unlock step, then click Suspend: Suspend replaces it.
- Start Unlock request, then click Reinstate: no second request sent.
- All three buttons `aria-busy` while any request is in flight.

### AC6 — census and prior suites

- Client census rows updated.
- T56 pin updated.
- T85/T86 COMPLIANCE-matrix cases updated to expect three buttons and still pass.

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_adminUnlockAccount_matchesRoleMatrix.test.tsx` | T87 named suite |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Add `unlock` to `ActionName`, `ACTION_ORDER`, `OFFERED`, `KEYS`; add unlock branch to `confirmAction` |
| `frontend/src/features/admin/ComplianceAccountActions.tsx` | Add `unlock` to `ActionName`, `ACTION_ORDER`, `KEYS`; add unlock branch to `confirm` |
| `frontend/src/i18n/catalogue.ts` | Add ten `unlock*` keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add unlock rows for AccountLookup (reader) and ComplianceAccountActions (non-reader) |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 pin: AccountLookup methods/paths, ComplianceAccountActions paths/methods |
| `frontend/src/features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | Update COMPLIANCE matrix to expect three buttons |
| `frontend/src/features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx` | Update COMPLIANCE matrix to expect three buttons |

## 10 · Open questions resolved

| ID | Question | Resolution |
|---|---|---|
| OQ-T87-1 | Success copy | **"Any lockout on account {{accountUuid}} has been cleared."** True for every 200, locked or not; names no state. |
| OQ-T87-2 | ADMIN action order | `['activate', 'reinstate', 'unlock', 'suspend', 'delete']` — restore before restrict. |
| OQ-T87-3 | 409 line | Keep stateless `admin.unlockConflictMessage` on both surfaces; recorded as measured-unreachable today. |
| OQ-T87-4 | T85/T86 matrix cases | Append `Unlock` to the expected COMPLIANCE button list in both suites. |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Moving POST literal into shared helper breaks census | Keep literal calls in `AccountLookup.tsx` and `ComplianceAccountActions.tsx`. |
| COMPLIANCE reads/renders 200 body | COMPLIANCE branch never reads the body; spies assert it. |
| Three COMPLIANCE actions break the single in-flight guard | The existing `inFlight` ref and `busy` state already guard any number of actions. |
| ADMIN 200 body status not shown | Read the body with `sameAccount`, update `account`, and let the existing `FieldList` render the new status. |
| T85/T86 suites break | Update only their COMPLIANCE-matrix assertions to include Unlock. |

## 12 · Conclusion

T87 is a straightforward extension of the action-table pattern established in T85 and T86. ADMIN adds Unlock after Reinstate in the restore group; COMPLIANCE appends Unlock to its existing two-action table. The only novel design choice is the success copy, which is deliberately stateless and true whether or not the account was locked. All other invariants (literal calls per module, COMPLIANCE body unread, one guard per surface) remain unchanged.
