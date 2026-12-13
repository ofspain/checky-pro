<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T88 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T88 — `getEffectiveRoles` (`tasks.md:160`, R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a second ADMIN-only read that must stay tied to the lookup

T88 is the first R27 sub-task that is not an account operation. It is a read: ADMIN looks up an account and then sees its effective roles beside the account fields. The challenge is to fetch roles automatically on every successful lookup, keep the roles state tied to the shown account, and ensure a late roles response for a superseded lookup never renders beside the wrong account.

The design must:
- add a literal `GET '/admin/accounts/{accountUuid}/roles'` in `AccountLookup.tsx`;
- read the 200 body (it is a `string[]`);
- never fetch roles on a non-200 lookup or for COMPLIANCE;
- replace, not merge, roles on each successful lookup;
- render the roles as plain text, with loading, empty, and failure states.

## 2 · Roles state model

Add a separate `roles` state to `AccountLookup`:

```ts
type RolesState =
  | { kind: 'loading' }
  | { kind: 'loaded'; roles: string[] }
  | { kind: 'failed' };

const [roles, setRoles] = useState<RolesState | null>(null);
```

`null` means no lookup has succeeded yet for this render. On every successful lookup the state is replaced (not merged) with a new value.

## 3 · Fetch timing and superseding

### 3.1 Trigger roles fetch only on lookup 200

Inside the lookup `GET` handler:

```ts
if (response.status === 200 && data) {
  setAccount(data as AccountResponse);
  setStatus('result');
  setRoles({ kind: 'loading' });
  fetchRoles(target, issued);
} else if (response.status === 404) {
  // ... no roles fetch
}
```

### 3.2 The roles fetch

```ts
function fetchRoles(target: string, issued: number): void {
  void createAuthApi(tabSessionBoundary(navigate))
    .GET('/admin/accounts/{accountUuid}/roles', { params: { path: { accountUuid: target } } })
    .then(({ data, response }) => {
      if (generation.current !== issued) return;
      if (response.status === 200 && Array.isArray(data) && data.every((item) => typeof item === 'string')) {
        setRoles({ kind: 'loaded', roles: [...data].sort() });
      } else if (response.status !== 401) {
        setRoles({ kind: 'failed' });
      }
    }, () => {
      if (generation.current !== issued) return;
      setRoles({ kind: 'failed' });
    });
}
```

The `generation.current !== issued` guard ensures a late roles response for A does not render beside B after a new lookup.

### 3.3 Clearing on non-200 lookup

On 404, 403, or other lookup failures, `setAccount(null)` is already called; `setRoles(null)` should also be called so no stale roles row appears.

## 4 · Rendering the Roles row

Add a `FieldListItem` inside the existing `FieldList`:

```tsx
<FieldListItem label={t('admin.rolesLabel')}>
  {roles === null ? null
    : roles.kind === 'loading' ? t('admin.rolesLoading')
    : roles.kind === 'failed' ? t('admin.rolesFailed')
    : roles.roles.length === 0 ? t('admin.rolesNone')
    : roles.roles.join(', ')}
</FieldListItem>
```

- Loading: shows "Loading…".
- Loaded empty array: shows "None".
- Loaded non-empty: shows names sorted and joined with ", ".
- Failed: shows "Could not be loaded".

Names are rendered as plain text via the `Text` component inside `FieldListItem`, satisfying AC5.

## 5 · COMPLIANCE surface

`ComplianceAccountActions.tsx` is unchanged. COMPLIANCE never sees the lookup and therefore never reaches `/admin/accounts/{accountUuid}/roles`. The T56 pin will continue to show only `AccountLookup.tsx` with GET paths.

## 6 · Census consequences

### 6.1 Client census

Add a `reader` row for `AccountLookup.tsx`:

| File | Method | Path | kind | streams |
|---|---|---|---|---|
| `features/admin/AccountLookup.tsx` | `GET` | `/admin/accounts/{accountUuid}/roles` | `reader` | `false` |

### 6.2 T56 pin

`accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` must expect:
- `AccountLookup.tsx`: paths include `/admin/accounts/{accountUuid}/roles`; methods now include two `GET`s.
- `ComplianceAccountActions.tsx`: unchanged (no GET, no roles path).

## 7 · Catalogue additions

```ts
admin: {
  // ... existing keys ...
  rolesLabel: 'Roles',
  rolesNone: 'None',
  rolesLoading: 'Loading…',
  rolesFailed: 'Could not be loaded',
}
```

## 8 · Acceptance criteria design

### AC1 — ADMIN sees Roles row; COMPLIANCE does not

- ADMIN: after a successful lookup, the `FieldList` contains a row labelled `admin.rolesLabel`.
- COMPLIANCE: `ComplianceAccountActions` renders and no roles request is sent.

### AC2 — Fetched only after lookup 200, for the shown account

- Look up A successfully; assert `GET /admin/accounts/A/roles` is sent after `GET /admin/accounts/A`.
- Look up A and get 404; assert only one request (`GET /admin/accounts/A`) and no `/roles`.
- Look up A and get 403; assert no `/roles`.

### AC3 — Rendering states

- `["A","B"]` → row shows "A, B".
- `[]` → row shows `admin.rolesNone`.
- Loading → row shows `admin.rolesLoading`.
- Failure → row shows `admin.rolesFailed`; the rest of the account fields still render.

### AC4 — Superseding

- Start lookup A; before it returns, type B and submit.
- Let A's lookup and roles responses land after B's lookup has succeeded.
- Assert A's roles never render beside B's account.

### AC5 — Plain text, unknown roles

- Roles are rendered as text joined by ", "; no HTML injection.
- An unknown role name (e.g. `"UNKNOWN_ROLE"`) renders as itself.

### AC6 — Census

- Client census row added.
- T56 pin updated to expect two GET paths in `AccountLookup.tsx`.

## 9 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/features/admin/adminOperation_getEffectiveRoles_matchesRoleMatrix.test.tsx` | T88 named suite |

### Modify

| Path | What |
|---|---|
| `frontend/src/features/admin/AccountLookup.tsx` | Add `roles` state, `fetchRoles` helper, roles row in `FieldList` |
| `frontend/src/i18n/catalogue.ts` | Add `rolesLabel`, `rolesNone`, `rolesLoading`, `rolesFailed` |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add GET roles reader row for AccountLookup.tsx |
| `frontend/src/features/account/accountStatesProduceIdenticalOutcomesOnPublicForms.test.tsx` | Update T56 pin: AccountLookup now has two GET paths |

## 10 · Open questions resolved

| ID | Question | Resolution |
|---|---|---|
| OQ-T88-1 | Automatic fetch vs. button | **Automatic fetch** with every successful lookup. T89-T92 will need the list, so it is fetched whenever an account is shown. |
| OQ-T88-2 | Order of role names | **Sorted** before rendering, so the row is stable across reloads. |
| OQ-T88-3 | Malformed 200 | Treat as failure: set `roles` to `{ kind: 'failed' }`. |
| OQ-T88-4 | Copy | `rolesLabel: 'Roles'`, `rolesNone: 'None'`, `rolesLoading: 'Loading…'`, `rolesFailed: 'Could not be loaded'`. |

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Roles render beside the wrong account | Generation check in `fetchRoles` rejects late responses; `setRoles(null)` on every new submit. |
| Roles fetched on 404/403 | Only called inside the lookup's 200 branch. |
| COMPLIANCE somehow reaches roles | COMPLIANCE uses `ComplianceAccountActions`, which has no `/roles` literal; T56 pin asserts this. |
| Malformed 200 crashes the component | Validate that `data` is an array of strings before sorting/rendering. |
| Census misclassifies the GET | The call reads `data`, so the census will classify it as `reader` / `streams: false`. |

## 12 · Conclusion

T88 adds a second ADMIN-only GET to `AccountLookup.tsx`, triggered automatically by a successful lookup. The roles state is separate from the account state but is replaced on every successful lookup and guarded by the same generation counter. COMPLIANCE is unaffected. The design is minimal and reuses the existing `FieldList` component for rendering.
