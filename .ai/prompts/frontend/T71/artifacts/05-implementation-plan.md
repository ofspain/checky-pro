<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T71 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T71 — Disable needs password and code |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |

**One deviation from Phase 3, and the file being edited is the authority for it** (§1). Everything else
follows the freeze.

---

## 1 · The state model: one flat union, not three

Phase 3 §5 proposes `view: 'pending' | 'enroll' | 'disable'` **plus** a separate `disableStatus`, beside
the existing `status`. **`MfaEnrollmentScreen.tsx:113-119` argues against exactly that, in its own
words:**

> *"ONE FLAT STATUS, NOT A STATUS PER STEP. Two unions — one for begin, one for confirm — would have made
> every render branch ask two questions and would have left the illegal combinations expressible ('ready'
> while 'confirmed')."*

Phase 3's shape would make **three** unions and would make `view: 'enroll'` with
`disableStatus: 'success'` expressible — a screen offering enrollment while claiming MFA was turned off.
Phase 3's stated reason is *"keeps the two flows orthogonal"*, but **the flows are not orthogonal: they
are mutually exclusive**, decided by one response, and a union is how you say that in a type.

**Plan: extend the existing union.**

```ts
const [status, setStatus] = useState<
  'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'
  | 'offering' | 'disabling' | 'disabled'>('submitting');
const [failureContext, setFailureContext] = useState<'begin' | 'confirm' | 'disable'>('begin');
```

| state | meaning |
|---|---|
| `offering` | begin answered **409** — the account is enrolled, so the disable form is what this screen is for |
| `disabling` | the `DELETE` is in flight |
| `disabled` | **204** — MFA is off |

and the derived boolean that mirrors `confirmFailed` exactly:

```ts
const disableFailed = status === 'failure' && failureContext === 'disable';
```

Three states and one `failureContext` value, in **one** union, with no illegal combination expressible.

### 1.1 · Which rejection, beside the status

D7 needs the screen to distinguish a wrong password from a wrong code. That is *"one state with one piece
of extra information"* — the shape `ChangePasswordScreen` settled and this file's header already cites:

```ts
const [disableRejection, setDisableRejection] = useState<'password' | 'code' | 'incomplete' | 'unknown'>('unknown');
```

`incomplete` is the local guard's own arm (§3), so a refusal to send is not reported as a server
rejection.

## 2 · The begin effect reads the status it already receives

Current (`:154-169`) discards it:

```ts
const uri = response.ok ? (data?.provisioningUri ?? '') : '';
setProvisioningUri(uri);
setFailureContext('begin');
setStatus(uri === '' ? 'failure' : 'ready');
```

Planned: branch on `response.status === 409` **before** the uri test, per **D3** (status, never the
problem `type` — §2.3 of the freeze). The `catch` arm is unchanged: a transport failure is still a begin
failure.

## 3 · The guard is the task's central claim

```ts
function disable(): void {
  if (status === 'disabling') return;              // one request per action, as `confirm` does
  const password = disablePassword;                 // NOT trimmed - see below
  const trimmedCode = disableCode.trim();
  if (password === '' || trimmedCode === '') {
    setDisableRejection('incomplete');
    setFailureContext('disable');
    setStatus('failure');
    return;                                         // R12: no request leaves
  }
  …
}
```

**The password is not trimmed and the code is.** A leading or trailing space may be *part of* a password —
trimming it would silently send a different credential than the visitor typed and report a server
rejection they cannot explain. A TOTP code has no such case: the server's `@NotBlank` is the precedent
`confirm` already follows. **The emptiness test on the password is therefore `=== ''` and not
`.trim() === ''`** — which makes a whitespace-only *password* a thing this client sends, and the server
rejects it. That is the correct division of authority, and the suite states it.

## 4 · The request

```ts
void createAuthApi(tabSessionBoundary(navigate))
  .DELETE('/accounts/me/mfa/totp', {
    body: { currentPassword: password, code: trimmedCode },
    parseAs: 'stream',
  })
  .then(({ response }) => { … }, () => { … });
```

`parseAs: 'stream'` because **the screen reads no body**: D3 branches on `response.status`, which needs no
parse. That makes the call a non-reader under
`generatedClientCallsDoNotParseBodiesTheyNeverRead`, and its rule is satisfied by construction rather
than by exemption.

Outcomes, from the freeze's measured table:

