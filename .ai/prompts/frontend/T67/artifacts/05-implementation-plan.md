<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T67 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

No code written. Every file below traces to the freeze's §5.

---

## 1 · The freeze told this phase to derive D10's sites by grep. It is **eleven**, not eight

The frozen brief named *"at least eight"* sites in
`frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` and instructed Phase 5 to derive
them rather than trust the table. Derived:

| # | Site | Change |
|---|---|---|
| 1 | `:60` | the render harness's import list gains `TotpCodeField` |
| 2 | `:142-171` `PRIMITIVES` | gains `'TotpCodeField'` — **last**, because the list is asserted sorted (`:313-314`) and `'TextLink' < 'TotpCodeField'` |
| 3 | `:311` | `expect(PRIMITIVES …).toHaveLength(14)` → **15** |
| 4 | `:190-199` `ELEMENT_COUNT_EXCEPTIONS` | gains `'app/ui/TotpCodeField.tsx': 2` — the **fifth** row |
| 5 | `:473` | `expect(Object.keys(ELEMENT_COUNT_EXCEPTIONS) …).toHaveLength(4)` → **5** |
| 6 | `:476` | the hardcoded label/control loop gains `'app/ui/TotpCodeField.tsx'` |
| 7 | `:333` | `expect(expectedBearers …).toHaveLength(13)` → **14** |
| 8 | `:648` `REQUIRED_UTILITIES` | gains `TotpCodeField: ['text-step-0', 'text-text', 'bg-surface']`. **Type-enforced**: the record is `Record<(typeof PRIMITIVES)[number], readonly string[]>`, so omitting it is a `tsc` error, not a test failure |
| 9 | `:687` `FOCUSABLE` | gains `'TotpCodeField'` |
| 10 | `:852-866` | the render harness gains a rendered `<TotpCodeField ref label value onChange />` |
| 11 | `:892-894` | the ref-forwarding map gains `TotpCodeField: 'INPUT'` |

**Plus a twelfth that neither Phase 3 artifact nor the freeze saw, and which this file's own comments say is
the one everybody misses.** The case at `:969` — *"keeps the catalogue's key set exactly as it was (AC11)"*,
running to `:1146` — holds a **hardcoded, sorted, set-equality list of every catalogue key in the
application**, with `'mfa.*'` at `:1087-1092`. Its own annotations record four tasks walking into
it in a row — T45's F9 *"said this file needed no change and the freeze accepted that. It was wrong"*; T47
*"the identical blind spot one task later"*; T48's plan *"predicted the catalogue step would leave the suite
at 2016/2016"*; T49's **frozen brief** listing the whole file under *"Files NOT to Modify"* — and T52's note
that *"**no** tree-wide 'every key is RENDERED' pin exists"*, so **this set-equality case is the only thing a
new catalogue section fires**.

D9's five keys therefore go here too, in sorted position inside the `mfa.` block:

```
'mfa.beginFailureMessage', 'mfa.confirmAction', 'mfa.confirmFailureMessage',
'mfa.confirmSuccessMessage', 'mfa.confirming', 'mfa.heading', 'mfa.manualEntryHint',
'mfa.provisioningUriLabel', 'mfa.qrAccessibleName', 'mfa.submitting', 'mfa.totpCodeLabel',
```

The comparator was checked rather than assumed: `:970-974` builds the paths and compares
`paths.sort()`, i.e. `Array.prototype.sort`'s default UTF-16 code-unit order — so
`'mfa.confirmSuccessMessage'` sorts **before** `'mfa.confirming'`, because `'S'` (0x53) precedes `'i'`
(0x69). A locale-aware comparator would have put them the other way round.

**Consequence for execution order (§6):** the catalogue step alone turns the suite red. Keys and their
renderers land in one commit.

## 2 · D2's no-`maxLength` rule is already enforced, and that is worth knowing before writing the primitive

`:487-510` is a case titled *"gives NO primitive a length cap of its own, because the attribute counts the
wrong unit (T44)"*, and its own comment records that it used to loop over a hardcoded two-file list while
*claiming* to cover *"a field a later task adds"* — *"false in the direction that matters, because it told
the next reader the hazard was handled"*. It now loops over `PRIMITIVE_FILES`, so **`TotpCodeField` joins
that scan the moment it joins the layer**.

So AC11's *structural* half is already instrumented by the house. T67's own suite still owes the
**behavioural** half: a 20-character non-numeric code must reach the transport verbatim. A scan proving the
attribute is absent is not the same claim as a value surviving the round trip.

