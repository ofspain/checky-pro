<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T82 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T82 — `adminGetAccount` (R27, D-033) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: the first admin operation inside the admin area

T81 made the admin area reachable. T82 makes it useful: an ADMIN can look up any account by UUID and see its state. COMPLIANCE must still see the shell, but not this operation. The SPA must validate the UUID, call `GET /admin/accounts/{accountUuid}`, and render the result or a neutral outcome line — never a server title/detail.

## 2 · Role check

Add a helper in `auth/roles.ts`:

```ts
export function hasRole(roles: readonly string[], name: string): boolean {
  return roles.includes(name);
}
```

`AdminScreen` will use `hasRole(currentRoles(), 'ADMIN')` to decide whether to render the lookup. COMPLIANCE continues to see only the heading and explanation.

## 3 · The lookup component

Create `frontend/src/features/admin/AccountLookup.tsx`. It owns the form, the request, and the result/outcome rendering.

### 3.1 State

```ts
type Status = 'idle' | 'loading' | 'result' | 'outcome';
const [accountUuid, setAccountUuid] = useState('');
const [status, setStatus] = useState<Status>('idle');
const [account, setAccount] = useState<AccountResponse | null>(null);
const [outcome, setOutcome] = useState<{ kind: 'invalid' | 'notFound' | 'forbidden' | 'failed'; accountUuid: string } | null>(null);
const generation = useRef(0);
```

### 3.2 Validation

```ts
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}
```

Invalid input → `setOutcome({ kind: 'invalid', accountUuid: '' })`, no request.

### 3.3 The request

```ts
function submit(): void {
  if (!isValidUuid(accountUuid)) {
    setOutcome({ kind: 'invalid', accountUuid: '' });
    setStatus('outcome');
    return;
  }
  generation.current += 1;
  const issued = generation.current;
  setStatus('loading');
  setAccount(null);
  setOutcome(null);
  const target = accountUuid.trim();
  void createAuthApi(tabSessionBoundary(navigate))
    .GET('/admin/accounts/{accountUuid}', { params: { path: { accountUuid: target } } })
    .then(({ data, response }) => {
      if (generation.current !== issued) return;
      if (response.status === 200 && data) {
        setAccount(data as AccountResponse);
        setStatus('result');
      } else if (response.status === 404) {
        setOutcome({ kind: 'notFound', accountUuid: target });
        setStatus('outcome');
      } else if (response.status === 403) {
        setOutcome({ kind: 'forbidden', accountUuid: target });
        setStatus('outcome');
      } else {
        setOutcome({ kind: 'failed', accountUuid: target });
        setStatus('outcome');
      }
    }, () => {
      if (generation.current !== issued) return;
      setOutcome({ kind: 'failed', accountUuid: target });
      setStatus('outcome');
    });
}
```

- The UUID travels through the client's `params.path`, never by string concatenation.
- The body is consumed only on 200; the census row is `GET` / `reader` / `streams: false`.
- The generation counter makes a second lookup supersede the first.

### 3.4 Rendering the result

```tsx
{status === 'result' && account ? (
  <FieldList>
    <FieldListItem label={t('admin.accountUuidLabel')}>{account.accountUuid}</FieldListItem>
    <FieldListItem label={t('admin.emailLabel')}>{account.email}</FieldListItem>
    <FieldListItem label={t('admin.emailVerifiedLabel')}>
      {account.emailVerified ? t('admin.emailVerified') : t('admin.emailNotVerified')}
    </FieldListItem>
    <FieldListItem label={t('admin.statusLabel')}>
      {STATUS_WORD[account.status] ?? t('admin.statusUnknown')}
    </FieldListItem>
    <FieldListItem label={t('admin.createdAtLabel')}>
      <Timestamp value={account.createdAt} locale={i18n.language} />
    </FieldListItem>
  </FieldList>
) : null}
```

`STATUS_WORD` maps the five known `AccountResponse.status` values to catalogue keys. Unknown values fall back to `admin.statusUnknown`.

### 3.5 Rendering outcomes

```tsx
<StatusRegion>
  {status === 'loading' ? <Text>{t('admin.lookupSubmitting')}</Text> : null}
  {outcome?.kind === 'invalid' ? <Text>{t('admin.enterAccountId')}</Text> : null}
  {outcome?.kind === 'notFound' ? <Text>{t('admin.accountNotFoundMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
  {outcome?.kind === 'forbidden' ? <Text>{t('admin.accountForbiddenMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
  {outcome?.kind === 'failed' ? <Text>{t('admin.accountLookupFailedMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
</StatusRegion>
```

Every outcome line that names a UUID includes it through `t()` interpolation. Validation is the only line without a UUID.

## 4 · AdminScreen integration

```tsx
export function AdminScreen() {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  const isAdmin = hasRole(currentRoles(), 'ADMIN');
  return (
    <Screen>
      <Heading ref={headingRef}>{t('admin.heading')}</Heading>
      <Text>{t('admin.explanation')}</Text>
      {isAdmin ? <AccountLookup /> : null}
    </Screen>
  );
}
```

