<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T81 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T81 — Admin area hidden from other roles (R27) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: gate an area by role without leaking its existence

The server enforces authorization, but the SPA must not offer operations that will fail. R27 requires the admin area to be reachable only by ADMIN and COMPLIANCE. The challenge is to derive roles from the token at render, show the entry only to those roles, and hide every trace from everyone else.

## 2 · No persisted state

Roles are read from the current access token on every render. There is no state variable, no context, and no module-scope cache. When the token changes (renewal), the derived roles change automatically on the next render.

## 3 · The roles helper

Create `frontend/src/auth/roles.ts`:

```ts
import { accessToken } from './accessToken';

function base64UrlDecode(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function currentRoles(): readonly string[] {
  const token = accessToken.current();
  if (!token) return [];
  const parts = token.split('.');
  if (parts.length !== 3) return [];
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]!)) as unknown;
    if (!payload || typeof payload !== 'object') return [];
    const roles = (payload as { roles?: unknown }).roles;
    if (!Array.isArray(roles)) return [];
    return roles.filter((r): r is string => typeof r === 'string');
  } catch {
    return [];
  }
}

export function canSeeAdminArea(roles: readonly string[]): boolean {
  return roles.includes('ADMIN') || roles.includes('COMPLIANCE');
}
```

- Decodes only the payload; does not verify the signature.
- Handles base64url, missing padding, and UTF-8.
- Returns `[]` for any malformed token, missing `roles`, non-array `roles`, or non-string entries.
- Reads `accessToken.current()` fresh every call.

## 4 · The Admin screen

Create `frontend/src/features/admin/AdminScreen.tsx`:

```tsx
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Heading, Screen, Text } from '../../app/ui';

export function AdminScreen() {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, []);
  return (
    <Screen>
      <Heading ref={headingRef}>{t('admin.heading')}</Heading>
      <Text>{t('admin.welcome')}</Text>
    </Screen>
  );
}
```

It renders only primitives, carries no data fetching, and focuses its heading on mount.

## 5 · The route guard

In `routes.tsx`:

```ts
export const ADMIN_PATH = 'admin';
```

Add to `AUTHENTICATED_ROUTE_PATHS` in place of the existing literal `'admin'`.

Add a route-level guard component in `routes.tsx`:

```tsx
function AdminRoute(): ReactElement {
  return canSeeAdminArea(currentRoles())
    ? <AdminScreen />
    : <Navigate to={HOME_PATH} replace />;
}
```

Attach it:

```tsx
if (path === ADMIN_PATH) return { path, element: <AdminRoute /> };
```

The guard runs before `AdminScreen` mounts, so a non-admin visitor never sees the screen flash.

## 6 · The banner entry

In `AuthenticatedLayout.tsx`:

```tsx
const showAdmin = canSeeAdminArea(currentRoles());

return (
  <>
    <Banner>
      {showAdmin ? <TextLink to={ADMIN_PATH}>{t('shell.admin')}</TextLink> : null}
      <ActionButton onClick={() => endSession()}>{t('shell.signOut')}</ActionButton>
    </Banner>
    <Outlet />
  </>
);
```

The link is rendered only when the current roles allow it. It uses `TextLink`, so it is a client-side navigation under the `/app` basename.

## 7 · Acceptance criteria design

### AC1 — ADMIN / COMPLIANCE see the entry and screen

- Build tokens with `roles: ['ADMIN']`, `roles: ['COMPLIANCE']`, and `roles: ['ADMIN', 'MERCHANT']`.
- Mount under `/app/home`.
- Assert the banner contains a link whose text is `en.shell.admin`.
- Navigate to `/app/admin` and assert `AdminScreen` renders and its heading has focus.

### AC2 — other roles see nothing and are redirected

- Build tokens with `roles: []`, `['MERCHANT']`, `['USER']`, `['admin']` (lowercase), `['SUPPORT']`.
- Mount under `/app/home`.
- Assert no Admin link is in the banner or anywhere in the document.
- Navigate to `/app/admin` and assert the URL is `/app/home` (or the home screen is shown).
- Assert the word "admin" (case-insensitive) appears nowhere in the rendered document.

### AC3 — malformed tokens survive

- Test tokens that are:
  - not three dot-separated parts,
  - have bad base64url,
  - decode to non-JSON,
  - have no `roles`,
  - have `roles` as a string,
  - have `roles` containing non-strings.
- For each, assert the outcome matches AC2 and no exception is thrown.

### AC4 — roles react to renewal

- Start with an ADMIN token and assert the link is present.
- Call `retainAccessToken` with a USER token and navigate to `/app/home`.
- Assert the link is gone and `/app/admin` redirects.
- Reverse: USER → ADMIN; assert the link appears.

### AC5 — no storage, no console, no module-scope cache

- Source scan `roles.ts`: assert no read of `localStorage`, `sessionStorage`, or `console`.
- Runtime: spy on `console` methods during render/navigation and assert none are called.
- Assert `currentRoles` reads `accessToken.current()` (covered by source inspection).

### AC6 — catalogue and census

- Assert every new catalogue key is rendered through `t()`.
- Update route-constant and primitive census tests from their own failures.

## 8 · Files to create and modify

### Create

| Path | What |
|---|---|
| `frontend/src/auth/roles.ts` | `currentRoles` and `canSeeAdminArea` |
| `frontend/src/features/admin/AdminScreen.tsx` | Admin area shell |
| `frontend/src/features/admin/adminAreaHiddenFromOtherRoles.test.tsx` | T81 named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/app/routes.tsx` | Promote `ADMIN_PATH`; attach guarded `AdminRoute` |
| `frontend/src/app/AuthenticatedLayout.tsx` | Conditionally render Admin link |
| `frontend/src/i18n/catalogue.ts` | Add `shell.admin`, `admin.heading`, `admin.welcome` |
| Census suites | Update counts/keys from their own failures |

### Do not modify

- `spec/**`, `contracts/**`, `services/**`
- `auth/accessToken.ts`
- T74–T80 suites, except witnesses from their own failures

## 9 · Catalogue keys to add

```ts
shell: {
  ...existing shell keys,
  admin: 'Admin',
},
admin: {
  heading: 'Administration',
  welcome: 'Admin tools will appear here.',
},
```

## 10 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Token signature not checked, so a forged token could show the link | The server enforces every admin operation; the SPA only hides UI |
| Lowercase `admin` role grants access | Exact case-sensitive match in `canSeeAdminArea` |
| Malformed token crashes the screen | `currentRoles` swallows all decode errors and returns `[]` |
| Admin screen flashes before redirect | Route-level guard renders `Navigate` before `AdminScreen` |
| Role change after renewal not reflected | Roles are derived at render from the current token, no cache |

## 11 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T81-1 | Redirect non-admins to home? | **Yes**, to `/app/home`. |
| OQ-T81-2 | Banner entry for admins? | **Yes**, a `TextLink` inside `Banner`. |
| OQ-T81-3 | COMPLIANCE measured? | **Yes**, included in AC1 token fixtures even if not granted by the running backend. |

## 12 · Deviation from the brief

- None of substance. The brief proposed the helper and the files; this challenge fixes the exact shape of the guard, the banner link, and the malformed-token handling.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