## 3 · Files to create

### `frontend/src/app/ui/TotpCodeField.tsx`

Modelled on `PasswordField.tsx` (read in full; same two-element shape, same `useId`, same class strings).

```ts
export const TotpCodeField = forwardRef<HTMLInputElement, {
  label: ReactNode;
  value: string;
  onChange: (next: string) => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}>(function TotpCodeField(props, ref) { … })
```

Renders, in this order (the suite asserts `tags[0] === 'label'` at `:484`):

1. `<label htmlFor={id}>{label}</label>`
2. `<input ref={ref} id={id} type="text" inputMode="numeric" autoComplete="one-time-code" value onChange aria-invalid aria-describedby />`

Set **inside**, never props (rule 2): `type`, `inputMode`, `autoComplete`, the `htmlFor`/`id` pair.
**Absent**: `className`, `style`, `maxLength`, `pattern`, `minLength`, `required`, any digits-only filter in
`onChange`. `onChange` hands back the string, never the event.

Header must record: why `type="text"` and not `type="number"` (a number input strips leading zeros and adds
spinners — a TOTP code is a fixed-width digit string, not a quantity); why no `maxLength` (the contract is
`maxLength: 20` with no `minLength` and no `pattern`, and `:487`'s case forbids the attribute on every
primitive anyway); and why it is a third field file rather than a `type` prop on a shared one — the same
argument `PasswordField.tsx:15-20` makes for itself.

### `frontend/src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx`

The named suite, 21 cases per the freeze §7. Helpers follow T66's suite and
`changePasswordRequiresCurrentPassword.test.tsx`: `installTypedTransport`, `settle`, `settleUntil`,
`arrive(path)` mounting the real `appRoutes`, and an `afterEach` doing `clearAccessToken()` +
`resetTabSessionBoundary()` + `vi.unstubAllGlobals()`. **FU-T43-2: this is the eighth copy of the transport
helper.**

The transport stub must be able to answer with **headers**, which T66's did not need. Case 11 (AC4) sets
`{'www-authenticate': 'Bearer error="invalid_token", …'}` with an empty body; cases 2-5 set
`content-type: application/problem+json` with a body and **no** challenge. The verbatim challenge string is
available at `profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx:1918-1920`, measured 2026-10-31.

## 4 · Files to modify

### `frontend/src/api/sessionBoundary.ts`

```ts
middleware(
  publicOperations: ReadonlySet<string>,
  final401Operations?: ReadonlySet<string>,
): Middleware
```

`final401Operations` is **optional**, so the three existing boundary suites
(`parallel401sTriggerExactlyOneRenewal.test.ts`, `siblingTabsShareOneRenewal.test.ts`,
`rateLimitedResponseShowsGenericCopyWithoutReplay.test.tsx`) and every test construction keep compiling
untouched. In `onResponse`, immediately after the existing public/401 guard at `:115`:

```ts
if (final401Operations?.has(`${request.method} ${schemaPath}`)
    && !response.headers.has('www-authenticate')) return response;
```

**Private helper:** `isFinal401(request, schemaPath, response)`, so the two-term rule is named once and the
condition reads as the rule rather than as two coincidental checks.

Header must state D1's three properties in the file's own voice: the test is a **header**, so nothing reads
or consumes the body and every caller still parses its own response; the set is opt-in and holds one entry,
so no other operation changes; and an unrecognised shape falls through to *renew*, which is the existing
behaviour — the new branch can only ever be reached deliberately.

### `frontend/src/api/client.ts`

```ts
/** Bearer-backed operations whose 401 means "the credential in the BODY was rejected", not "the session is over". */
export const AUTH_FINAL_401_OPERATIONS: ReadonlySet<string> = new Set([
  'POST /accounts/me/mfa/totp/confirm',
]);
```

`createAuthApi` passes it: `client.use(boundary.middleware(AUTH_PUBLIC_OPERATIONS, AUTH_FINAL_401_OPERATIONS))`.
`createOidcApi` — **in this same file at `:76`, not in a non-existent `api/oidc.ts`** (the freeze's
correction of Kimi §1.4) — passes nothing new; the OIDC contract has no such operation, and the parameter is
optional, so that factory is left exactly as it is. The asymmetry is deliberate and gets a sentence, because
`client.ts:67-75` already explains why the two factories are mirrored rather than generalised and a silent
divergence would read as an oversight.

