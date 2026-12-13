<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T85 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T85 — `adminSuspendAccount` (`tasks.md:157`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: one operation, two surfaces, different trust levels

T85 is the first task where COMPLIANCE acts on an account. ADMIN still acts through T84's lookup result; COMPLIANCE acts by typing an account ID and confirming, without ever seeing the account's state. The same `POST /admin/accounts/{accountUuid}/suspend` endpoint is reached from two different UI surfaces and two different production modules.

The design must:
- keep `AccountLookup.tsx` as the ADMIN-only surface;
- add a new COMPLIANCE-only surface under `features/admin/`;
- share the confirmation/in-flight/outcome machinery without moving the literal HTTP calls out of the two modules (the client census and T56's module pin depend on where the literals live);
- ensure COMPLIANCE never renders anything from the 200 body (email, status);
- update T56's pin to expect exactly two production modules with admin literals.

## 2 · Role matrix in `AdminScreen`

```tsx
export function AdminScreen() {
  // ... existing heading/explanation/focus ...
  const roles = currentRoles();
  const isAdmin = hasRole(roles, 'ADMIN');
  const isCompliance = hasRole(roles, 'COMPLIANCE');
  return (
    <Screen>
      <Heading ref={headingRef}>{t('admin.heading')}</Heading>
      <Text>{t('admin.explanation')}</Text>
      {isAdmin ? <AccountLookup /> : null}
      {isCompliance && !isAdmin ? <ComplianceAccountActions /> : null}
    </Screen>
  );
}
```

- **ADMIN only** or **ADMIN+COMPLIANCE**: `AccountLookup` renders. ADMIN wins. COMPLIANCE does not see the ID-only form.
- **COMPLIANCE only**: `ComplianceAccountActions` renders. No lookup field, no `GET`.
- **Neither** is impossible here because `AdminRoute` already gates the screen.

## 3 · Adding Suspend to `AccountLookup`

### 3.1 Action availability

Extend `ActionName` and the availability table:

```ts
type ActionName = 'activate' | 'delete' | 'suspend';

const ACTION_ORDER: readonly ActionName[] = ['activate', 'suspend', 'delete'];
const OFFERED: Record<ActionName, (account: AccountResponse) => boolean> = {
  activate: (shown) => shown.status === 'PENDING_VERIFICATION',
  suspend: (shown) => ['ACTIVE', 'LOCKED', 'PENDING_VERIFICATION'].includes(shown.status),
  delete: (shown) => shown.status !== 'DELETED',
};
```

Order: Activate (routine), Suspend (restrictive), Delete (terminal). This order is defensible and can be argued in the freeze.

### 3.2 Per-action keys

Add a `suspend` entry to `KEYS` with ten catalogue keys analogous to `activate`:

```ts
suspend: {
  action: 'admin.suspendAction', confirmMessage: 'admin.suspendConfirmMessage',
  cancel: 'admin.suspendCancelAction', confirm: 'admin.suspendConfirmAction',
  submitting: 'admin.suspendSubmitting', succeeded: 'admin.suspendedMessage',
  notFound: 'admin.suspendNotFoundMessage', forbidden: 'admin.suspendForbiddenMessage',
  conflict: 'admin.suspendConflictMessage', failed: 'admin.suspendFailedMessage',
}
```

### 3.3 Literal POST call

Add a `suspend` branch to `confirmAction`:

```ts
if (name === 'activate') {
  // existing activate branch
} else if (name === 'suspend') {
  void client.POST('/admin/accounts/{accountUuid}/suspend', { params, parseAs: 'stream' })
    .then(async ({ response }) => settle(response.status, response.status === 200
      ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
} else {
  // existing delete branch
}
```

The 200 body is read to update the shown account, so the census row for this module is `reader` / `streams: true`.

## 4 · The COMPLIANCE surface: `ComplianceAccountActions.tsx`

### 4.1 Component shape

```tsx
export function ComplianceAccountActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [accountUuid, setAccountUuid] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<{ kind: OutcomeKind; accountUuid: string } | null>(null);
  const inFlight = useRef(false);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  // focus effects analogous to AccountLookup

  function submit(): void {
    if (!isValidUuid(accountUuid)) {
      setOutcome({ kind: 'invalid', accountUuid: '' });
      return;
    }
    openStep();
  }

  function openStep(): void {
    if (inFlight.current) return;
    setOutcome(null);
    setConfirming(true);
  }

  function cancel(): void {
    setConfirming(false);
    submitButtonRef.current?.focus();
  }

  function confirm(): void {
    if (inFlight.current) return;
    const target = accountUuid.trim();
    inFlight.current = true;
    setConfirming(false);
    setOutcome(null);
    setBusy(true);
    submitButtonRef.current?.focus();
    const finish = (kind: OutcomeKind | null) => {
      inFlight.current = false;
      setBusy(false);
      if (kind === null) return;
      setOutcome({ kind, accountUuid: target });
    };
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/admin/accounts/{accountUuid}/suspend', { params: { path: { accountUuid: target } }, parseAs: 'stream' })
      .then(({ response }) => {
        if (response.status === 200) finish('succeeded');
        else if (response.status === 401) finish(null);
        else if (response.status === 404) finish('notFound');
        else if (response.status === 403) finish('forbidden');
        else if (response.status === 409) finish('conflict');
        else finish('failed');
      }, () => finish('failed'));
  }

  // render form, status region with busy/outcome, confirmation step
}
```

### 4.2 The 200 body is never read

The COMPLIANCE branch checks `response.status === 200` and does **not** call `response.json()`. This satisfies AC3: the body may contain email and status, but neither appears in the DOM. The census row for this module is `non-reader` / `streams: true`.

### 4.3 Validation

COMPLIANCE uses the same `isValidUuid` rule as the lookup (T82). An invalid ID shows the same validation line and sends no request.

## 5 · Shared machinery: what to extract

The brief proposes sharing the step/guard/outcome machinery (OQ-T85-2). The parts that can safely be shared without confusing the census are:

- `isValidUuid` and `UUID_RE`: already a module-level helper in `AccountLookup`; move to a small `features/admin/accountUuid.ts`.
- `ActionOutcome` type and the `kind → catalogue key` mapping: shareable if it stays type-level and key-string-only.
- Focus helpers or the `FocusHolder` component: already in `app/ui`.

What **must not** be shared in a way that hides the literal call:
- The `POST` call itself. Both modules must contain their own literal `client.POST('/admin/accounts/{accountUuid}/suspend', …)` so the census sees both.

A minimal shared hook could manage the confirmation/buzzy/outcome refs and render helpers, but the actual API call stays in each component. For Phase 3 the safer proposal is to **duplicate the small confirmation/outcome state block** in `ComplianceAccountActions` rather than over-abstract, and extract only the UUID validation helper and the `ActionOutcome` type. This keeps T84's tests unchanged and keeps census attribution clear.

## 6 · Census consequences

### 6.1 Client census

`generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` currently lists one `POST` row for `AccountLookup.tsx` (activate). After T85 it needs:

| File | Method | Path | kind | streams |
|---|---|---|---|---|
| `features/admin/AccountLookup.tsx` | `POST` | `/admin/accounts/{accountUuid}/activate` | `reader` | `true` |
| `features/admin/AccountLookup.tsx` | `POST` | `/admin/accounts/{accountUuid}/suspend` | `reader` | `true` |
| `features/admin/ComplianceAccountActions.tsx` | `POST` | `/admin/accounts/{accountUuid}/suspend` | `non-reader` | `true` |

The census sorts by file then method, so both `AccountLookup` rows precede the `ComplianceAccountActions` row.

### 6.2 T56 pin

`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` currently expects:
- exactly one module: `features/admin/AccountLookup.tsx`;
- two paths: `/admin/accounts/{accountUuid}`, `/admin/accounts/{accountUuid}/activate`;
- three methods: `DELETE`, `GET`, `POST`.

After T85 it must expect:
- exactly two modules: `features/admin/AccountLookup.tsx`, `features/admin/ComplianceAccountActions.tsx`;
- three paths: `/admin/accounts/{accountUuid}`, `/admin/accounts/{accountUuid}/activate`, `/admin/accounts/{accountUuid}/suspend`;
- three methods across both modules: `DELETE`, `GET`, `POST` (no new HTTP method).

## 7 · Catalogue additions

```ts
admin: {
  // ... existing keys ...
  suspendAction: 'Suspend this account',
  suspendConfirmMessage: 'Account {{accountUuid}} will be suspended.',
  suspendCancelAction: 'Cancel',
  suspendConfirmAction: 'Suspend',
  suspendSubmitting: 'Suspending…',
  suspendedMessage: 'Account {{accountUuid}} was suspended.',
  suspendNotFoundMessage: 'No account was found with ID {{accountUuid}}.',
  suspendForbiddenMessage: 'You do not have access to suspend account {{accountUuid}}.',
  suspendConflictMessage: 'Account {{accountUuid}} could not be suspended in its current state.',
  suspendFailedMessage: 'Account {{accountUuid}} may not have been suspended.',
}
```

The COMPLIANCE lines deliberately name only the UUID, not the account's email or status, so the 200 body is never reflected in the DOM.

## 8 · Acceptance criteria design

### AC1 — role and status matrix

| Roles | Rendered |
|---|---|
| `['ADMIN']` | `AccountLookup` with Suspend offered on `ACTIVE`, `LOCKED`, `PENDING_VERIFICATION`; no Suspend on `SUSPENDED`, `DELETED` |
| `['COMPLIANCE']` | `ComplianceAccountActions` with ID field and Suspend; no lookup field; no `GET` sent |
| `['ADMIN', 'COMPLIANCE']` | `AccountLookup` only; no `ComplianceAccountActions` |

### AC2 — ADMIN target and 200 handling

- Look up A, change field to B, click Suspend, Confirm.
- Assert one `POST /admin/accounts/A/suspend`.
- On 200 `SUSPENDED`, assert the `FieldList` updates to `admin.statusSuspended`.
- Assert Suspend button is gone (status is SUSPENDED).

### AC3 — COMPLIANCE target and 200 handling

- Type A into the ID field, click Suspend, Confirm.
- Assert one `POST /admin/accounts/A/suspend` and no `GET`.
- On 200, assert `admin.suspendedMessage` with A is shown, focused, and no email/status from the body appears.
- The 200 body is intentionally not read.

### AC4 — outcome lines name the UUID and never echo server text

For both surfaces:
- 404 → `admin.suspendNotFoundMessage` with UUID.
- 403 → `admin.suspendForbiddenMessage` with UUID.
- 409 → `admin.suspendConflictMessage` with UUID.
- 500/transport → `admin.suspendFailedMessage` with UUID.

For COMPLIANCE specifically, assert the body fields `email` and `status` are not in the DOM even on 200.

### AC5 — busy and superseded requests

For both surfaces:
- Busy line appears while the request is in flight.
- The action button has `aria-busy="true"`.
- A second press while busy sends nothing.
- A new lookup (ADMIN) or a new ID submit (COMPLIANCE) supersedes a pending request.

### AC6 — census and pin

- Client census rows updated from their own failures.
- T56 pin updated to exactly two modules, three paths, three methods.
- T28's D-033 control still proves the lookup is ADMIN-only (it already asserts `AccountLookup` is the only module with `/admin/` literals for GET; now there will be a second module but it has no GET).

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_adminSuspendAccount_matchesRoleMatrix.test.tsx` | T85 named suite |
| `frontend/src/features/admin/ComplianceAccountActions.tsx` | COMPLIANCE ID-only suspend surface |
| `frontend/src/features/admin/accountUuid.ts` | Shared `UUID_RE` / `isValidUuid` (optional extraction) |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Add `suspend` to `ActionName`, `ACTION_ORDER`, `OFFERED`, `KEYS`; add suspend branch to `confirmAction` |
| `frontend/src/features/admin/AdminScreen.tsx` | Render `ComplianceAccountActions` for COMPLIANCE-only; keep `AccountLookup` for ADMIN |
| `frontend/src/i18n/catalogue.ts` | Add ten `admin.suspend*` keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add suspend rows for AccountLookup (reader) and ComplianceAccountActions (non-reader) |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 pin: two modules, three paths, three methods |

## 10 · Open questions

| ID | Question | Proposed resolution |
|---|---|---|
| OQ-T85-1 | COMPLIANCE 409 copy | **"Account {{accountUuid}} could not be suspended in its current state."** (names no state) |
| OQ-T85-2 | Share machinery between lookup actions and COMPLIANCE form | Extract only `isValidUuid`/`UUID_RE` and outcome types; keep literal API calls in each module for census visibility |
| OQ-T85-3 | COMPLIANCE existence probe (404) | Recorded; the SPA shows the same 404 line regardless |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Moving the POST literal into a shared helper breaks the census | Keep literal calls in `AccountLookup.tsx` and `ComplianceAccountActions.tsx`. |
| COMPLIANCE renders email/status from 200 body | COMPLIANCE branch never reads the body; assertions deny those strings in the DOM. |
| ADMIN+COMPLIANCE sees both surfaces | `AdminScreen` renders `ComplianceAccountActions` only when `!isAdmin && isCompliance`. |
| T56 pin fails because a shared helper has an admin literal | No shared helper contains admin endpoint literals. |
| T84/T83 suites break | Do not change existing action names, order semantics, or Delete/Activate behaviour. |

## 12 · Conclusion

T85 splits `adminSuspendAccount` across two surfaces: the existing ADMIN lookup and a new COMPLIANCE ID-only form. The key design decisions are: (1) ADMIN wins when both roles are present; (2) each module keeps its own literal `POST /admin/accounts/{accountUuid}/suspend` so the census and T56 pin remain meaningful; (3) COMPLIANCE never reads the 200 body, so no account state leaks; (4) only minimal machinery (UUID validation, outcome types) is shared to avoid confusing the census scanners.
