<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T53 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T53 — Reset success is same-device (`passwordResetSuccessSaysSignInOnThisDeviceOnly`) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## Open questions decided

### OQ-T53-1 — Build the full screen

**Decision:** T53 builds the full `/app/reset` screen: form, submission handler, success state, and a minimal failure state. It does not build only the success state.

**Rationale:** The T48→T49 precedent is that task 48 built `VerifyScreen` (success + basic failure), and task 49 strengthened the failure uniformity proof. R15 explicitly requires both success copy and failure behaviour, so a screen that renders nothing until success would leave AC2/AC3/AC10 untestable here.

### OQ-T53-2 — No client-side password guidance

**Decision:** The screen shows **no** client-side password policy, strength meter, or guidance text.

**Rationale:**
- R1 is scoped to the registration form and does not reach this screen.
- The contract's `newPassword` is an unbounded bare string; policy lives on the server (R17).
- Adding guidance would require new catalogue keys and new test cases that duplicate registration's task 45 without a requirement to cite.

### OQ-T53-3 — Success state links to `/app/sign-in`

**Decision:** The success state includes a `TextLink` to `/app/sign-in`.

**Rationale:**
- R15 says the visitor must be told to sign in again; an actionable link is the most direct way to satisfy "sign in again" and is consistent with `SignedOutScreen`.
- The link target is the existing public `SIGN_IN_PATH` constant.
- Failure state does **not** get a link — T54 owns the failure shape and its action.

### OQ-T53-4 — Success renders in place

**Decision:** The success state renders on `/app/reset` itself; no `/reset/sent` sibling is added.

**Rationale:**
- `design.md` §4c lists nine public paths and no reset-acknowledgement path; adding one would require an ADR under L14.
- T52 chose in-place acknowledgement for the request screen for the same reason.
- The token is already in the URL when the screen is opened; navigating away would either drop it or require carrying it, both of which are security risks.

---

## Screen design

`PasswordResetScreen.tsx` is structurally similar to `VerifyScreen.tsx` (token-from-query, guarded effect, `parseAs: 'stream'`, `response.ok` test) with a form state like `RegisterScreen`.

### State

```ts
const [params] = useSearchParams();
const [password, setPassword] = useState('');
const [status, setStatus] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
const headingRef = useRef<HTMLHeadingElement>(null);
const handled = useRef(false);
```

### Effects

Focus the heading on mount (L11), unconditionally:

```ts
useEffect(() => {
  headingRef.current?.focus();
}, []);
```

Submit the token on arrival:

```ts
useEffect(() => {
  if (handled.current) return;
  const token = params.get('token');
  if (token === null || token === '') {
    setStatus('failure');
    return;
  }
  // Do NOT latch `handled` here; latch only when a real request is about to leave.
  handled.current = true;
  setStatus('form'); // visitor may still need to type the password
}, [params]);
```

### Submit handler

```ts
function submit(): void {
  const token = params.get('token');
  if (token === null || token === '') {
    setStatus('failure');
    return;
  }
  setStatus('submitting');
  void createPublicAuthApi()
    .POST('/accounts/password-reset', { body: { token, newPassword: password }, parseAs: 'stream' })
    .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'),
          () => setStatus('failure'));
}
```

- `response.ok` is read because R15 requires distinguishing success from failure.
- `data` is never read; the scan will classify this as a non-reader, so `parseAs: 'stream'` is still required.
- `setStatus('submitting')` clears any previous failure state.

### Render

```tsx
<Screen>
  <Heading ref={headingRef}>{t('passwordReset.heading')}</Heading>
  {status === 'success' ? (
    <Text>{t('passwordReset.success')}</Text>
    <TextLink to={`/${SIGN_IN_PATH}`}>{t('passwordReset.successAction')}</TextLink>
  ) : status === 'failure' ? (
    <Text>{t('passwordReset.failureMessage')}</Text>
  ) : (
    <Form onSubmit={submit}>
      <PasswordField label={t('passwordReset.passwordLabel')} value={password} onChange={setPassword} />
      <SubmitButton>{t('passwordReset.submit')}</SubmitButton>
    </Form>
  )}
  <StatusRegion>
    {status === 'submitting' ? t('passwordReset.submitting') : null}
  </StatusRegion>
</Screen>
```

### Catalogue keys (`passwordReset`)

| Key | English | Where shown |
|---|---|---|
| `heading` | `"Reset your password"` | Form and success states |
| `passwordLabel` | `"New password"` | Form |
| `submit` | `"Reset password"` | Form |
| `submitting` | `"Resetting…"` | Status region while in flight |
| `success` | `"Your password has been reset. Sign in again on this device."` | Success state |
| `successAction` | `"Sign in"` | Success link |
| `failureMessage` | `"This reset link is not valid."` | Failure state (T54 will refine) |

All keys are flat, consistent with every other catalogue group.

---

## Route changes

Promote the existing literal `'reset'` to a named constant:

```ts
export const PASSWORD_RESET_PATH = 'reset';
```

Attach the screen in `appRoutes` with the house `// TASK 53` comment, in the same conditional branch style as the other public screens.

`routesResolveUnderAppPrefixOnly.test.tsx` already asserts that `/app/reset?token=abc` resolves to `reset` (line 163); that test must now also mount the screen, so it needs a transport stub like the `verify` case above it.

---

## Files to create