### `frontend/src/app/ui/index.ts`

`export { TotpCodeField } from './TotpCodeField';` — alphabetical, after `TextLink`. The header's "TASK 66
WAS THAT SCREEN, AND THE PREDICTION HELD" paragraph gains a sentence: the same screen has now needed a
**second** primitive, and this one *is* an item from the list of seven's neighbourhood — a form field, the
one the paragraph says a library is not needed for. Still none of the seven is rendered anywhere.

### `frontend/src/features/mfa/MfaEnrollmentScreen.tsx`

State (D3):

```ts
const [status, setStatus] = useState<'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'>('submitting');
const [failureContext, setFailureContext] = useState<'begin' | 'confirm'>('begin');
const [code, setCode] = useState('');
const codeRef = useRef<HTMLInputElement>(null);
```

**Private function `confirm(): void`** — the submit handler:

1. return immediately if `status === 'confirming'` (D6);
2. `const trimmed = code.trim()`; if empty → `failureContext = 'confirm'`, `status = 'failure'`, focus the
   field, **return without any request** (D8, AC5);
3. `status = 'confirming'`;
4. `createAuthApi(tabSessionBoundary(navigate)).POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed } })`;
5. on settle: `response.ok` → `'confirmed'`; otherwise `failureContext = 'confirm'`, `'failure'`. **`data` is
   not read, not destructured, not passed anywhere** (D11, AC12);
6. on rejection: `'failure'`, context `'confirm'`.

Open question for the implementation, flagged not guessed: whether the trimmed value or the raw value is
sent. **Frozen answer: the trimmed value**, because that is what the guard judged, and sending something the
guard did not inspect is the correlated-fixture hazard in another costume.

Focus effect (D7): `ready` and `confirmed` → `headingRef`; `failure` with context `'confirm'` → `codeRef`;
never while `'submitting'` or `'confirming'`. T66's existing effect keys on `status === 'ready'` and is
extended rather than replaced.

Render:

- `confirmed` → the heading plus `<Text>{t('mfa.confirmSuccessMessage')}</Text>` and **nothing else** — no
  QR, no URI, no field (D4, AC15).
- `ready` or `confirming` or (`failure` with context `'confirm'`) → T66's QR/hint/label/URI, then the
  failure line if any, then `<Form onSubmit={confirm}>` with `<TotpCodeField>` and `<SubmitButton>`.
- `failure` with context `'begin'` → T66's existing behaviour, unchanged.

`aria-describedby` points the field at the failure line's `id` when one is rendered; `aria-invalid` is
`status === 'failure' && failureContext === 'confirm'`.

### `frontend/src/i18n/catalogue.ts`

Five keys in the `mfa` group (D9). Copy, with D5's constraint that the failure line must be **true of all
four statuses** — so it asserts nothing about the code and offers both routes:

| key | value |
|---|---|
| `totpCodeLabel` | `'Code from your authenticator app'` |
| `confirmAction` | `'Confirm'` |
| `confirming` | `'Checking your code…'` |
| `confirmFailureMessage` | `'We could not confirm your setup. Check the code in your authenticator app and try again, or start the setup again.'` |
| `confirmSuccessMessage` | `'Your authenticator app is set up.'` |

Each gets a comment. `confirmFailureMessage`'s records **why it does not say the code was wrong**: 404
(`MFA_NOT_ENROLLED`) and 409 (`MFA_ALREADY_ENROLLED`) are two of the four statuses it covers, and for both
the code was never the problem — so wording that blamed it would be false twice over, and the contract
declares no `type` to tell them apart with. `mfa.submitting` is **not** reused: it reads *"Preparing your
setup code…"*, which belongs to the begin step.

### `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`

§1's twelve sites.

## 5 · Public and private surfaces

| Surface | Signature |
|---|---|
| **public** | `TotpCodeField` — `forwardRef<HTMLInputElement, { label: ReactNode; value: string; onChange: (next: string) => void; 'aria-invalid'?: boolean; 'aria-describedby'?: string }>` |
| **public** | `AUTH_FINAL_401_OPERATIONS: ReadonlySet<string>` |
| **public (widened)** | `SessionBoundary.middleware(publicOperations, final401Operations?)` |
| **private** | `isFinal401(request, schemaPath, response): boolean` in `sessionBoundary.ts` |
| **private** | `confirm(): void` in `MfaEnrollmentScreen` |

