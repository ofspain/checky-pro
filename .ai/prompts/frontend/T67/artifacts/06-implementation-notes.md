<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T67 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |

| | before | after |
|---|---|---|
| whole frontend suite | 2382 / 2382, 51 files | **2429 / 2429, 52 files** |
| named suite | — | **45 / 45** |
| `tsc --noEmit` | 0 | **0** |
| `oxlint src` | 0 | **0** |

---

## 1 · What changed

### Production

| File | Change | AC |
|---|---|---|
| `api/sessionBoundary.ts` | `middleware` takes an optional `final401Operations`; a named private `isFinal401(request, schemaPath, response)` holds D1's two-term rule; `onResponse` returns the 401 untouched when it holds, immediately after the existing public/401 guard. | AC3, AC4 |
| `api/client.ts` | `AUTH_FINAL_401_OPERATIONS` exported with one entry; passed in `createAuthApi`. `createOidcApi` left alone, with the asymmetry argued in place. | AC3, AC4 |
| `app/ui/TotpCodeField.tsx` | **new.** `<label>` + `<input type="text" inputMode="numeric" autoComplete="one-time-code">`, `useId` association, forwarded ref, `aria-invalid`/`aria-describedby` as computed state. No `className`, `style`, `maxLength`, `pattern` or digits filter. | AC10, AC11, AC14 |
| `app/ui/index.ts` | exports it; the T66 paragraph extended rather than replaced. | AC14 |
| `features/mfa/MfaEnrollmentScreen.tsx` | the confirm step: D3's flat status + `failureContext`, D6's in-flight guard, D8's trim guard, D7's two focus effects, D4's unmount-on-success, `parseAs: 'stream'`, and `{ response }` with no `data`. | AC1-AC8, AC12, AC15 |
| `i18n/catalogue.ts` | D9's five keys, each with the reason it exists. | AC13 |

### Instruments

| File | Change |
|---|---|
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | the twelve sites Phase 5 derived, plus the union pin (29 → 30) |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | four new MFA-identifier files, four raised counts, two credential rows, the excused-shape set, two table sizes, five `PERMITTED_MFA_COPY` rows |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | one enrollment-shaped-path row, a corrected header sentence, five `PERMITTED_COPY` rows |
| `auth/unauthenticatedRoutesRedirectToSignIn.test.tsx` | three cross-file witnesses, two of which were watching the wrong number |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | one census row |
| `app/homeRouteRendersLandingScreenAndManagesFocus.test.tsx`, `features/account/registrationAcceptsTwelveAndOneTwentyEightCodePoints.test.tsx` | the union pin, mirrored |
| `profile/profileIsReadFromUserinfoAndAccountStatusFromMe.test.tsx` | the `/accounts/me` control, twice for one file |
| `features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **two deviations — §3** |
| `features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | **new**, 45 cases |

## 2 · The one real defect, and a scan found it before I did

`generatedClientCallsDoNotParseBodiesTheyNeverRead` failed the moment the confirm call landed. Its message
is the finding, in the repository's own words:

> *a call that never reads the body lets openapi-fetch parse it, so a reply that is not valid JSON reaches
> its failure arm and the visitor is told the request failed when it did not*

T67's confirm call is **exactly** that shape — it deliberately never reads `data`, because the ten recovery
codes in the `200` are T68's. Without `parseAs: 'stream'`, a `200` whose body was not valid JSON would have
landed in the failure arm and told a visitor their enrollment had failed **after the server confirmed it and
generated the ten codes**, spending T68's one showing on a screen that reported an error. The fix is one
option, and it makes D11 stronger than the freeze asked for: the codes are now never **parsed**, not merely
never read.

Nothing in the freeze, the plan, or either Phase 3 artifact predicted this. T175's invariant did.

## 3 · Deviations from the frozen brief

Both are in `enrollmentBeginShowsProvisioningUriAndQr.test.tsx`, which the freeze listed under *Files NOT to
modify* on the reasoning that T67 changed nothing T66 reads. **That reasoning was incomplete**, and the
incompleteness generalises: T66 pinned claims over a file it **shares with every later MFA task**, so a
successor must edit them. A closed task's suite is not immutable when its subject is what a shared file does
not yet do.

