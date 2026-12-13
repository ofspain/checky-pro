<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T86 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T86 — `adminReinstateAccount` (`tasks.md:158`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding a second action to COMPLIANCE without letting it see the account

T86 is the second R27 operation and the first to make COMPLIANCE's surface a true action table. ADMIN simply adds `reinstate` to the existing `AccountLookup` action row. COMPLIANCE must evolve from a single-purpose suspend form into a surface that offers both **Suspend** and **Reinstate**, while still never reading the 200 body and never rendering anything from it.

The design must:
- keep the literal `POST` calls for each action inside `AccountLookup.tsx` and `ComplianceAccountActions.tsx`;
- ensure one in-flight guard per surface across all actions;
- snapshot the ID when the step opens, so a field edit after opening cannot change the target;
- read ADMIN's 200 body to update the shown account, but leave COMPLIANCE's body unread;
- keep T85's tests green with only the COMPLIANCE form-shape change argued.

## 2 · ADMIN surface: `AccountLookup.tsx`

### 2.1 Action model

```ts
type ActionName = 'activate' | 'reinstate' | 'suspend' | 'delete';

const ACTION_ORDER: readonly ActionName[] = ['activate', 'reinstate', 'suspend', 'delete'];
const OFFERED: Record<ActionName, (account: AccountResponse) => boolean> = {
  activate: (shown) => shown.status === 'PENDING_VERIFICATION',
  reinstate: (shown) => shown.status === 'SUSPENDED',
  suspend: (shown) => shown.status !== 'SUSPENDED' && shown.status !== 'DELETED',
  delete: (shown) => shown.status !== 'DELETED',
};
```

Order rationale (OQ-T86-2): routine before restrictive before terminal. `activate` and `reinstate` never coexist with each other or with `suspend`, so the visible order is only ever a subset; placing `reinstate` next to `suspend` makes the two state-changing operations adjacent when only one is visible.

### 2.2 Keys

Add a `reinstate` entry to `KEYS` with ten catalogue keys analogous to `suspend`.

### 2.3 Literal POST call

Add a `reinstate` branch to `confirmAction`:

```ts
if (name === 'reinstate') {
  void client.POST('/admin/accounts/{accountUuid}/reinstate', { params, parseAs: 'stream' })
    .then(async ({ response }) => settle(response.status, response.status === 200
      ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
}
```

The 200 body is read so the shown account updates to `ACTIVE` or `PENDING_VERIFICATION`, which withdraws Reinstate and offers Suspend again.

## 3 · COMPLIANCE surface: `ComplianceAccountActions.tsx`

### 3.1 New shape: action table with a validating form

OQ-T86-1 is resolved as: the `Form` submit **only validates** the ID; each action is an `ActionButton` that opens its own confirmation step on the current field value.

```ts
type ComplianceActionName = 'suspend' | 'reinstate';

type Pending = { action: ComplianceActionName; accountUuid: string } | null;
```

State:

```ts
const [accountUuid, setAccountUuid] = useState('');
const [pending, setPending] = useState<Pending>(null);
const [busyAction, setBusyAction] = useState<ComplianceActionName | null>(null);
const [outcome, setOutcome] = useState<Outcome | null>(null);
const inFlight = useRef(false);
```

### 3.2 Form submit (validation only)

```ts
function submit(): void {
  if (inFlight.current) return;
  setOutcome(null);
  if (!isValidUuid(accountUuid)) {
    setPending(null);
    setOutcome({ kind: 'invalid', accountUuid: '' });
  } else {
    setPending(null);
    setOutcome(null);
  }
}
```

Pressing Enter in the field now only validates. This is a deliberate break from T85's behaviour, argued in §6.

### 3.3 Opening an action step

```ts
function openStep(action: ComplianceActionName): void {
  if (inFlight.current) return;
  setOutcome(null);
  if (!isValidUuid(accountUuid)) {
    setPending(null);
    setOutcome({ kind: 'invalid', accountUuid: '' });
    return;
  }
  setPending({ action, accountUuid: accountUuid.trim() });
}
```

The ID is snapshotted into `pending.accountUuid`. Confirm always acts on that snapshot, not on the live field.

### 3.4 Confirm and busy state

```ts
function confirm(target: string, action: ComplianceActionName): void {
  if (inFlight.current) return;
  inFlight.current = true;
  setPending(null);
  setOutcome(null);
  setBusyAction(action);
  actionRef.current?.focus();
  const finish = (kind: Outcome['kind'] | null) => { /* ... */ };
  const path = action === 'suspend'
    ? '/admin/accounts/{accountUuid}/suspend'
    : '/admin/accounts/{accountUuid}/reinstate';
  void createAuthApi(tabSessionBoundary(navigate))
    .POST(path, { params: { path: { accountUuid: target } }, parseAs: 'stream' })
    .then(({ response }) => {
      if (response.status === 200) finish('succeeded');
      else if (response.status === 401) finish(null);
      else if (response.status === 404) finish('notFound');
      else if (response.status === 403) finish('forbidden');
      else if (response.status === 409) finish('conflict');
      else finish('failed');
    }, () => finish('failed'));
}
```

The body is never read. Busy applies to the action that is in flight (`busyAction`).

### 3.5 Rendering

```tsx
<>
  <Text>{t('admin.complianceExplanation')}</Text>
  <Form onSubmit={submit}>
    <TextField
      label={t('admin.complianceIdLabel')}
      value={accountUuid}
      onChange={setAccountUuid}
      aria-invalid={outcome?.kind === 'invalid'}
    />
    <SubmitButton ref={actionRef}>{t('admin.complianceValidateAction')}</SubmitButton>
  </Form>
  <ActionButton aria-busy={busyAction !== null} onClick={() => openStep('suspend')}>
    {t('admin.suspendAction')}
  </ActionButton>
  <ActionButton aria-busy={busyAction !== null} onClick={() => openStep('reinstate')}>
    {t('admin.reinstateAction')}
  </ActionButton>
  {pending !== null ? (
    <>
      <Text id={MESSAGE_ID}>{t(KEYS[pending.action].confirmMessage, { accountUuid: pending.accountUuid })}</Text>
      <ActionButton ref={cancelRef} aria-describedby={MESSAGE_ID} onClick={cancel}>
        {t(KEYS[pending.action].cancel)}
      </ActionButton>
      <ActionButton aria-describedby={MESSAGE_ID} onClick={() => confirm(pending.accountUuid, pending.action)}>
        {t(KEYS[pending.action].confirm)}
      </ActionButton>
    </>
  ) : null}
  <StatusRegion>
    {busyAction ? <Text>{t(KEYS[busyAction].submitting)}</Text> : null}
    {outcome ? /* ... */ : null}
  </StatusRegion>
</>
```

### 3.6 Focus management

- Step opens → focus to Cancel.
- Cancel → focus to the Form submit button (the only stable focus target now that there are multiple action buttons).
- Outcome → focus to the live-region line.

## 4 · Shared machinery

- `isValidUuid` from `accountUuid.ts` is reused unchanged.
- `ComplianceAccountActions` keeps its own state machine; no shared hook is extracted because the ADMIN and COMPLIANCE surfaces differ too much (ADMIN acts on a shown account, COMPLIANCE on a field value).
- The only shared catalogue keys are `admin.enterAccountId`, `admin.complianceIdLabel`, and `admin.complianceExplanation`.

## 5 · Census consequences

### 5.1 Client census

Add a `reader` row for `AccountLookup.tsx` and a `non-reader` row for `ComplianceAccountActions.tsx`, both `POST` `/admin/accounts/{accountUuid}/reinstate` with `streams: true`.

### 5.2 T56 pin

`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` must expect:
- `AccountLookup.tsx`: paths include `/admin/accounts/{accountUuid}/reinstate`; methods now include three `POST`s.
- `ComplianceAccountActions.tsx`: paths include `/admin/accounts/{accountUuid}/reinstate`; methods now include two `POST`s.

The number of admin modules remains exactly two.

## 6 · T85 suite impact

T85's COMPLIANCE tests currently drive Suspend through the Form's submit button. T86 changes that button to a validation-only action, so T85's suite must be updated:

| T85 helper/test | Change |
|---|---|
| `submitButton` | Remove or rename; no longer the action trigger. |
| `suspendById` | After `typeValue`, press the Suspend `ActionButton`, then Confirm. |
| "COMPLIANCE gets the ID form with Suspend, no lookup..." | Assert the Suspend action button is present instead of asserting the submit button label. |

This is the only T85 test change required. All T85 assertions about outcomes, body hiding, focus, and busy state remain valid because the action machinery is unchanged.

## 7 · Catalogue additions

```ts
admin: {
  // ... existing keys ...
  complianceValidateAction: 'Validate ID',
  reinstateAction: 'Reinstate this account',
  reinstateConfirmMessage: 'Account {{accountUuid}} will be reinstated.',
  reinstateCancelAction: 'Cancel',
  reinstateConfirmAction: 'Reinstate',
  reinstateSubmitting: 'Reinstating…',
  reinstatedMessage: 'Account {{accountUuid}} was reinstated.',
  reinstateNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
  reinstateForbiddenMessage: 'You do not have access to reinstate account {{accountUuid}}.',
  reinstateNoLongerSuspendedMessage: 'Account {{accountUuid}} is no longer suspended.',
  reinstateFailedMessage: 'Account {{accountUuid}} may not have been reinstated.',
  reinstateConflictMessage: 'Account {{accountUuid}} could not be reinstated in its current state.',
}
```

Note: `reinstateNoLongerSuspendedMessage` contains a state word and is used only by ADMIN (T28's source scan will see it in `AccountLookup.tsx`, which is allowed as the ADMIN module). COMPLIANCE uses `reinstateConflictMessage`, which names no state.

## 8 · Acceptance criteria design

### AC1 — matrix

| Roles | Rendered |
|---|---|
| `['ADMIN']` | `AccountLookup` with Reinstate only on `SUSPENDED`; no Reinstate on other statuses |
| `['COMPLIANCE']` | `ComplianceAccountActions` with ID field, Validate, Suspend, Reinstate |
| `['ADMIN', 'COMPLIANCE']` | `AccountLookup` only |

### AC2 — ADMIN reinstates the shown account

- Look up suspended A, change field to B, click Reinstate, Confirm.
- Assert one `POST /admin/accounts/A/reinstate`.
- On 200 `ACTIVE`: assert shown status is ACTIVE, Reinstate withdrawn, Suspend offered.
- On 200 `PENDING_VERIFICATION`: assert shown status is PENDING_VERIFICATION, Reinstate withdrawn, Activate offered.

### AC3 — COMPLIANCE reinstates by ID

- Type A, click Reinstate, Confirm.
- Assert one `POST /admin/accounts/A/reinstate` and no `GET`.
- Assert the 200 body is not parsed or rendered.
- Assert the success line names A and does not say ACTIVE or PENDING_VERIFICATION.

### AC4 — outcomes on both surfaces

- 404 → notFound line with UUID.
- 403 → forbidden line with UUID.
- 409 → ADMIN: `reinstateNoLongerSuspendedMessage`; COMPLIANCE: `reinstateConflictMessage`.
- 500/transport → `reinstateFailedMessage`.
- Server text never shown.

### AC5 — one action at a time across COMPLIANCE actions

- Open Reinstate step, then click Suspend: Suspend step does not open while Reinstate step is open.
- Start Reinstate request, then click Suspend: no second request sent.
- Start Suspend request, then click Reinstate: no second request sent.

### AC6 — census and T85 suite

- Client census rows updated.
- T56 pin updated.
- T85 suite updated for the new COMPLIANCE form shape and still passes.

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_adminReinstateAccount_matchesRoleMatrix.test.tsx` | T86 named suite |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Add `reinstate` to `ActionName`, `ACTION_ORDER`, `OFFERED`, `KEYS`; add reinstate branch to `confirmAction` |
| `frontend/src/features/admin/ComplianceAccountActions.tsx` | Redesign as action table: validating Form + Suspend/Reinstate action buttons; shared in-flight guard |
| `frontend/src/i18n/catalogue.ts` | Add `complianceValidateAction` and ten `reinstate*` keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add reinstate rows for AccountLookup (reader) and ComplianceAccountActions (non-reader) |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 pin: AccountLookup methods/paths, ComplianceAccountActions paths/methods |
| `frontend/src/features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | Update COMPLIANCE helpers to use the Suspend action button instead of Form submit |

## 10 · Open questions resolved

| ID | Question | Resolution |
|---|---|---|
| OQ-T86-1 | COMPLIANCE form shape | **Action table**: Form submit validates only; Suspend and Reinstate are separate `ActionButton`s opening their own steps on the snapshotted ID. |
| OQ-T86-2 | ADMIN action order | `['activate', 'reinstate', 'suspend', 'delete']` — routine before restrictive before terminal. |
| OQ-T86-3 | Copy for 200 and 409 | ADMIN success: `reinstatedMessage` (no state); ADMIN 409: `reinstateNoLongerSuspendedMessage` (state word, allowed in ADMIN module); COMPLIANCE 409: `reinstateConflictMessage` (no state). |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Moving POST literal into shared helper breaks census | Keep literal calls in `AccountLookup.tsx` and `ComplianceAccountActions.tsx`. |
| COMPLIANCE reads/renders 200 body | COMPLIANCE branch never reads the body; spies assert it. |
| Two COMPLIANCE actions break the single in-flight guard | One `inFlight` ref and one `busyAction` state guard all action buttons and confirm. |
| T85 suite breaks | Update T85's COMPLIANCE helpers to press the Suspend action button; argued in review. |
| ADMIN 409 copy contains state word and triggers T28 | Used only in `AccountLookup.tsx`, which is already exempt as the ADMIN module. |

## 12 · Conclusion

T86 adds Reinstate to both surfaces. ADMIN's change is a straightforward extension of T84/T85's action table. COMPLIANCE's change is larger: the single-action form becomes an action table where the Form only validates and each operation has its own button and confirmation step. The key invariants are preserved: literal calls per module, COMPLIANCE never reads the body, one in-flight guard per surface, and the ID is snapshotted when the step opens.
