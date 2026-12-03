<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T67 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: a 401 that must be final

T67's confirm operation is authenticated and bearer-backed, yet a `401` response — the server saying *"that code is wrong or stale"* — must **not** trigger the tab's single-flight renewal. If it does, the boundary will call `accessToken.renew()`, which always rejects (OQ-T33-2), which clears the token, sets the `session-ended` notice, and navigates to sign-in. That would tell the visitor something false (*"your session ended"*) and violate AC3.

`agents.md:64` forbids the screen from reimplementing the boundary. The decision therefore belongs in the `api/` layer, not in `MfaEnrollmentScreen.tsx`. This section challenges the mechanism that carries that decision.

### 1.1 Option A — a second "final-401" operations set

Add a new set alongside `AUTH_PUBLIC_OPERATIONS`:

```ts
/** Operations whose 401 is final despite being bearer-backed: renewal is never attempted. */
export const AUTH_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set([
  'POST /accounts/me/mfa/totp/confirm',
]);
```

Pass it to `boundary.middleware` as a second argument:

```ts
client.use(boundary.middleware(AUTH_PUBLIC_OPERATIONS, AUTH_FINAL_401_OPERATIONS));
```

`sessionBoundary.ts` treats a 401 as final when `final401Operations.has(`${request.method} ${schemaPath}`)`.

**Pros:**
- Declarative and schema-path-based, matching the existing `publicOperations` pattern.
- One list per client; easy to extend for future "wrong credential" endpoints.
- The screen receives the 401 directly and decides what to show; no special per-call API.

**Cons:**
- Adds a second set to maintain.
- Slightly widens `SessionBoundary.middleware`'s signature.

**Verdict:** **Preferred.** It mirrors the existing public-operations abstraction, keeps the boundary generic, and isolates the special case to a declaration.

### 1.2 Option B — per-request opt-out header

The screen could pass a header such as `X-Skip-Renewal: true` on the confirm call, and the boundary could check for it.

**Pros:**
- No new global set.

**Cons:**
- Headers are transport concerns; a screen deciding transport semantics is exactly the reimplementation `agents.md:64` forbids.
- Leaks into the generated client's type surface if declared, or is untyped magic if not.
- Harder to test at the boundary layer.

**Verdict:** Rejected.

### 1.3 Option C — a dedicated public-ish client for confirm

Create a third factory, e.g. `createMfaConfirmApi`, that installs no boundary.

**Pros:**
- Confirms the 401-is-final semantics by construction.

**Cons:**
- The operation is not public; it needs the bearer. The factory would have to attach the bearer itself, duplicating boundary logic.
- A second client for one call fractures the rule that all authenticated calls go through `createAuthApi`.

**Verdict:** Rejected.

### 1.4 Recommended boundary change

Add `final401Operations?: ReadonlySet<string>` to `SessionBoundary.middleware` and to the two callers in `client.ts` and `oidc.ts`. In `sessionBoundary.ts:onResponse`, after the public-operation check, add:

```ts
if (final401Operations?.has(`${request.method} ${schemaPath}`)) return response;
```

This is the smallest change that satisfies AC3 without involving the screen.

## 2 · The code-input primitive

### 2.1 What it must be

A new primitive under `app/ui/` that renders a labelled text input. It must follow the layer's three rules:

1. No `className` or `style` prop.
2. The `type`, `htmlFor`/`id`, and `autoComplete`/`inputMode` contracts are set inside.
3. The label is a `ReactNode` passed from the screen (catalogue), not carried in the primitive.

### 2.2 Naming

`TotpCodeField` is more precise than `CodeField` because "code" is ambiguous (promotional codes, recovery codes). This field is specifically for the TOTP confirmation step.

### 2.3 Input type and mode

- `type="text"` — not `type="number"`, which strips leading zeros and adds spinner UI.
- `inputMode="numeric"` — asks mobile keyboards for digits while keeping text semantics.
- `autoComplete="one-time-code"` — helps password managers and SMS autofill offer the code.
- No `maxLength`, no `pattern`, no client-side format check beyond whitespace/empty. The contract declares `maxLength: 20` with no `minLength` and no pattern; the server is the authority on whether the code is live. A `maxLength={6}` would silently reject future longer codes.

