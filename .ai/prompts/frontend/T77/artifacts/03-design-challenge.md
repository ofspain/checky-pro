<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T77 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T77 — API-key list shows contract fields (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: show metadata without ever showing a secret

A merchant with several API keys needs to tell them apart. R25 names exactly seven fields per key, and forbids secret material. The challenge is not fetching the list; it is guaranteeing that the screen never iterates or spreads the metadata object, so a future contract change cannot accidentally leak a new field.

## 2 · State model

Add screen-local state for the list, independent of the create flow:

```ts
type ListStatus = 'idle' | 'loading' | 'loaded' | 'failed';
const [keys, setKeys] = useState<ApiKeyMetadata[]>([]);
const [listStatus, setListStatus] = useState<ListStatus>('idle');
```

- `keys` is set only from a successful `GET /api-keys`.
- `listStatus` is set to `'loading'` before the fetch and to `'loaded'` or `'failed'` after.
- No state is persisted (L3, L16).

### 2.1 Fetch timing

Fetch when:
- the screen mounts with `status === 'idle'` and `listStatus === 'idle'`;
- the visitor dismisses a created key (the new key should appear).

Do **not** fetch while `status === 'created'` and a plaintext key is on screen (AC7).

A small effect can cover the mount case; `dismiss()` can call `loadKeys()` directly after clearing the create state, avoiding a stale `listStatus === 'loaded'` guard that would skip the refresh.

### 2.2 Coexistence with the create form

The list status and the create status are orthogonal. The create form is hidden only while `status === 'created'` (unchanged from T75). The list's loading, empty and failure states are shown in the same `StatusRegion` the create flow already uses, so a list failure never hides the create form (AC5).

## 3 · The API call

```ts
const api = createAuthApi(tabSessionBoundary(navigate));
const { data, error } = await api.GET('/api-keys', {});
```

- The screen reads `data`, so the census row is `GET` / `reader` / `streams: false`.
- A 2xx with an unparseable body is treated as a failure (`error` or missing `data`).
- A transport failure is treated as a failure.
- A 500 is treated as a failure.

## 4 · Primitives

### 4.1 `FieldList` and `FieldListItem` (two files, not one)

The brief proposes a single `FieldList` primitive. A single file that renders `<dl>`, `<dt>` and `<dd>` would contain **three distinct lowercase tags**, becoming the first 3-tag exception in the element-count table and spending that pin on a layout detail. The existing `<ul>`/`<li>` precedent splits container and item; the same split fits `<dl>`/`<dt>`/`<dd>`:

- `FieldList.tsx` renders `<dl>` (1 tag).
- `FieldListItem.tsx` renders `<dt>` and `<dd>` as a fragment (2 tags).

**Why two primitives are justified:**
- R25 requires labelled fields.
- `Text` has no label association and no `<dl>` semantics.
- Each key entry is a real consumer; the list itself is a second consumer.

**Shape:**

```tsx
export function FieldList({ children }: { children: React.ReactNode }) {
  return <dl className="...">{children}</dl>;
}

export function FieldListItem({ label, children }: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="...">{label}</dt>
      <dd className="...">{children}</dd>
    </>
  );
}
```

### 4.2 `Timestamp`

A `<time dateTime={serverString}>` primitive. It formats the visible text with `Intl.DateTimeFormat` (no library, L13).

**Why a primitive is justified:**
- Four timestamps per key are rendered; repetition justifies a shared component.
- The `<time>` element and the exact `dateTime` attribute are semantic requirements that belong in one place.
- `Text` cannot render `<time>`.

**Shape:**

```tsx
export function Timestamp({ value, locale }: { value: string; locale: string }) {
  const formatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
  return <time dateTime={value}>{formatted}</time>;
}
```

The screen passes `locale={i18n.language}`. Tests set the language to `'en'` and compute the expected string with the same options.

## 5 · Rendering the list

For each key, render an explicit allow-list of fields — no spread, no `Object.entries`, no dynamic field lookup:

```tsx
<FieldList key={key.keyUuid}>
  <FieldListItem label={t('apiKeys.nameLabel')}>{key.name}</FieldListItem>
  <FieldListItem label={t('apiKeys.prefixLabel')}>{key.prefix}</FieldListItem>
  <FieldListItem label={t('apiKeys.scopesLabel')}>
    {key.scopes.length > 0 ? key.scopes.join(', ') : t('apiKeys.noScopes')}
  </FieldListItem>
  <FieldListItem label={t('apiKeys.createdAtLabel')}>
    <Timestamp value={key.createdAt} locale={i18n.language} />
  </FieldListItem>
  <FieldListItem label={t('apiKeys.lastUsedAtLabel')}>
    {key.lastUsedAt
      ? <Timestamp value={key.lastUsedAt} locale={i18n.language} />
      : t('apiKeys.neverUsed')}
  </FieldListItem>
  <FieldListItem label={t('apiKeys.expiresAtLabel')}>
    {key.expiresAt
      ? <Timestamp value={key.expiresAt} locale={i18n.language} />
      : t('apiKeys.doesNotExpire')}
  </FieldListItem>
  <FieldListItem label={t('apiKeys.revokedAtLabel')}>
    {key.revokedAt
      ? <Timestamp value={key.revokedAt} locale={i18n.language} />
      : t('apiKeys.active')}
  </FieldListItem>
</FieldList>
```

## 6 · Acceptance criteria design

### AC1 — seven labelled fields, server order, byte-for-byte

- Render two keys in a known order.
- Assert the order matches the fixture order.
- Assert `name` and `prefix` are byte-for-byte (padding kept).
- Assert each field has a `<dt>` with the catalogue label and a `<dd>` with the value.

### AC2 — timestamps and null words

- For each non-null timestamp, assert `<time dateTime>` equals the server string exactly.
- Assert visible text matches `new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))`.
- Assert `null` `lastUsedAt` renders `apiKeys.neverUsed`, `null` `expiresAt` renders `apiKeys.doesNotExpire`, `null` `revokedAt` renders `apiKeys.active`.

### AC3 — scopes

- Assert all scopes rendered in order, separated consistently.
- Assert empty scopes render `apiKeys.noScopes`.

### AC4 — allow-list rendering, never secrets

- Fixture includes `keyUuid`, `plaintextKey`, `secretHash` on each metadata object.
- Assert none of the three appears in `textContent` or any attribute value.
- Source scan asserts no `Object.entries`, `{...key}`, or any other spread/iteration of a key object in `ApiKeysScreen.tsx`.

### AC5 — loading, empty, failure

- Loading: assert `apiKeys.listLoading` is in the live region.
- Empty `[]`: assert `apiKeys.listEmpty` is rendered; create form still present.
- 500, unparseable body, transport failure: assert `apiKeys.listFailure` is rendered with no server text; create form still present.

### AC6 — revoked key stays listed

- Fixture includes `revokedAt` on one key.
- Assert the key is still rendered and its `revokedAt` timestamp is shown.

### AC7 — refresh after dismiss

- Create a key (first fetch on mount already loaded some list).
- Dismiss.
- Assert a second `GET /api-keys` is sent.
- Assert the new key appears in the refreshed list.
- Assert no fetch happens while the plaintext key is on screen.

### AC8 — catalogue, census, T78 citation

- Every new catalogue key is rendered by at least one case.
- Client census updated: `GET /api-keys` reader, streams false.
- Primitives census updated: `FieldList`, `FieldListItem`, `Timestamp`.
- `package.md` or tasks citation for T78 present (revoke is next).

## 7 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/app/ui/FieldList.tsx` | `<dl>` container |
| `frontend/src/app/ui/FieldListItem.tsx` | `<dt>`/`<dd>` pair |
| `frontend/src/app/ui/Timestamp.tsx` | `<time dateTime>` with `Intl.DateTimeFormat` |
| `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | T77 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | Fetch list; render list; refresh on dismiss |
| `frontend/src/app/ui/index.ts` | Export new primitives |
| `frontend/src/i18n/catalogue.ts` | Add T77 keys |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add `GET /api-keys` row (`reader`, `streams: false`) |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Update primitive list, element-count exceptions, render-site count, style census |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | L2 form budget if needed |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `features/mfa/**`
- T74-T76 suites, except census witnesses from their own failures

## 8 · Catalogue keys to add

```ts
listLoading: 'Loading API keys…',
listEmpty: 'No API keys.',
listFailure: 'Could not load API keys.',
prefixLabel: 'Prefix',
scopesLabel: 'Scopes',
createdAtLabel: 'Created',
lastUsedAtLabel: 'Last used',
expiresAtLabel: 'Expires',
revokedAtLabel: 'Revoked',
neverUsed: 'Never used',
doesNotExpire: 'Does not expire',
active: 'Active',
noScopes: 'No scopes',
```

## 9 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Future contract field leaked by spread/iteration | AC4 source scan bans `Object.entries` and spreads on key objects |
| `keyUuid` or secret material rendered | AC4 fixture includes them; text and attribute scans |
| Timestamp formatting drifts between test and screen | Test uses the same `Intl.DateTimeFormat` options; `<time dateTime>` is exact regardless |
| Fetch while plaintext key on screen | Effect guards on `status !== 'created'`; `dismiss()` triggers refresh only after status reset |
| List failure hides create form | List messages live in the existing `StatusRegion`; form is rendered separately |
| 3-tag primitive exception | Split `FieldList` and `FieldListItem` to keep counts pinned |

## 10 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T77-1 | Time zone | Use `Intl.DateTimeFormat` default time zone; tests run in the same environment |
| OQ-T77-2 | Refresh after dismiss | `dismiss()` calls `loadKeys()` after clearing create state |
| `design.md:131` | Spec defect | Recorded, not blocking: R25 resolved `prefix`; design.md stale |

## 11 · Deviation from the brief

- The brief proposed one `FieldList` primitive. This challenge splits it into `FieldList` + `FieldListItem` to avoid the first 3-tag exception in the element-count table.
- The brief did not prescribe how `Timestamp` receives the locale. This challenge passes `locale` as a prop from `i18n.language`, keeping the primitive deterministic and testable.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
