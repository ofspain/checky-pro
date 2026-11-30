<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T55 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

---

## 1 · The wiring, measured

| | |
|---|---|
| `SessionTokens` | `{ current(): string \| null; renew(): Promise<string> }` — and **`accessToken` already satisfies it** |
| `AUTH_PUBLIC_OPERATIONS` | the **five** public POSTs. **`POST /accounts/me/password` is not among them**, so the boundary attaches the bearer — this is *why* AC4 can be asserted |
| seeding a session in a test | **`retainAccessToken(token)`** / `clearAccessToken()` |
| the construction shape | `createAuthApi(createSessionBoundary(tokens, onRenewalFailed))`, proven at `rateLimitedResponse…:138` |

## 2 · Steps

### Step 1 · `auth/tabSession.ts` — the boundary singleton

```ts
let boundary: SessionBoundary | undefined;

/** The tab's one renewal boundary (L18, R21), created on first use. */
export function tabSessionBoundary(): SessionBoundary {
  boundary ??= createSessionBoundary(accessToken, cleanReauth);
  return boundary;
}

/** Test-only reset, so one test's boundary cannot leak into the next. */
export function resetTabSessionBoundary(): void { boundary = undefined; }
```

**The header must document why module state is allowed here**, as `accessToken.ts` does for itself —
otherwise this is the bundle's second undocumented exception, which was Kimi's F3.

**Lazy on purpose:** a public-only visit never constructs one. **Exported reset on purpose:** the alternative
is tests sharing one boundary, which is the shared-state leak T42 hit with a `TestRestTemplate`.

### Step 2 · `features/account/ChangePasswordScreen.tsx`

Two `PasswordField`s, `status: 'form' | 'submitting' | 'success' | 'failure'`, and:

```ts
if (currentPassword === '') { setStatus('failure'); return; }   // AC5 - no request leaves
setStatus('submitting');
void createAuthApi(tabSessionBoundary())
  .POST('/accounts/me/password', { body: { currentPassword, newPassword }, parseAs: 'stream' })
  .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), () => setStatus('failure'));
```

**One generic failure for every non-`204`** (AC7 as frozen). Focus per §5 of the freeze: heading on arrival,
heading on success, **unmoved** on failure and while submitting.

### Step 3 · catalogue — a flat `account` section

`heading` · `currentPasswordLabel` · `newPasswordLabel` · `submit` · `submitting` · `success` ·
`failureMessage`. **Seven keys**, and the comment must record that the failure is generic **because the
contract declares only `204`**, not because L4 demands uniformity here — the opposite of T54.

### Step 4 · routes — `ACCOUNT_PATH` and a second `element` branch

```ts
children: AUTHENTICATED_ROUTE_PATHS.map((path) => {
  if (path === HOME_PATH) return { path, element: <HomeScreen /> };
  if (path === ACCOUNT_PATH) return { path, element: <ChangePasswordScreen /> };
  return { path };
}),
```

### Step 5 · the ten pins

`13 → 14`, `26 → 27`, the key-set, the three mirrors, `SCREENS_ATTACHED_SO_FAR`, the census, one `<Form>`
row. **`publicRouteSet…` is expected not to move** — and if it does, the freeze's §3 measurement was wrong
and that is a finding, not a fix.

## 3 · The cases

| AC | |
|---|---|
| **AC1** | renders at `/app/account` through the real table **with a session**; **redirects with none** |
| **AC2** | two `type="password"` fields, distinguishable by label |
| **AC3** | `POST /accounts/me/password`, body `{currentPassword, newPassword}`, exactly one request |
| **AC4** | **`Authorization: Bearer <token>` is on the request** — seeded with `retainAccessToken` |
| **AC5** | empty current password → **no request**, and a `sent.length === 0` assertion |
| **AC6** | `204` → success copy from the catalogue |
| **AC7** | a `400`, a `409`, a `500` and a dropped connection **all render the same generic failure**, and **no case asserts a reason** |
| **AC8** | neither password in storage (`Storage.prototype` spy **+ control**), nor in the URL (**decoded** — T53's percent-encoding miss), nor as a DOM value |
| **AC9** | `parseAs: 'stream'` in source; census row |
| **AC10** | one `<h1>`; focus on arrival, on success, **not** on failure, **not** while submitting |
| **AC11** | **two mounts produce the same boundary object** — the structural one-per-tab claim |

## 4 · Harness rows planned

| Row | |
|---|---|
| **TR81** | `createAuthApi` → `createPublicAuthApi` — **the sessionless regression**, and the only row AC4 can be killed by |
| **TR82** | the empty-current-password guard deleted — AC5 |
| **TR83** | `parseAs` removed — AC9 |
| **TR84** | the `response.ok` test inverted — AC6/AC7 |
| **TR85** | the boundary built **per call** instead of once — AC11, and it must kill **only** that case |
| **TR86** | the failure **names a reason** — must kill **nothing**, because the frozen AC7 asserts no reason. **A row that proves an absence of instrument is deliberate**, declared `survivor` up front |
| **TR87** | focus moves while submitting — AC10 |
| **TR88** | a hardcoded English literal — provenance |
| **canary** | the screen renders nothing |

**TR85 and TR86 are the two that matter.** TR85 is the only proof the singleton is load-bearing; **TR86 is
declared a survivor before it runs**, because the freeze removed the reason-specific copy — and a row whose
survival is *predicted* is the honest way to record an AC that was deliberately weakened.

## 5 · Risks

| | |
|---|---|
| A boundary leaking between tests | `resetTabSessionBoundary()` in `afterEach` |
| The bearer assertion passing vacuously | assert the **exact** token value, not merely that a header exists |
| AC11 satisfied by object identity alone | compare across **two mounts**, not two calls in one mount |
| `publicRouteSet…` moving after all | then the freeze's §3 was wrong — **report it, do not paper over it** |

## 6 · Verification

```
pnpm vitest run src/features/account/changePasswordRequiresCurrentPassword.test.tsx
pnpm tsc --noEmit && pnpm oxlint src && pnpm vitest run
python3 -I .ai/prompts/frontend/T55/artifacts/07-mutation-harness.py
```

Baseline **2214**, and it must **rise**. **`tsc` is run on its own line, never piped** — T36's and T54's
lesson: a pipeline's exit status is its last command's.

---

**Phase 5 complete. Next is Phase 6 — Implementation.**