### 2.4 State interface

Mirror `EmailField` / `PasswordField`:

```ts
{
  label: ReactNode;
  value: string;
  onChange: (next: string) => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}
```

`aria-invalid` is the screen's computed advisory state (failed confirm). `aria-describedby` lets the screen point at the failure message.

### 2.5 Forwarded ref

The screen needs to move focus to the field after a failed confirm (AC8). Forward a ref to the underlying `<input>`.

## 3 · Screen state machine

### 3.1 Current state

T66's screen uses:

```ts
'submitting' | 'ready' | 'failure'
```

### 3.2 Proposed state

Extend to:

```ts
type BeginStatus = 'submitting' | 'ready' | 'failure';
type ConfirmStatus = 'idle' | 'submitting' | 'confirmed' | 'failure';
```

Or, flatter:

```ts
'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'
```

where `'failure'` applies to either the begin or the confirm step (the message differs by context).

**Recommendation:** Use the flatter union. A single `status` is easier to reason about and renders a single branch. Distinguish the two failure messages with a secondary `failureContext: 'begin' | 'confirm'`.

### 3.3 State transitions

| Event | From | To |
|---|---|---|
| Begin returns 201 | `submitting` | `ready` |
| Begin fails | `submitting` | `failure` (`context='begin'`) |
| Submit confirm with non-empty code | `ready` | `confirming` |
| Confirm returns 200 | `ready` / `confirming` | `confirmed` |
| Confirm fails (401/400/404/409/transport) | `ready` / `confirming` | `failure` (`context='confirm'`), stay on form |
| Empty/whitespace submit | `ready` | `failure` (`context='confirm'`), no request |

### 3.4 Success state

On `confirmed`, show:
- A success heading or status line from the catalogue.
- **No recovery codes.** AC11 explicitly forbids displaying the `200` body's `recoveryCodes`. Success must be observable without them.
- Optionally hide the form; the brief only requires that success be observable, not that the QR disappears.

**Recommendation:** Replace the form with a `confirmed` status region and keep the URI/QR visible but inert. Removing them entirely might disorient a visitor who succeeded and wants to confirm they scanned the right code; but the primary requirement is simply that the codes themselves are not shown.

## 4 · Empty and whitespace-only input

### 4.1 Where to refuse

The screen's submit handler should trim the value and, if empty, set `failure` with context `confirm` and move focus to the field. No request leaves. This satisfies AC5 and avoids an `mfa.failed` audit row for a blank submit.

### 4.2 Why not in the primitive

The primitive should not know it is being submitted; it only reports changes. Putting the refusal in the screen keeps the primitive reusable and the test assertion clear.

## 5 · Focus management

### 5.1 On begin ready

Keep T66's existing behaviour: move focus to the main heading (`headingRef`).

### 5.2 On confirm failure

Move focus to the TOTP field's input so a screen reader user knows where to retry.

### 5.3 On confirm success

Move focus to a new success heading or to the main heading. The success state must be announced.

### 5.4 On empty-submit failure

Move focus to the field.

## 6 · Request counting and double-submit

### 6.1 The `confirming` guard

The submit handler returns early if `status === 'confirming'`. This prevents a second click while a request is in flight.

### 6.2 401 sent exactly once

AC3's case 5 asserts that after a `401` the request was sent exactly once. Because the boundary will now treat confirm's 401 as final, there is no silent re-send. The test can assert `sent.length === 1` after a 401 response.

## 7 · Recovery codes must not leak

### 7.1 Do not read them

The screen must not destructure `data.recoveryCodes` or pass the response body anywhere. Success is determined by `response.ok` only.

### 7.2 Do not render them

The `confirmed` state renders only catalogue strings. A test can create ten deterministic recovery codes, confirm success, and assert none appears in `container.textContent` or in any storage.

### 7.3 Do not store them

