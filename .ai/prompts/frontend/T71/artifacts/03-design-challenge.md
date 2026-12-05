<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T71 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T71 — Disable needs password and code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: management without a signal

T71 adds the disable surface to the same route that handles enrollment. The client cannot read whether the visitor is enrolled in TOTP, so the screen must choose between offering the surface unconditionally, probing with a write, or adding a backend field. The choice decides the shape of the whole task.

## 2 · OQ-T71-1: how the screen knows to offer disabling

### 2.1 Option A — offer unconditionally

**Argument:** honest about what the client knows; needs no new signal.

**Problem:** the disable form would sit on a screen whose heading says "Set up an authenticator app". An unenrolled visitor would see both enrollment and disable, or a disable form that fails on submit. The UX is incoherent and the failure is avoidable.

### 2.2 Option B — probe with `POST /accounts/me/mfa/totp`

**Argument:** the begin operation already returns **409 already-enrolled** for an enrolled visitor. That is the only enrollment signal the SPA has, and using it avoids a backend change.

**Problem:** it is a write used as a read. For an enrolled visitor, every arrival at `/app/account/mfa` calls begin and gets 409.

**Counter:** the begin operation for an enrolled user is effectively a no-op that reports state. The server returns 409 without side effect. It is the least-bad signal available, and the alternative is an incoherent screen.

### 2.3 Option C — add an MFA field to `AccountResponse`

**Argument:** correct; the backend owns the truth.

**Problem:** `contracts/` is not editable here, so this is out of scope for T71.

### 2.4 Verdict

**Adopt Option B.** The screen calls begin on mount. On **201**, show enrollment. On **409**, show disable. On other failure, show the existing begin failure state. This is coherent with L5's "enrollment and management" wizard and with the signal the server already provides.

### 2.5 Consequence for predecessor tests

T69's remount case and T70's no-codes case currently expect a 409 begin response to show the begin failure message. With Option B, 409 shows the disable form. Those predecessor cases must be narrowed to assert only what is still their business: no recovery codes, no acknowledgement gate, no persistence. They should not assert the exact failure message, because the screen's response to 409 is now T71's management UI.

## 3 · OQ-T71-3: one form or two, and the L2 prose

### 3.1 One form, conditionally rendered

The disable operation is a different endpoint and a different submit handler from enrollment confirm. However, only one of the two UIs is visible at a time under Option B. A single `<Form>` render site is therefore enough:

- `view === 'enroll'` renders the existing confirm form.
- `view === 'disable'` renders the disable form.

This keeps `MfaEnrollmentScreen.tsx` at one `<Form>` mount in the credential budget.

### 3.2 The L2 prose in `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`

The current sentence says the SPA collects a password "exactly once, to create an account, and never to authenticate one". T71 makes that false: it collects `currentPassword` to re-authenticate a management action.

The revised distinction must be:

- Password is **never collected for interactive login** (L2 — SAS-hosted).
- Password **is collected** when the spec requires re-authentication for an authenticated account-management action: changing password (R16, T55) and disabling MFA (R12, T71).
- Account creation (R1, T43) is the positive case the table was built around.

The header sentence should be rewritten accordingly, and a new row added for `MfaEnrollmentScreen.tsx`'s `<Form>` with R12 as the reason.

## 4 · OQ-T71-2: client-side bound for `currentPassword`

### 4.1 Use `features/account/passwordLength.ts`

The contract schema sets `maxLength: 128` for `currentPassword`. `passwordLength.ts` is the project's precedent for documenting the server's policy ceiling in the UI. Import it and pass `maxLength={PASSWORD_MAX_LENGTH}` to `PasswordField`.

### 4.2 It is documentation, not enforcement

The server enforces the bound. The client-side maxLength prevents typing past it, which is a UX convenience, not a security control.

## 5 · State model

### 5.1 Add a view mode

```ts
type View = 'pending' | 'enroll' | 'disable';
```

- `pending` while begin is in flight.
- `enroll` on 201 or on begin error.
- `disable` on 409.

### 5.2 Add disable state

```ts
const [disablePassword, setDisablePassword] = useState('');
const [disableCode, setDisableCode] = useState('');
const [disableStatus, setDisableStatus] = useState<'idle' | 'submitting' | 'success' | 'failure'>('idle');
```

### 5.3 Why not extend `status`

The existing `status` union already covers begin/confirm failure with `failureContext`. Extending it with disable states would make render branches branch on `status` alone and lose the separation between enrollment and disable. A separate `disableStatus` keeps the two flows orthogonal.

## 6 · The disable flow

### 6.1 Rendered UI

