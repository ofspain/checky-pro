<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T72 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T72 — Regenerate shows once |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: replacing a secret that is already on screen

T72 adds regeneration of recovery codes for an enrolled account. The server deletes every existing code and mints ten new ones. The risk is not rendering the new set — T68 already built that — but ensuring the new set **replaces** the old display, acknowledgement gate, and copy state cleanly. A visitor must not see two sets, must not see new codes under an old acknowledgement, and must not copy from a stale outcome.

## 2 · Where the regenerate affordance lives

### 2.1 The enrolled view is the management view

The screen learns that the visitor is enrolled when `POST /accounts/me/mfa/totp` returns **409**. That branch currently sets `status='offering'` and shows the disable form (T71).

**Decision:** The regenerate affordance lives on that same enrolled-management view, below the disable form. An enrolled visitor sees:

1. The disable form (current password + TOTP code).
2. A "Regenerate recovery codes" button.

### 2.2 Why not on the post-enrollment `confirmed` view

The `confirmed` state means "the server just confirmed an enrollment and handed back one set". Regeneration is a later management action for an already-enrolled account. Offering it immediately after enrollment would add a second destructive action beside the acknowledgement gate and would confuse the one-time display. The visitor can navigate away and back to reach management.

### 2.3 Why not on the `disabled` success view

After a successful disable, MFA is off. There are no recovery codes to regenerate. The affordance belongs only where the account is enrolled.

## 3 · State model

### 3.1 Extend the status union

Add `'regenerating'` and reuse `'failure'` with a new `failureContext='regenerate'`.

```ts
const [status, setStatus] = useState<
  'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'
  | 'offering' | 'disabling' | 'disabled'
  | 'regenerating'>('submitting');

const [failureContext, setFailureContext] =
  useState<'begin' | 'confirm' | 'disable' | 'regenerate'>('begin');
```

### 3.2 Add regenerate state

```ts
const [regeneratePassword, setRegeneratePassword] = useState('');
const [regenerateCode, setRegenerateCode] = useState('');
const [regenerateRejection, setRegenerateRejection] =
  useState<'password' | 'code' | 'not-enrolled' | 'incomplete' | 'unknown'>('unknown');
const regenerating = useRef(false);
```

### 3.3 Reuse the `confirmed` state for the new set

The display of recovery codes + gate + copy is identical whether the set came from enrollment or regeneration. On regenerate success:

```ts
setRecoveryCodes(body.recoveryCodes ?? []);
setAcknowledged(false);
setCopyOutcome('untried');
setRegeneratePassword('');
setRegenerateCode('');
setStatus('confirmed');
```

This is the mechanism for OQ-T72-2: the gate re-arms and the copy outcome resets because the state is explicitly replaced.

## 4 · The regenerate flow

### 4.1 Offering the affordance

On `status === 'offering'` (and only there), render the disable form and an `ActionButton` labelled "Regenerate recovery codes". The button is `type="button"` so it does not submit the disable form.

### 4.2 Entering regenerate credential mode

Clicking the affordance sets `status='regenerating'`. The form now shows:

- `mfa.regenerateHeading` in the heading.
- `mfa.regenerateIntro` explaining the consequence (old codes stop working).
- `PasswordField` bound to `regeneratePassword`.
- `TotpCodeField` bound to `regenerateCode`.
- `SubmitButton` with `mfa.regenerateAction`.

### 4.3 Validation

Same asymmetry as T71:

- `regenerateCode.trim() === ''` → local refusal (`incomplete`).
- `regeneratePassword === ''` → local refusal (`incomplete`).
- A whitespace-only password is sent; the server judges it.
- The code is trimmed before sending.

### 4.4 The request

```ts
.POST('/accounts/me/mfa/recovery-codes', {
  body: { currentPassword: regeneratePassword, code: regenerateCode.trim() },
  parseAs: 'stream',
})
```

`parseAs: 'stream'` because the body must be read only on success, mirroring T67/T68's confirm handling.

### 4.5 Outcomes

- **200:** replace codes, re-arm gate, reset copy, clear credentials, set `status='confirmed'`.
- **400:** password rejected. Set `failureContext='regenerate'`, `regenerateRejection='password'`, `status='failure'`. Leave regenerate form usable.
- **401:** code rejected. Set `regenerateRejection='code'`, `status='failure'`. Leave form usable.
- **404:** MFA not enrolled. Set `regenerateRejection='not-enrolled'`, `status='failure'`. Leave form usable.
- **Other / transport:** `regenerateRejection='unknown'`, `status='failure'`. Leave form usable.

## 5 · The single-form constraint

### 5.1 One `<Form>` spelling

The screen must still spell `<Form>` exactly once. The form's `onSubmit` and children switch based on status:

- `offering` / `disabling` / disable failure → disable submit, disable fields.
- `regenerating` / regenerate failure → regenerate submit, regenerate fields.

### 5.2 Separate field state

Use separate state for disable and regenerate credentials. Reusing the same state would cause the disable form to remember a failed regenerate attempt and vice versa. T71's source pin on `setDisablePassword('')` in the disable success arm also makes renaming costly.

## 6 · Focus and announcement

- When entering `regenerating`, move focus to the heading so the visitor knows the screen changed.
- On regenerate failure, focus the refused field (password, code, or password for incomplete).
- On regenerate success, the existing `status='confirmed'` effect moves focus to the heading.
- Every outcome (success, password rejected, code rejected, not enrolled, in-flight, unknown) is rendered in `StatusRegion`.

## 7 · Exactly once

### 7.1 Reuse T68's instruments

The new set is shown in the same `confirmed` state as an enrollment set. T68's existing protections apply:

- Codes live only in component state.
- A remount calls begin again; an enrolled visitor gets `offering`, not `confirmed`, so the codes are gone.
- T69's persistence sweep still covers them.

### 7.2 Replacement, not append

AC5 requires the new set to replace the old. The test must use **disjoint fixtures**: `FIRST_CODES` and `SECOND_CODES` with no overlap. After regeneration:

- Every code in `SECOND_CODES` is rendered.
- No code in `FIRST_CODES` is rendered.
- The old acknowledgement and copy outcome are gone.

## 8 · Files

### Create

| Path | What |
|---|---|
| `frontend/src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | The named suite |

### Modify

| Path | Change |
|---|---|
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | Regenerate affordance, flow, and state |
| `frontend/src/i18n/catalogue.ts` | New keys |
| `frontend/src/api/client.ts` | Add `POST /accounts/me/mfa/recovery-codes` to `AUTH_FINAL_401_OPERATIONS` |
| `frontend/src/auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | Update credential-budget reason to include R13; update copy budget |
| `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | Update catalogue key-set pin |
| `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | List this call as a body reader |
| T66, T67, T68, T70, T71 MFA suites | Remove `/regenerate/i` and `/recovery-codes/` from scope scans; re-pin T70's union |

### Do not modify

- `spec/**`
- `contracts/**`
- `libs/ts/api-client/src/generated/**`
- `app/ui/**`
- `api/sessionBoundary.ts`
- `app/routes.tsx`

## 9 · Acceptance criteria shape

1. Regenerate affordance appears only on the enrolled (`offering`) view.
2. No request leaves without both credentials.
3. Exactly one `POST /accounts/me/mfa/recovery-codes` per action, body `{ currentPassword, code }`.
4. 200 response renders all new codes exactly once.
5. New codes replace old codes; fixtures are disjoint.
6. Acknowledgement checkbox unticks and copy outcome resets on success.
7. No persistence, URL leak, or DOM residue after success.
8. 400→password, 401→code, 404→not enrolled, transport→unknown; each leaves the form usable.
9. Operation is in `AUTH_FINAL_401_OPERATIONS`; both `isFinal401` halves hold.
10. Outcomes announced in live region; focus managed.
11. All copy from catalogue; no new route; one `<Form>` spelling.
12. Predecessor scans updated; T70 union re-stated.
13. Header records what the client cannot know.

## 10 · Risks and mitigations

| Risk | Mitigation |
|---|---|
| Two sets visible at once | Replace `recoveryCodes`, don't append; use disjoint fixtures |
| Old acknowledgement carried over | Explicitly `setAcknowledged(false)` on success |
| Old copy outcome carried over | Explicitly `setCopyOutcome('untried')` on success |
| Second form raises credential budget | Use one `<Form>` with conditional submit/children |
| Double submit replaces the set being read | Ref guard, not status guard |
| 404 read as "try again" | Distinct `not-enrolled` message |
| Failure destroys existing display | Leave form usable; do not navigate or clear codes on failure |

## 11 · Open questions resolved

| # | Question | Resolution |
|---|---|---|
| OQ-T72-1 | Where the affordance sits | On the enrolled-management (`offering`) view, below the disable form |
| OQ-T72-2 | Reset mechanism for gate and copy | Explicit state reset on regenerate success |
| OQ-T72-3 | 400/401/404 shapes | Follow T71's measured asymmetry; 404 is `not-enrolled` and stated as such |

## 12 · Deviation from the brief

The brief does not prejudge OQ-T72-1 or OQ-T72-2. This challenge chooses the management-view placement and explicit state reset. Both are minimally intrusive and reuse the display logic T68/T70 already built.

**Phase 3 complete. The design is ready for Phase 4 freeze and Phase 5-6 implementation.**