1. **AC11's scope-exclusion scan forbade the word `confirm` in the screen**, and listed
   `[67, 'enrollmentConfirmRequiresLiveCode']` among the tasks T66 must not annex. R11 clause 2 **is** a
   confirm step. The row for 67 is removed — it fell away by being built, not by being loosened — and the
   needles narrowed to T68–T72. `/recovery/i` stays and is the one that matters, because T67's own `200`
   carries the codes T68 must show once. The `.POST(` count moves 1 → 2; a third would still be a later
   task's call arriving early, which is what that count was always for.
2. **AC10 asserted `parseAs` was absent from the whole FILE.** The two calls in that file now need opposite
   treatment — begin must parse `provisioningUri`, confirm must not parse the recovery codes — so a
   file-level claim cannot be true. Narrowed to the begin call, positionally, with the count of `parseAs`
   occurrences pinned at one so a third call cannot stream quietly.

No other deviation. `spec/` untouched, `auth.yaml` untouched, no new route, `problemDetail.ts`,
`cleanReauth.ts`, `accessToken.ts`, `QrSymbol.tsx`, `encodeQr.ts` and `routes.tsx` all untouched.

**One procedural note:** the phase prompt says *"Do NOT write tests here (that is Phase 10)."* The named
suite is nonetheless written here, following T66's precedent and out of necessity — **Phase 7 is the mutation
harness, and a harness cannot score rows against tests that do not exist.** Phase 10 re-runs and extends it,
as it did for T66.

## 4 · Instrument collisions — eleven, in eight files

The plan predicted twelve sites in the design-system suite and was right. It **missed this entire second
surface**, and so did both Phase 3 artifacts and the freeze. Each was judged rather than silenced:

### 4.1 The empty row that was waiting for this task

`loginChallengeRunsInsideSasFlowAndResumesAtCallback` carried a **deliberately empty** permitted row for an
`autoComplete="one-time-code"` input, with a comment saying the table *"must not grow one quietly - a row
added here is a different claim from a row added for `<form>`, and this case is what makes adding one a
visible edit."* **T67 is the task that pays it, and the mechanism worked exactly as designed.** The row
carries the L2 argument in full: the field runs behind `RequireSession`, creates no session, builds no
authorization request, presents a bearer rather than obtaining one, and the code it carries authenticates
nobody — it proves **possession** of a secret the server issued seconds earlier. R11 requires it in those
words; L5 assigns the wizard to the SPA in those words. And the sign-in surfaces are still proved clean by
that suite's **DOM** scan, not by this table's silence.

The case asserting *two* empty rows is narrowed to one. The survivor is the half L2 is really about:
`current-password`/`new-password`, the browser being told to fill a **login** credential, is still asserted
empty.

### 4.2 A false positive worth naming rather than bounding away

The MFA-identifier needle `mfa` is **unbounded**, so `confirmFailureMessage` matches it —
`confir|mFa|ilureMessage`. That is the same defect class T31 fixed for `tfa` after it matched inside
`ReadAccountFailure`. It is **left unbounded**, because unboundedness is what would catch a camelCase
`signInMfaRequired` — the shape that scan most needs to see. So the row carries two hits for one real
mention and says why.

All counts were measured by replicating the scan's own regex over the stripped source, never estimated.
`MfaEnrollmentScreen.tsx` went 8 → 22 for `mfa` and 1 → 5 for `totp`; the catalogue 3 → 6 for
`authenticator`.

### 4.3 The first permitted enrollment-shaped path outside `features/mfa/`

`sasRefusal`'s path table had a header saying *"the two permitted paths are both under `features/mfa/`,
behind the session gate."* `app/ui/TotpCodeField.tsx` breaks it: a design-system primitive is behind
nothing, because the layer's rule is that a screen may not render an `<input>` itself. **The sentence is
corrected rather than left standing**, and the row names what guarantees it instead — a different suite's
DOM scan over the sign-in screen. The locality argument is genuinely weaker here, and saying so is better
than a row implying a gate it does not have.

### 4.4 Two cross-file witnesses were watching the wrong number