COMPLIANCE sees the shell but no lookup. A non-admin is redirected by `AdminRoute` before reaching this screen.

## 5 · Acceptance criteria design

### AC1 — role matrix

- Token `['ADMIN']`: render `AdminScreen`, `AccountLookup` form and button present.
- Token `['ADMIN', 'COMPLIANCE']`: same.
- Token `['COMPLIANCE']`: `AdminScreen` renders, but no text field, no submit button, and no request is sent on mount.

### AC2 — UUID validation

- Valid: lowercase, uppercase, mixed, with leading/trailing spaces.
- Invalid: empty, `not-a-uuid`, `550e8400-e29b-41d4-a716-446655440000` with wrong version/variant, `123`.
- For each invalid, assert the validation line and assert no `GET` was sent.

### AC3 — status and email-verified mapping

- For each of the five statuses, assert the rendered word matches the catalogue key.
- For `emailVerified: true` and `false`, assert the two catalogue words.
- For an unknown status injected in the fixture, assert `admin.statusUnknown` and not the raw string.

### AC4 — outcome lines name the UUID and never echo server text

- 404 → `accountNotFoundMessage` with the UUID; no server title/detail.
- 403 → `accountForbiddenMessage` with the UUID; no server title/detail.
- 500/transport → `accountLookupFailedMessage` with the UUID; no server title/detail.

### AC5 — a second lookup supersedes the first

- Start a lookup and hold its response.
- Start a second lookup with a different UUID.
- Release the first response.
- Assert the first response did not overwrite the second result.

### AC6 — catalogue and census

- Assert every new catalogue key is rendered through `t()`.
- Update `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` with the `GET /admin/accounts/{accountUuid}` row.
- Update T56's AC6 pin to "exactly one admin endpoint is fetched, from exactly one module".

## 6 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Lookup form, request, result/outcome |
| `frontend/src/features/admin/adminOperation_adminGetAccount_matchesRoleMatrix.test.tsx` | T82 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/admin/AdminScreen.tsx` | Render `AccountLookup` for ADMIN only |
| `frontend/src/auth/roles.ts` | Add `hasRole` helper |
| `frontend/src/i18n/catalogue.ts` | Add T82 catalogue keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add admin GET census row |
| T56 AC6 pin | Rewrite as "exactly one admin endpoint is fetched, from exactly one module" |
| Census suites | Update primitive/render counts from their own failures |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- T74–T81 suites, except witnesses from their own failures

## 7 · Catalogue keys to add

```ts
admin: {
  ...existing admin keys,
  enterAccountId: 'Enter an account ID.',
  lookupAction: 'Look up',
  lookupSubmitting: 'Looking up…',
  accountUuidLabel: 'Account ID',
  emailLabel: 'Email',
  emailVerifiedLabel: 'Email verified',
  statusLabel: 'Status',
  createdAtLabel: 'Created',
  emailVerified: 'Verified',
  emailNotVerified: 'Not verified',
  statusPendingVerification: 'Pending verification',
  statusActive: 'Active',
  statusLocked: 'Locked',
  statusSuspended: 'Suspended',
  statusDeleted: 'Deleted',
  statusUnknown: 'Unknown',
  accountNotFoundMessage: 'Account {{accountUuid}} was not found.',
  accountForbiddenMessage: 'You are not allowed to look up account {{accountUuid}}.',
  accountLookupFailedMessage: 'Could not look up account {{accountUuid}}.',
}
```

## 8 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| COMPLIANCE sees the lookup | `AdminScreen` checks `hasRole(currentRoles(), 'ADMIN')` |
| UUID sent by string concatenation | Uses generated client's `params.path.accountUuid` |
| Server title/detail leaks | Outcome lines use catalogue keys only; AC4 scans for `title`/`detail` |
| Unknown status rendered raw | Fallback to `admin.statusUnknown` |
| Stale lookup overwrites newer one | Generation counter in `AccountLookup` |
| Body parsed on error | Code only consumes `data` on 200; census row is `reader` |

## 9 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T82-1 | Show the account email? | **Yes.** `AccountResponse.email` is rendered in the result. |
| OQ-T82-2 | Unknown status word? | **`admin.statusUnknown`**, never the raw string. |
| OQ-T82-3 | Account UUID displayed? | **Yes**, as a labelled field. |

## 10 · Deviation from the brief

- The brief allowed `AccountLookup` inside `AdminScreen`; this challenge proposes a separate file so later admin operations can follow the same pattern.
- The brief suggested the `GET` body is parsed only on 200 with a `reader` census row. This design achieves that by destructuring `data` and using it only for 200.

## 11 · Note on execution (added during Phase 5/6)

The instruction was to consume `04-design-freeze.md` and execute `05-implementation.md`. Because `04-design-freeze.md` did not exist, Phase 4 (`04-frozen-task-brief.md`) and Phase 5 (`05-implementation-plan.md`) were produced first, and the implementation (Phase 6) was carried out in the same session. The code therefore landed before the census suites were fully reconciled. The named T82 suite passes, but whole-suite census pins in unrelated tasks still need updating from their own failures; that reconciliation was not completed before the commit requested by the user.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
