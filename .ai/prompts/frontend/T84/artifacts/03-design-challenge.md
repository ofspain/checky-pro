<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T84 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T84 — `adminActivateAccount` (`tasks.md:156`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: generalising one admin action into two

T83 built a destructive action (Delete) on T82's lookup result. T84 adds a state-changing action (Activate) for `PENDING_VERIFICATION` accounts. The design problem is whether to duplicate T83's machinery or generalise it now, behind T83's unchanged suite. The brief proposes generalisation (OQ-T84-2), because T85-T87 will add three more actions on the same screen and duplicating the step/in-flight/outcome plumbing five times is unmaintainable.

The chosen approach is a **single, action-keyed state machine inside `AccountLookup.tsx`**. It keeps T83's observable behaviour identical while making Delete and Activate share the confirmation, busy, and outcome flows. A future task can extract it into a separate module without changing tests.

## 2 · Which actions are shown when

| Shown status | Delete | Activate |
|---|---|---|
| `PENDING_VERIFICATION` | yes | yes |
| `ACTIVE` | yes | no |
| `LOCKED` | yes | no |
| `SUSPENDED` | yes | no |
| `DELETED` | no | no |
| unknown | yes | no |

Activate is the only action whose predicate is a single status. Delete's predicate remains "not DELETED". This table becomes a small config object so T85-T87 can add rows without rewriting logic.

## 3 · Generalised action state

Replace T83's delete-specific state with action-keyed state:

```ts
type ActionName = 'delete' | 'activate';

type ActionOutcome = {
  action: ActionName;
  kind: 'succeeded' | 'notFound' | 'forbidden' | 'conflict' | 'failed';
  accountUuid: string;
};
```

```ts
const [confirmingAction, setConfirmingAction] = useState<ActionName | null>(null);
const [actionInFlight, setActionInFlight] = useState<ActionName | null>(null);
const [actionOutcome, setActionOutcome] = useState<ActionOutcome | null>(null);
const actionButtonRefs = useRef<Record<ActionName, HTMLButtonElement | null>>({ delete: null, activate: null });
const cancelActionRef = useRef<HTMLButtonElement>(null);
const actionOutcomeRef = useRef<HTMLDivElement>(null);
```

T83's `deleteInFlight` ref becomes `actionInFlight` state so the render can disable both buttons while either action is busy. The generation counter stays shared across lookup and all actions.

## 4 · Action configuration

Each action declares its predicate, HTTP method, path, and catalogue keys:

```ts
const ACTIONS: Record<ActionName, {
  predicate: (account: AccountResponse) => boolean;
  method: 'DELETE' | 'POST';
  path: (target: string) => string;
  messageId: string;
  confirmMessageKey: string;
  submittingKey: string;
  succeededKey: string;
  notFoundKey: string;
  forbiddenKey: string;
  conflictKey: string;
  failedKey: string;
}> = {
  delete: {
    predicate: (a) => a.status !== 'DELETED',
    method: 'DELETE',
    path: () => '/admin/accounts/{accountUuid}',
    messageId: 'admin-delete-message',
    confirmMessageKey: 'admin.deleteConfirmMessage',
    submittingKey: 'admin.deleteSubmitting',
    succeededKey: 'admin.deletedMessage',
    notFoundKey: 'admin.deleteNotFoundMessage',
    forbiddenKey: 'admin.deleteForbiddenMessage',
    conflictKey: 'admin.deleteAlreadyDeletedMessage',
    failedKey: 'admin.deleteFailedMessage',
  },
  activate: {
    predicate: (a) => a.status === 'PENDING_VERIFICATION',
    method: 'POST',
    path: () => '/admin/accounts/{accountUuid}/activate',
    messageId: 'admin-activate-message',
    confirmMessageKey: 'admin.activateConfirmMessage',
    submittingKey: 'admin.activateSubmitting',
    succeededKey: 'admin.activatedMessage',
    notFoundKey: 'admin.activateNotFoundMessage',
    forbiddenKey: 'admin.activateForbiddenMessage',
    conflictKey: 'admin.activateNoLongerPendingMessage',
    failedKey: 'admin.activateFailedMessage',
  },
};
```

This keeps the render and request logic generic while preserving each action's wording and availability.

## 5 · Confirmation and request flow

### 5.1 Opening a step

```ts
function openAction(name: ActionName): void {
  if (actionInFlight !== null) return;
  setActionOutcome(null);
  setConfirmingAction(name);
}
```

### 5.2 Cancelling

```ts
function cancelAction(): void {
  setConfirmingAction(null);
  actionButtonRefs.current[confirmingAction!]?.focus();
}
```

### 5.3 Confirming

```ts
function confirmAction(name: ActionName, target: string): void {
  if (actionInFlight !== null) return;
  actionInFlightRef.current = name;
  setActionInFlight(name);
  generation.current += 1;
  const issued = generation.current;
  setConfirmingAction(null);
  setActionOutcome(null);
  actionButtonRefs.current[name]?.focus();

  const config = ACTIONS[name];
  const finish = (kind: ActionOutcome['kind'] | null, replacement: AccountResponse | null = null) => {
    actionInFlightRef.current = null;
    if (generation.current !== issued) return;
    setActionInFlight(null);
    if (kind === null) return;
    if (replacement) setAccount(replacement);
    else {
      setAccount(null);
      setStatus('idle');
    }
    setActionOutcome({ action: name, kind, accountUuid: target });
  };

  void createAuthApi(tabSessionBoundary(navigate))
    [config.method](config.path(target), { params: { path: { accountUuid: target } }, parseAs: 'stream' })
    .then(async ({ response }) => {
      if (response.status === 200) {
        const body = await response.clone().json().catch(() => undefined) as unknown;
        finish('succeeded', sameAccount(body, target));
      } else if (response.status === 401) finish(null);
      else if (response.status === 404) finish('notFound');
      else if (response.status === 403) finish('forbidden');
      else if (response.status === 409) finish('conflict');
      else finish('failed');
    }, () => finish('failed'));
}
```

Note: `actionInFlightRef` (a ref shadowing the state) is kept so the open/cancel handlers can check synchronously without waiting for a React render.

### 5.4 Lookup supersedes everything

```ts
function submit(): void {
  generation.current += 1;
  setConfirmingAction(null);
  setActionOutcome(null);
  setActionInFlight(null);
  actionInFlightRef.current = null;
  // ... existing lookup logic
}
```

## 6 · Rendering plan

### 6.1 Action buttons

Under the `FieldList`, render one button for each action whose predicate passes:

```tsx
{status === 'result' && account ? (
  <>
    {(Object.keys(ACTIONS) as ActionName[]).filter((name) => ACTIONS[name].predicate(account)).map((name) => (
      <ActionButton
        key={name}
        ref={(button) => { actionButtonRefs.current[name] = button; }}
        aria-busy={actionInFlight !== null}
        onClick={() => openAction(name)}
      >
        {t(ACTIONS[name].actionLabelKey)}
      </ActionButton>
    ))}
    {confirmingAction ? (
      <>
        <Text id={ACTIONS[confirmingAction].messageId}>
          {t(ACTIONS[confirmingAction].confirmMessageKey, { accountUuid: account.accountUuid })}
        </Text>
        <ActionButton ref={cancelActionRef} aria-describedby={ACTIONS[confirmingAction].messageId} onClick={cancelAction}>
          {t('admin.actionCancelAction')}
        </ActionButton>
        <ActionButton aria-describedby={ACTIONS[confirmingAction].messageId} onClick={() => confirmAction(confirmingAction, account.accountUuid)}>
          {t(ACTIONS[confirmingAction].confirmActionKey)}
        </ActionButton>
      </>
    ) : null}
  </>
) : null}
```

### 6.2 Busy line and outcome

Inside `StatusRegion`:

```tsx
{actionInFlight ? <Text>{t(ACTIONS[actionInFlight].submittingKey)}</Text> : null}
{actionOutcome ? (
  <FocusHolder ref={actionOutcomeRef}>
    <Text>{actionLine(actionOutcome)}</Text>
  </FocusHolder>
) : null}
```

### 6.3 Focus effects

```ts
useEffect(() => {
  if (confirmingAction) cancelActionRef.current?.focus();
}, [confirmingAction]);

useEffect(() => {
  if (actionOutcome) actionOutcomeRef.current?.focus();
}, [actionOutcome]);
```

## 7 · Catalogue additions

```ts
admin: {
  // ... existing keys ...
  activateAction: 'Activate this account',
  activateConfirmMessage: 'Account {{accountUuid}} will be activated and marked as email-verified.',
  activateCancelAction: 'Cancel',
  activateConfirmAction: 'Activate',
  activateSubmitting: 'Activating…',
  activatedMessage: 'Account {{accountUuid}} was activated.',
  activateNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
  activateForbiddenMessage: 'You do not have access to activate account {{accountUuid}}.',
  activateNoLongerPendingMessage: 'Account {{accountUuid}} is no longer waiting for verification.',
  activateFailedMessage: 'Account {{accountUuid}} may not have been activated.',
  // T83's Cancel/Confirm keys can be shared as generic action keys, or kept separate.
}
```

To avoid duplicating "Cancel"/"Confirm" keys, introduce generic `admin.actionCancelAction` and `admin.actionConfirmAction`, or reuse the existing `admin.deleteCancelAction` / `admin.deleteConfirmAction`. The safer choice for T84 is to keep each action's keys separate so future actions can diverge; T85-T87 can then be generalised if they stay identical.

## 8 · API contract

`POST /admin/accounts/{accountUuid}/activate` (`auth.ts:231-241, 1028-1049`) returns `200` with an `AccountResponse`. The request body is empty. On 200 the body is parsed; on every other status only the status code is inspected.

## 9 · Acceptance criteria design

### AC1 — Activate offered iff status is `PENDING_VERIFICATION`

- Look up a `PENDING_VERIFICATION` account: both Delete and Activate buttons present.
- Look up `ACTIVE`, `LOCKED`, `SUSPENDED`, `DELETED`, and unknown-status accounts: Delete present (if not DELETED), Activate absent.
- COMPLIANCE sees no lookup and therefore no Activate (covered by T83/T82 matrix).

### AC2 — target is the shown account, never the field

- Look up A (`PENDING_VERIFICATION`), change field to B, click Activate, Confirm.
- Assert the `POST` path ends in `/A/activate`, not `/B/activate`.

### AC3 — 200 updates state and announces

- 200 returns `ACTIVE` / `emailVerified: true`.
- Assert `FieldList` shows `admin.statusActive` and `admin.emailVerified`.
- Assert Activate button is gone.
- Assert `admin.activatedMessage` with the UUID is in the live region and focused.

### AC4 — other outcomes name the UUID and never echo server text

- 404 → `admin.activateNotFoundMessage` with UUID.
- 403 → `admin.activateForbiddenMessage` with UUID.
- 409 → `admin.activateNoLongerPendingMessage` with UUID.
- 500/transport → `admin.activateFailedMessage` with UUID.
- Each clears the result, is announced and focused, and denies server title/detail.

### AC5 — busy and mutual exclusion

- While Activate is in flight, `admin.activateSubmitting` is in the region, both action buttons have `aria-busy="true"`, and clicking either Delete or Activate opens no step.
- A second Confirm click sends only one request.
- A lookup started during the action supersedes it (generation bump).

### AC6 — catalogue and census

- Assert every new catalogue key renders through `t()` and no key name leaks.
- Add `POST` row for `features/admin/AccountLookup.tsx` in `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` with `reader` / `streams: true`.
- Update T56 pin: two paths (`/admin/accounts/{accountUuid}` and `/admin/accounts/{accountUuid}/activate`), three methods (`GET`, `DELETE`, `POST`), one module.

## 10 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_adminActivateAccount_matchesRoleMatrix.test.tsx` | T84 named suite |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Generalise delete machinery into action-keyed state; add Activate |
| `frontend/src/i18n/catalogue.ts` | Add activate keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add POST activate row |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 pin: two paths, three methods, one module |

## 11 · Open questions

| ID | Question | Proposed resolution |
|---|---|---|
| OQ-T84-1 | Should activation require confirmation? | **Yes.** Inline Cancel/Confirm, Cancel focused, message notes it marks email verified. |
| OQ-T84-2 | Generalise T83's machinery or duplicate? | **Generalise now**, action-keyed state inside `AccountLookup.tsx`, behind T83's unchanged suite. |
| OQ-T84-3 | What does 409 mean? | "No longer waiting for verification" (any non-pending state), not "already active". |
| OQ-T84-4 | COMPLIANCE's actions ahead (T85-T87) | Not this task; ensure the generalised machinery does not assume ADMIN-only actions live on `AccountLookup`. |

## 12 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Refactoring Delete breaks T83's suite | Keep observable behaviour identical; run T83 named suite after refactor. |
| Activate and Delete can both open at once | `confirmingAction` is a single value; opening one closes the other. |
| Busy state of one action does not block the other | `actionInFlight` is shared; both buttons check it. |
| T56 pin becomes too permissive | Assert the exact set of paths and methods, not just counts. |
| Path literal drifts | Continue using `params.path` with generated client. |

## 13 · Conclusion

T84 extends `AccountLookup` with a second admin action. The key design decision is to generalise T83's confirmation/in-flight/outcome machinery into an action-keyed state machine, adding Activate without duplicating code and without changing T83's observable behaviour. The next paths to add (T85-T87) will follow the same pattern by extending the `ACTIONS` config and the predicate table.