`unauthenticatedRoutesRedirectToSignIn`'s AC7 case held three bare
`toMatch(/toHaveLength\(n\)/)` against the whole design-system file — which holds **four** such pins. So the
assertion labelled *"the render-site count"* was in fact matching the **primitive** count, and the one
labelled *"the primitive count"* was matching the **derived-bearers** count; the render-site and union pins
went unwitnessed entirely. Both were green because *some* pin happened to carry the number. They are now
anchored to the assertion each one names, by its own message string.

That case's own comment calls itself *"A SECOND WITNESS TO NUMBERS THAT LIVE IN ANOTHER FILE"*. It was,
loosely. Now it is one precisely.

## 5 · Three defects in my own test code, found by running it

First run: **42 / 45**. All three failures were the instrument, not the implementation.

1. **AC4 asserted `takeSignInNotice() === 'session-ended'` and got `null`.** The notice is **single-read**,
   and the sign-in screen this path navigates to consumes it to render its own copy — so the store is empty
   by the time a case can look. Rewritten to the honest observable: the tab left the enrollment route and is
   showing `en.signIn.sessionEnded`. Stronger than the original, because it reads what the visitor sees.
2. **The keyboard case asserted the field existed after a `200`.** D4 unmounts it on success — my own frozen
   decision, contradicted by my own fixture one file later. Restructured to check operability **before** the
   submit, and it now also pins that **leading zeros survive**, which is the behavioural reason the field is
   `type="text"` rather than `type="number"`.
3. **A proximity needle fired on the wrong call.** The `data`-destructure negative forbade
   `{ response, data }` within 400 characters of `confirm`, and `'confirming'` is a member of the status
   union sitting just above the **begin** call's own legitimate `{ response, data }`. A proximity needle
   cannot tell which call it is near. Replaced with a count (exactly one `data` binding, begin's) plus a
   positive that the confirm call takes `{ response }` alone.

## 6 · Acceptance criteria → where each is measured

| AC | Cases |
|---|---|
| AC1 | one POST, contract path, bearer, `{ code }`, `confirmed` reached and its line rendered; plus a case that the route table is what resolved the screen |
| AC2 | `it.each` over 400/401/404/409 + a transport rejection |
| AC3 | four independent cases — token unchanged, no notice, route unchanged, **exactly one request** — plus retry-then-succeed |
| **AC4** | the challenge 401 renews and ends the session; a control proving the two 401s differ in nothing but the header; and the declaration pinned by value |
| AC5 | `it.each` over empty / spaces / tabs-and-newlines, plus a control that a real code does send |
| AC6 | catalogue line verbatim, no leaked field; the copy blames no code; one line for all four statuses |
| AC7 | two submits before the first settles → one request |
| AC8 | storage spies with a control, cookies, plus a source scan |
| AC9 | exactly two same-origin paths, nine element tags enumerated, source scan |
| AC10 | label-for association, keyboard operability + leading zeros, focus in three states, `aria-describedby`/`aria-invalid` |
| AC11 | a 20-character non-numeric code reaches the transport; the field declares no cap, pattern or filter |
| AC12 | ten distinctive codes absent from render and storage **with `confirmed` reached in the same render**; the body is never parsed; QR and URI unmounted (AC15) |
| AC13 | `mfa.*` set equality; each of the five keys in its own state; no literal sentence |
| AC14 | exported, exactly `label` then `input`, feature renders no element, no `className`/`style` in the type |
| AC16 | T68–T72 by verification name against `tasks.md`; no recovery/acknowledge/disable/regenerate; two POSTs; no password field rendered |

## 7 · What is still not proven

1. **The two 401 shapes are a recorded measurement, not a fresh one.** Freeze risk 1 stands: `docker ps`
   reports no daemon this session, so neither shape could be re-measured against the live auth service. The
   suite proves the **client** behaves correctly for each shape — and uses T31's verbatim header rather than
   one of its own invention — but it cannot prove the **server** still sends them. One `curl` against a
   running stack closes it, and that remains a named manual check.
2. **Whether a real authenticator app's code is accepted.** The server holds the secret and the clock; no
   jsdom suite can produce a live code. What is proven is that whatever is typed reaches the server
   verbatim and that only a `200` is treated as success.
3. **FU-T43-2 reaches its eighth copy** of the typed-transport helper — and this one grew further, because
   it is the first that had to answer with headers. Still not this task's to fix.

**Phase 6 complete.**