| Path | Purpose |
|---|---|
| `frontend/src/features/account/PasswordResetScreen.tsx` | The screen |
| `frontend/src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | The named test |

## Files to modify

| Path | Change |
|---|---|
| `frontend/src/app/routes.tsx` | Add `PASSWORD_RESET_PATH`; attach element |
| `frontend/src/i18n/catalogue.ts` | Add flat `passwordReset` section |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | `RENDER_SITES` 12→13; union 25→26; key-set pin |
| `frontend/src/auth/unauthenticatedRoutesRedirectToSignIn.test.tsx` | Update render-count comment; count of public screens with elements |
| `frontend/src/features/account/registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx` | Mirror count changes as source text |
| `frontend/src/app/homeRouteRendersLandingScreenAndManagesFocus.test.tsx` | Mirror union count |
| `frontend/src/app/publicRouteSetIsExactlyTheDeclaredSet.test.tsx` | Update attached-element set and describe/it titles |
| `frontend/src/app/routesResolveUnderAppPrefixOnly.test.tsx` | Add `'reset'` to `SCREENS_ATTACHED_SO_FAR`; stub transport for reset link case |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | Add census row |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | Add two rows to `PERMITTED_CREDENTIAL_HITS`: `<Form>` and `<PasswordField>` |

## Files NOT to modify

- `src/pwa/serviceWorkerNeverCachesApiResponses.test.ts` — counts backend paths, not SPA routes.
- `src/auth/signInStartsAuthorizationCodeFlowWithPkceAndRendersNoPasswordField.test.tsx` — scoped to sign-in screen.
- Sibling account screens and their suites.
- `src/app/ui/**` — primitives complete.
- `spec/`, `contracts/`, `libs/`.

---

## Test design

The named test follows the patterns of `verifyFromLinkShowsSuccessState.test.tsx` and T52's suite, with the additional credential-handling claims from the brief.

### Structure

1. **Helpers** — adapted from VerifyScreen / T52:
   - `installBrowserRequest()`
   - `installTransport(status, body, contentType)`
   - `installNeverAnswering()`
   - `installTransportFailure()`
   - `arrive(path, { strict? })`
   - `type(input, value)` via `HTMLInputElement.prototype.value` setter
   - `submit(container)`

2. **AC1 — route resolves under `/app` only, public set**
   - Path is in `PUBLIC_ROUTE_PATHS`.
   - Renders through real route table.

3. **AC2/AC3 — no session; one correct public call**
   - POSTs exactly once to `/accounts/password-reset` with `{ token, newPassword }`.
   - Token comes from `?token=`.
   - No `Authorization` header even with session storage seeded.
   - One request under StrictMode.

4. **AC4/AC5 — success says sign in on this device only**
   - Asserts success text contains "Sign in again on this device" (or the catalogue equivalent).
   - Forbidden-word vocabulary: `other devices`, `everywhere`, `all sessions`, `other browsers`, `signed out everywhere`, etc. — with a control proving the list catches a real violation.

5. **AC6 — catalogue provenance at both ends**
   - Every `passwordReset` key is looked up via `t('passwordReset.<key>')`.
   - No catalogue sentence appears as a literal in the source.

6. **AC7/AC8 — token and password reach no storage and no URL**
   - `Storage.prototype` spy + control.
   - Router state and `window.location` halves, each with a control.

7. **AC9 — token never rendered**
   - Token absent from DOM in form, success, and failure states.

8. **AC10 — `parseAs: 'stream'` + T175 census**
   - Source scan asserts `parseAs: 'stream'`.
   - Census row updated.

9. **AC11 — no artificial delay**
   - Inherited from the tree-wide timer scan; no new entry needed.

10. **AC12 — one `<h1>`, managed focus, live region**
    - Exactly one `h1`.
    - Focus moves to heading on mount.
    - In-flight state announced in `StatusRegion`.

11. **AC13 — primitives only**
    - Source scan for bare elements.

12. **Token handling**
    - Tokenless arrival → failure.
    - Token arriving after tokenless arrival still submits.
    - `handled` guard prevents double POST under StrictMode.

---

## Acceptance criteria mapping

| AC | How held |
|---|---|
| AC1 | Public route set membership; resolves under `/app` only. |
| AC2 | Renders with no session; no bearer even with seeded storage. |
| AC3 | One POST to `/accounts/password-reset` with token + newPassword; one request under StrictMode. |
| AC4 | Success text comes from catalogue and says sign in again on this device. |
| AC5 | Forbidden-word vocabulary with control; no cross-device claim. |
| AC6 | Every key through `t()`; no English literal in source. |
| AC7 | Token and password not in `sessionStorage`/`localStorage`; spy with control. |
| AC8 | Token and password not in URL; router + window controls. |
| AC9 | Token never rendered. |
| AC10 | `parseAs: 'stream'`; T175 census row. |
| AC11 | Timer scan; no artificial delay. |
| AC12 | One `<h1>`; focus to heading; live region for in-flight. |
| AC13 | Design-system primitives only. |
| AC14 | Whole suite, `oxlint`, `tsc --noEmit` green. |
| AC15 | Every new case fails before the screen exists. |

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Forgetting one of the ten count-mirroring files | The brief enumerated them by grepping; follow the list exactly. |
| `PasswordField` trips credential scan | Add two rows to `PERMITTED_CREDENTIAL_HITS`. |
| `response.ok` makes the call look like a reader to T175 | The scan checks for `data` usage, not `response`; the handler destructures `{ response }`. |
| Cross-device claim leaks in | Forbidden-word vocabulary + control. |
| Success link is out of scope | OQ-T53-3 decided yes; link text is catalogue-based. |

---

## Design complete

Next: Phase 4 — owner gate. The screen, catalogue, route and named test are ready for ratification before implementation begins.
