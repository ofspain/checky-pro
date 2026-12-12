<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T75 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Statement** | *"The `ck_live_` key is shown exactly once with an acknowledgement. Verifies `apiKeyIsShownExactlyOnceWithAcknowledgement`."* (`tasks.md:144`) |
| **Produces** | `artifacts/00-repository-understanding.md` |

## 1 · Architecture, as far as this task touches it

The SPA is a Vite + React 19 + react-router app under `/app`. Screens are in `features/<area>/`, routed in
`app/routes.tsx`, render only through `app/ui` primitives (census: `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`),
take their words only from `i18n/catalogue.ts` (`en`), and reach the backend through `openapi-fetch`
clients (`api/client.ts`, `createAuthApi(tabSessionBoundary(navigate))`). **The SPA has no persistence of
its own for secrets.** agents.md:82 forbids logging an API key, and `package.md:307` forbids it reaching
storage.

## 2 · What exists that T75 touches

| Thing | State | Note |
|---|---|---|
| `features/api-keys/ApiKeysScreen.tsx` (108 lines) | **exists (T74)** | Six states. `'created'` hides the form and **renders nothing new**. The 201 is `parseAs: 'stream'` and **never read** (T74 D6), so this task begins by reading it |
| `POST /api-keys` → 201 `ApiKeyCreateResult` | contract `auth.yaml:362-379`, `:811-825` | `{keyUuid, plaintextKey, name, createdAt}`, all required. *"plaintextKey is returned exactly once and never retrievable again."* Measured in T74 Ph4: 65 chars, `ck_live_<prefix>.<secret>` |
| `en.apiKeys` (9 keys) | exists | No key-display words yet |
| T74 suite | exists, **pins T75's absence** | `apiKeyCreation….test.tsx:439-443`: *"never names plaintextKey"*, and the exact `.POST(... parseAs: 'stream')` shape. AC6's behavioural half (key in no text, attribute, storage, URL, console) **will contradict T75** for text, by design |
| Census row `ApiKeysScreen.tsx POST non-reader streams` | `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:264` | Must flip to `reader`. The T68 precedent (`:279-292`) is **`reader` / `streams: true`**: `openapi-fetch` throws on an unparseable body, so the screen streams and parses `response.clone().json().catch(() => undefined)` itself |
| Primitives `ActionButton`, `Checkbox`, `Text`, `TextLink`, `StatusRegion` | exist | `Checkbox` is labelled and takes `aria-describedby`. **No primitive renders a monospace token**. `RecoveryCodeList` is a `<ul>` of codes with `font-mono break-all` |

## 3 · The pattern to follow: T68/T70's recovery codes (`features/mfa/MfaEnrollmentScreen.tsx`)

The SPA's only "secret shown once" precedent, and the shape R24's sentence matches (*"shown exactly once with a
copy action and an acknowledgement"*):

| Element | Where | Rule it carries |
|---|---|---|
| A one-time **warning before** the secret, and the secret `aria-describedby` it | `:763-767` | The warning is content, not a status line |
| A **copy action**, through `ActionButton` | `:778`, `copyCodes` `:364-391` | `navigator.clipboard` may be absent (jsdom has none); absent and refused share one `'failed'` outcome; the copy comes from **state**, never the DOM; the gate never waits on it |
| A copy **outcome** in `StatusRegion` | `:622-623` | *"Copied"*, without saying *where*; failure says to write it down |
| An **acknowledgement** `Checkbox` | `:779-786`, state `:163` | Orthogonal to status; never pre-ticked; undoable |
| The way on, **rendered only when acknowledged**, never disabled | `:804-806` | No focus move; absolute path |
| The secret is **dropped from state** once it has no use | `:349-355` (F1) | T76's ground |

Their suites are the instrument models: `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce`,
`recoveryCodesRequireAcknowledgement`, `recoveryCodesNeverPersistedClientSide`, `regenerateRecoveryCodesShowsOnce`.

## 4 · Testing conventions

Vitest + jsdom, files colocated and named after the verification. `pnpm exec vitest run`, `tsc --noEmit`,
`oxlint src`. Screens are mounted through `appRoutes` in a memory router with a stubbed `fetch` and a
`Request` shim (the 17th copy is in T74, `FU-T43-2`). The mutation harness (`07-mutation-harness.py`, 38 copies) reverts
over `frontend/src` only; tests are committed first. A driver probe precedes every negative claim;
sentinel probes for every scan; per-case audit beside the kill count. No backend, Testcontainers or
ArchUnit here.

## 5 · Known gaps and unknowns

| # | |
|---|---|
| U1 | **Where T75 ends and T76 begins.** T76: *"After the user dismisses the key, it cannot be displayed again."* So T75 must have a dismiss (the acknowledgement's way on) but the no-redisplay guarantee is T76's. Is dropping the key from state at dismiss T75's or T76's? **I do not know yet**: Phase 1 |
| U2 | **`tasks.md:144` says "with an acknowledgement"; R24 says "with a copy action and an acknowledgement".** The task cites R24, so the copy action is presumably in scope. Phase 1 |
| U3 | **What a 201 with no usable `plaintextKey` shows.** T68 had `recoveryCodesMissingMessage` for an empty list. The key was created server-side and cannot be fetched again. **I do not know** what copy is honest there |
| U4 | **What follows dismiss**: the form again (a second key)? A link? The list is T77's and does not exist |
| U5 | **No primitive for a single monospace token.** `RecoveryCodeList` is a list; a key is one string. New primitive vs reuse: Phase 2 |
| U6 | **Live stack:** crypto/payment down (`OQ-T74-5`); auth/edge were up on 2026-12-12. Clipboard behaviour can only be measured in a real browser |