When `view === 'disable'`:

- Heading: "Disable authenticator app" or similar catalogue key.
- StatusRegion: empty initially.
- `PasswordField` for `currentPassword`.
- `TotpCodeField` for `code`.
- `SubmitButton`: "Disable MFA".
- No checkbox, no recovery codes, no copy control.

### 6.2 Validation

Disable must not call the backend while either field is empty or whitespace-only. This is the task's central claim (AC2).

### 6.3 The request

```ts
.DELETE('/accounts/me/mfa/totp', { body: { currentPassword, code } })
```

The contract declares only 204, but the client must handle 400/401 generically because `openapi-fetch` will surface them.

### 6.4 Outcomes

- **204:** `disableStatus = 'success'`. StatusRegion shows success message. Form unmounts (or submit button disabled via absence).
- **400/401:** `disableStatus = 'failure'`. StatusRegion shows failure message. Form stays usable; fields are not cleared.
- **Network failure:** same as 400/401.

### 6.5 401 is final

Add `'DELETE /accounts/me/mfa/totp'` to `AUTH_FINAL_401_OPERATIONS` so the session boundary does not try to renew on a wrong credential. The suite must assert the operation is in the set (AC7).

### 6.6 Password and code are not persisted

AC6 requires the same persistence sweep as T69, but for the disable values. Reuse T69's approach: spy storage, source-scan for storage APIs, and assert nothing survives in the DOM after success.

## 7 · Focus management

- When `view` switches to `disable`, move focus to the heading (`headingRef`).
- On disable failure, move focus to the first field or keep it where the visitor is. The failure line is in `StatusRegion`, which is a live region.
- On disable success, focus moves to the heading so the success message is announced.

## 8 · Files

### Create

| Path | What |
|---|---|
| `frontend/src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | The named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | Add disable flow, view mode, disable state |
| `frontend/src/api/client.ts` | Add `DELETE /accounts/me/mfa/totp` to `AUTH_FINAL_401_OPERATIONS` |
| `frontend/src/i18n/catalogue.ts` | Add disable-related keys |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | Update L2 prose; add MfaEnrollmentScreen form row |
| `frontend/src/auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | Update permitted-copy rows if needed |
| T70's suite | Move `disable`, `currentPassword`, `PasswordField` out of the union; leave the rest |
| T69/T70 suites | Narrow remount/no-codes cases to not assert begin failure message on 409 |

### Do not modify

- `spec/**`
- `contracts/**`
- `libs/ts/api-client/src/generated/**`
- `app/ui/**`
- `api/sessionBoundary.ts`

## 9 · Acceptance criteria shape

1. On 409 begin, the screen shows the disable form with password and code fields.
2. On 201 begin, the screen shows the enrollment flow.
3. No request is sent while either disable field is empty or whitespace-only.
4. With both present, exactly one `DELETE /accounts/me/mfa/totp` is sent with body `{ currentPassword, code }`.
5. 204 shows success in the live region and removes/unmounts the form.
6. 400/401 shows failure in the live region, keeps the form usable, and does not claim the session ended.
7. `DELETE /accounts/me/mfa/totp` is in `AUTH_FINAL_401_OPERATIONS`.
8. Neither value is persisted, appears in a URL, or survives in the DOM after success.
9. Keyboard-operable; focus managed on outcome.
10. All strings from catalogue; no primitive carries copy.
11. No new route.
12. T70's union re-stated with `disable`, `currentPassword`, `PasswordField` removed; predecessors pinned.
13. Header limits written down.

## 10 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Write-as-read probe is objectionable | Document that 409 is the only available signal; note in header limits that contracts/ change would be preferable |
| Predecessor tests break on 409 branch | Narrow them to their own claims; do not assert T71's message |
| L2 prose rewrite is missed | Pin the new sentence in `loginChallenge...` |
| Second form raises credential count | Use one conditionally rendered form |
| 401 triggers renewal | Add to `AUTH_FINAL_401_OPERATIONS` and assert it |
| Password persists | Reuse T69's sweep |

## 11 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T71-1 | How to know enrollment status? | Probe with begin; 409 → disable, 201 → enroll |
| OQ-T71-3 | One form or two? | One form, conditionally rendered; rewrite L2 prose |
| OQ-T71-2 | Client-side bound? | Use `passwordLength.ts` / 128 for documentation |

## 12 · Deviation from the brief

The brief leans toward Option A (offer unconditionally) but says Phase 3 should choose. **Option B is chosen** because Option A produces an incoherent screen and Option C is out of scope. The cost is updating predecessor tests and accepting a write-as-read probe, both of which are manageable and documented.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