Same enumeration as AC6: `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `navigator.clipboard`.

## 8 · Catalogue keys

Add to `i18n/catalogue.ts` under `mfa`:

- `totpCodeLabel` — field label, e.g. "Authenticator code"
- `confirmAction` — submit button text, e.g. "Confirm"
- `confirming` — in-flight status, e.g. "Checking your code…"
- `confirmFailureMessage` — the one generic failure line
- `confirmSuccessMessage` — observable success without recovery codes

Keep T66's keys untouched. AC9 will assert set equality between used keys and declared keys.

## 9 · Open questions revisited

### OQ-T67-1 · The `api/` reach

**Resolved in principle:** AC3 cannot be satisfied inside `features/mfa/`. The boundary needs a `final401Operations` set. The change is logged here as the design decision and should be frozen in Phase 4.

### OQ-T67-3 · A second `auth.yaml` amendment

**Still not needed.** AC4 requires one generic failure line. The server's problem types (`MFA_INVALID_CODE`, etc.) are not surfaced. No contract change.

### Spec defect · `design.md` contradiction

**Still not a blocker.** `auth.yaml:225` declares the confirm path; `Q1` is struck through. Proceed with the existing contract.

## 10 · Files and changes

### Create

| Path | What |
|---|---|
| `frontend/src/app/ui/TotpCodeField.tsx` | Labelled numeric-mode input, forwarded ref, no `className`/`style`. |
| `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | The named suite (16 cases). |

### Modify

| Path | Change |
|---|---|
| `frontend/src/api/client.ts` | Add `AUTH_FINAL_401_OPERATIONS`, pass it to `boundary.middleware`. |
| `frontend/src/api/sessionBoundary.ts` | Accept `final401Operations` and return the original 401 response for listed operations. |
| `frontend/src/app/ui/index.ts` | Export `TotpCodeField`. |
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | Add confirm form, state machine, focus management, success state. |
| `frontend/src/i18n/catalogue.ts` | Add five `mfa.*` keys. |

### Do not modify

- `contracts/api/auth.yaml`
- `frontend/src/features/mfa/qr/encodeQr.ts`
- `frontend/src/app/ui/QrSymbol.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx`
- `frontend/src/auth/cleanReauth.ts`, `accessToken.ts`

## 11 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| A screen-level `catch` swallows the 401 and hides the session state | Enforce the boundary-level declaration; the screen only sees `response.ok`. |
| The TOTP field accepts non-digit input and a test asserts format | The contract allows any string up to 20 chars; tests should only assert empty/whitespace refusal. |
| Success accidentally renders a recovery code | Code review + AC11 case that injects 10 known strings and asserts absence. |
| The boundary change affects other operations | `AUTH_FINAL_401_OPERATIONS` starts with exactly one entry; the set is opt-in. |
| Focus is lost after confirm failure | Forward ref to field; screen calls `.focus()` on failure. |

## 12 · Recommended acceptance test shape

1. Valid code → one `POST` to `/accounts/me/mfa/totp/confirm`, bearer present, body `{ code }`, success state shown.
2. `400`, `401`, `404`, `409`, transport rejection → failure state, never success state (5 cases).
3. After `401`: token still held, no `session-ended` notice, still on `/app/account/mfa`.
4. After `401`: exactly one request sent.
5. After failure: field still mounted, second submit succeeds on `200`.
6. Failure line equals catalogue value; no `detail`/`type`/status substring.
7. Empty submit and whitespace-only submit → zero fetch calls.
8. Storage enumeration + source scan.
9. Element enumeration + exactly one same-origin request + off-origin source scan.
10. Keyboard operation, label from `t()`, focus management.
11. Key-set equality; no literal sentence in production source.
12. Primitive exported from `app/ui`; `features/mfa/` renders no element.
13. `200` with 10 known recovery codes → none appears in rendered output or storage.
14. T68/T69/T70/T71/T72 cited by verification name and present in `tasks.md`; no password field; no `.../recovery-codes` call.

**Phase 3 complete.** The design is ready for Phase 4 freeze and Phase 5-6 implementation.