| status | state |
|---|---|
| **204** | `status = 'disabled'` |
| **400** | `failure`, `disableRejection = 'password'` |
| **401** | `failure`, `disableRejection = 'code'` |
| anything else, or a transport failure | `failure`, `disableRejection = 'unknown'` |

## 5 · Copy — and why three rejection lines, not one

`confirmFailureMessage`'s comment explains why T67 used **one** line for four failures:

> *"there is no declared `type` to tell them apart with … so 'That code was not accepted' would be false
> in two of the four cases it covers."*

**T71's case is the opposite, and it is measured:** the statuses differ — 400 for the password, 401 for
the code — so one line would discard information the server actually gives, and send a visitor to check
their authenticator app when their password was the problem. L4's enumeration-safety does not apply: this
is an authenticated visitor acting on **their own** account, learning nothing about anyone else's.

| key | |
|---|---|
| `disableHeading` | names what this view is for; the one `<Heading>` element takes it conditionally |
| `disableIntro` | says both things are needed and **why** — the action cannot be undone from here |
| `disablePasswordLabel` | the current password, named as the visitor's own |
| `disableAction` | the submit; names the outcome, never "Submit" |
| `disabling` | the in-flight line, matching `submitting`/`confirming` |
| `disableSuccessMessage` | MFA is off, and what that means next time they sign in |
| `disableIncompleteMessage` | the local refusal — says what is missing, blames nothing |
| `disablePasswordRejectedMessage` | the password was wrong |
| `disableCodeRejectedMessage` | the code was wrong |
| `disableFailureMessage` | the unknown arm |

`totpCodeLabel` is **reused**, not duplicated: *"Code from your authenticator app"* is as true here as in
the confirm step, and a second key with the same words would be two things to keep in step.

## 6 · Render: one `<Form>` spelling

**D5** requires exactly one `<Form>` in the file's source, because the credential budget is a **source**
scan. Plan:

```tsx
{status === 'ready' || status === 'confirming' || confirmFailed
  || status === 'offering' || status === 'disabling' || disableFailed ? (
  <Form onSubmit={offeringDisable ? disable : confirm}>
    {offeringDisable ? <>…password + code fields…</> : <>…the confirm field…</>}
    <SubmitButton>{t(offeringDisable ? 'mfa.disableAction' : 'mfa.confirmAction')}</SubmitButton>
  </Form>
) : null}
```

The QR block stays gated on the enroll states alone, so an enrolled visitor never sees a provisioning
URI — there is none to show, and `provisioningUri` is `''` on the 409 path.

## 7 · Focus (D11)

The existing effect moves focus to the heading on `'ready'` and `'confirmed'`. Add `'offering'` and
`'disabled'` — the view changed under the visitor, so the heading is what orients them. **Failure focuses
the field**, exactly as T67 settled: `codeRef` for a code rejection, a new `passwordRef` for a password
rejection, and the heading for neither. T67's own comment is the authority: moving focus to the heading on
a retryable failure *"would take it off the field they are about to correct."*

## 8 · Files

| modify | |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | §1–§7 |
| `api/client.ts` | `AUTH_FINAL_401_OPERATIONS` += `'DELETE /accounts/me/mfa/totp'`, with the measurement as its comment |
| `i18n/catalogue.ts` | the ten keys |
| `auth/loginChallengeRunsInsideSasFlow…` | the L2 sentence (freeze §5.1), permitted-copy rows, and the credential budget |
| `auth/sasRefusalForUnenrolled…` | permitted-copy rows |
| `features/mfa/recoveryCodesRequireAcknowledgement.test.tsx` | T70's union: remove the three needles; **and correct its fixture** |
| `features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` | narrow the remount case; **correct `ALREADY_ENROLLED`** |
| `features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx`, `enrollmentConfirmRequiresLiveCode.test.tsx` | scope scans, if their needles now fire |

| create | |
|---|---|
| `features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | the named suite, AC1–AC14 |

**No census edit.** No new primitive, so the sixteen census sites are untouched — the first MFA task in
five for which that is true.

## 9 · Order of work

1. the catalogue keys;
2. `AUTH_FINAL_401_OPERATIONS` **and** the two fixture corrections — independent of the screen, and the
   fixtures must be right before anything branches on them;
3. the screen;
4. the named suite;
5. the cross-suite edits the gates demand, each one run to see it fail first.

**Phase 5 complete.**