**Entities / repositories / services used:** none — this is a browser SPA with no persistence layer. The
server-side entities the confirm call drives (`MfaEnrollment`, `RecoveryCode`) belong to auth-service and are
not touched. Listed explicitly because the phase prompt asks, and the honest answer is *not applicable*
rather than an invented mapping.

## 6 · Execution order

Front-loaded by dependency, and by which instrument fires when — the measured hazard §1 describes.

| Step | Work | Expected suite state |
|---|---|---|
| **1** | `sessionBoundary.ts` + `client.ts` (D1) | green. The parameter is optional, so nothing existing changes; the new branch is unreachable until a listed operation gets a 401, and nothing exercises that yet. |
| **2** | `TotpCodeField.tsx` + `index.ts` export | **RED** — the design-system suite fires on the un-declared primitive (sites 2, 3, 7) and `tsc` fires on `REQUIRED_UTILITIES` (site 8). Expected, not a surprise. |
| **3** | the design-system suite's primitive sites (1-11) | green again. The `it.each(PRIMITIVES)` row at `:706` and the `PRIMITIVE_FILES` loops each gain one row, so the **whole-suite total rises by a small, predictable amount before T67's own cases exist** — recorded at the time rather than reconciled later. |
| **4** | catalogue's five keys **+** the key-set pin's five entries (site 12) **+** the screen's confirm step, **as one unit** | green. Splitting this is what cost T45, T47, T48, T49 and T52 a red suite each; the plan does not repeat it. |
| **5** | the named suite, 21 cases | green, and the only step that can legitimately go red on its own merits. |
| **6** | `tsc --noEmit`, `oxlint src`, whole suite | all clean before Phase 6 writes its notes. |

**Commit the suite before Phase 7's harness runs.** The harness reverts with `git checkout` + `git clean -fq`
over `REVERT_PATHS` (`frontend/src` only); an uncommitted test edit is destroyed silently.

## 7 · Tests required

### New — `enrollmentConfirmRequiresLiveCode.test.tsx`, 21 cases

Exactly the freeze §7 table. Three deserve a note in this plan because their *construction* is where they
can go vacuous:

- **Case 11 (AC4)** is the only case that measures D1's second term. It must assert the **renewal was
  attempted** — not merely that the screen showed a failure, which a wrong implementation also does. The
  observable is the session-ended path running: `accessToken.current()` becomes null and the sign-in notice
  is set. If this case is weak, D1 and the mechanism the freeze rejected are indistinguishable and §1 of the
  frozen brief goes unmeasured.
- **Case 15 (AC7)** must prove **the screen** refused the second submit, not that the boundary coalesced it.
  Two different mechanisms, one symptom. The instrument is a transport that records calls and a submit fired
  twice before the first settles.
- **Case 20 (AC12)** pairs the negative with a positive in one render: ten distinctive, non-numeric,
  unmistakable codes absent from `container.textContent` **and** `confirmed` reached. A negative alone passes
  when nothing renders at all.

### Existing suites that must stay green, and why each is at risk

| Suite | Risk |
|---|---|
| `api/parallel401sTriggerExactlyOneRenewal.test.ts` | the `middleware` signature widened |
| `api/siblingTabsShareOneRenewal.test.ts` | same |
| `api/rateLimitedResponseShowsGenericCopyWithoutReplay.test.tsx` | constructs boundaries and asserts 401 handling; its `:516` comment already reasons about which 401s renew |
| `api/generatedClientCompiles.test.ts` | the new operation call must type-check against the generated client |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | twelve sites |
| `features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **T66's, and NOT to be modified.** It asserts T66's render; D4 unmounts the QR on `confirmed`, a state T66's suite never reaches, and D3 renames nothing T66 reads. If this suite goes red, the change was wider than the freeze allows and that is the signal to stop, not to edit it. |
| `auth/unauthenticatedRoutesRedirectToSignIn.test.tsx` | the MFA route's gating is unchanged, but asserted here |

## 8 · Open questions

**No blockers.** Two notes carried forward:

1. **Risk 1 of the freeze stands.** D1's premise is T31's measurement of 2026-10-31, not a fresh one; Docker
   is down this session, so the two 401 shapes cannot be re-measured against the live service. The suite can
   prove the *client* behaves correctly for each shape; it cannot prove the *server* still sends those
   shapes. One `curl` against a running stack would close it, and that is a named manual check.
2. **FU-T43-2 reaches its eighth copy** of the typed-transport helper with this suite. Still not this task's
   to fix, and still worth counting.

**Phase 5 complete.** No code written.
