<!-- MODEL: Claude Opus 5 — Phase 3 COMPANION (author's counter-challenge). -->
<!-- NOT the Phase 3 artifact. Kimi 2.7's Phase 3 is `03-design-challenge.md` and stands as the phase's
     output. This file was written independently, before Kimi's landed, and is kept because F1 contradicts
     Kimi's preferred mechanism on a point that would have shipped a worse bug than the one it fixes.
     Phase 4 adjudicates both. -->

# frontend · T67 · Phase 3 companion — Author's Counter-Challenge

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03b-author-counter-challenge.md` |

Findings only. The Phase 4 freeze folds in what it accepts.

---

## F1 — "Declare this operation's 401 final" is WRONG, and it would strand the user in a loop

· **Severity:** **Critical**

· **Evidence:** The TIB's *Constraints · module boundaries* proposes a declaration keyed on the
**operation** — the shape `AUTH_PUBLIC_OPERATIONS` uses — so that confirm's 401 never renews. But **two
different things produce a 401 on that exact request**:

| cause | status | body | `WWW-Authenticate` |
|---|---|---|---|
| wrong or stale TOTP code | 401 | `application/problem+json`, type `MFA_INVALID_CODE` (`MfaExceptionHandler:59-65`) | absent |
| the tab's access token has expired | 401 | **empty** — `SecurityChainsConfig:88` registers `oauth2ResourceServer` with **no custom `authenticationEntryPoint`**, so Spring Security's default `BearerTokenAuthenticationEntryPoint` answers with a bearer challenge and no body | `Bearer error="invalid_token"` |

`MfaControllerIntegrationTest`'s own comment on the no-bearer case corroborates the second row in the
repository's words: *"confirmed here, WWW-Authenticate: Bearer, no Location header"*.

So an operation-keyed rule says *"never renew on this path"*, and the moment the token genuinely expires
mid-enrollment the visitor is told **"that code was not accepted"**, types a fresh, perfectly live code,
and is told the same thing again — forever. The brief would have replaced a wrong sign-out with an
unescapable dead form, and the second failure is harder to diagnose than the first because the copy
actively misdirects.

· **Recommended brief amendment:** the discriminator must be **what the response carries**, not which
operation was called. The 401 is final when the body is a problem document; it still renews when the body is
empty and the challenge is `invalid_token`. Add to AC2/AC3 an enumerated case: *"401 with an empty body and
an `invalid_token` challenge → the boundary still renews, and the session-ended path still runs."* Without
that case the suite cannot tell the fix from the bug.

## F2 — Changing the boundary's 401 rule changes it for **every** operation, and reading the body there consumes it

· **Severity:** **High**

· **Evidence:** F1's discriminator lives in `sessionBoundary.ts`'s `onResponse`, which is shared by every
operation on every client (`client.ts:38`, `:79`). Two consequences the TIB does not acknowledge:

1. **Blast radius.** The rule stops being "T67's exception" and becomes "the boundary's semantics". Every
   other authenticated path inherits it. `/accounts/me/password` already answers 400 with a problem
   document, not 401, so nothing breaks *today* — but the TIB claims a change held to "the minimum" while
   proposing one that is global in effect.
2. **The body can only be read once.** `onResponse` receives the live `Response`, and the caller then reads
   it (`ChangePasswordScreen` lets the library parse `error`; T66's screen reads `data`). Reading it in the
   middleware without `response.clone()` would leave the caller with a consumed stream — a failure that
   would show up as an unrelated parse error in screens that have nothing to do with MFA.

· **Recommended brief amendment:** state the blast radius in *Constraints*, and require the mechanism to be
non-consuming (`clone()`, or a header-only discriminator — `WWW-Authenticate` is a header and needs no body
read at all, which is the cheaper and safer instrument). Add a test case asserting a screen that reads the
response body still can, after the boundary has inspected a 401.

## F3 — AC3's promise is false for two of the four statuses AC2 enumerates

· **Severity:** **High**

· **Evidence:** AC3 says a rejected code *"leaves the visitor signed in and on the form, able to retry"*.
Retrying works for 401 (wrong code) and 400 (blank). It can **never** work for the other two:

- **404 `MFA_NOT_ENROLLED`** — `MfaService.confirm:122-124` throws when no pending enrollment exists. No
  code the visitor types will ever be accepted; the form is dead and the only recovery is to begin
  enrollment again.
- **409 `MFA_ALREADY_ENROLLED`** — `:131-133`. The enrollment is **already confirmed**. The visitor is
  *done*, and "that code was not accepted" is simply false.

AC4's single generic line makes all four indistinguishable, so the brief as frozen would show a retry
affordance in two states where retrying is futile, and would tell an already-enrolled user they failed.

· **Recommended brief amendment:** either (a) accept the single line and say **explicitly in AC4** that the
copy must be true of all four — which rules out any wording asserting the *code* was the problem, something
like "we could not confirm your setup; try again or start over" — or (b) widen AC2 to require distinct
handling for 404/409, which needs the problem `type`, which needs the contract (OQ-T67-3) and makes that
question **load-bearing rather than optional**. The brief must pick one; it currently implies (a) while
writing copy requirements that read like (b).

## F4 — AC1 is untestable as written: the brief never says what success *shows*

· **Severity:** **High**

· **Evidence:** *Scope · In* asks for *"a success state that is observable without showing anything the
response's body carries"*, and AC11 forbids the only thing the response actually carries. Nothing in the
brief says what the visitor sees on success, so test case 1's *"success reached"* has no assertion target.
The likely outcome is the vacuity this project has already paid for twice: *"assert the render REACHED the
outcome, not that it is non-empty"* — a case that checks "no failure line is present" passes identically
before the feature exists.

· **Recommended brief amendment:** name the observable. The honest candidate is a confirmed state with its
own catalogue line and the code field unmounted, with the recovery codes **deliberately absent and T68
named in the copy's comment as their owner**. Then AC1 can assert a positive, and AC11 can assert the
negative over the same render.

## F5 — A new field primitive breaks a **sized** exception in the design-system suite, which the brief does not list

· **Severity:** **High**

· **Evidence:** `app/ui/index.ts`'s rule 2 permits a field to render two elements, and
`screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` carries that as a **hardcoded, sized** exception —
not a general rule. A new field must be added in at least six places in that one file:

| line | what |
|---|---|
| `:60` | the primitive import list |
| `:155-159` | the expected-primitive names |
| `:193-194` | `{'app/ui/EmailField.tsx': 2, 'app/ui/PasswordField.tsx': 2}` — the two-element excusal map |
| `:476` | `for (const field of ['app/ui/EmailField.tsx', 'app/ui/PasswordField.tsx'])` — a hardcoded loop |
| `:672-673` | `PRIMITIVE_CLASSES` |
| `:687` | `FOCUSABLE` |
| `:852-860`, `:892-894` | the render harness and the ref-forwarding map |

That file is in the TIB's *Files to modify*? **No — it appears only under Phase 1's "read/extend".** And
`:496` records that this exact trap has already been stepped in once: a comment there says the list was
*"hardcoded … while the comment claimed it stopped"* being so.

· **Recommended brief amendment:** add
`frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` to *Files to modify*, and note
that the excusal grows from two rows to three. Also note the T66 lesson that applies here: when the harness
later mutates one of these entries, a **rename** is required rather than a deletion, because the counts are
pinned and a deletion reports BROKEN.

## F6 — "still on the MFA route" is not a sufficient instrument for AC3

· **Severity:** **Medium**

· **Evidence:** `RequireSession` (`auth/RequireSession.tsx:40-47`) reads `accessToken.current()` **at
render** and has no subscription — its own header records this as OQ-T40-1: *"a token arriving with NO
navigation would leave an already-mounted blocked route blocked."* The inverse holds too: a token
**cleared** without a navigation leaves the route rendered. So "the visitor is still on `account/mfa`" can
be true while the token has been thrown away — the route stayed put for the wrong reason, and the next
navigation anywhere would redirect to sign-in.

· **Recommended brief amendment:** AC3's three assertions must be **independent and all required**: the
token is still held (`accessToken.current()` is unchanged), no sign-in notice was set, and the route did not
change. Test case 4 must check the token directly, not infer it from the route.

## F7 — The double-submit is unhandled, and the server's 409 exists precisely because of it

· **Severity:** **Medium**

· **Evidence:** The brief specifies no in-flight guard. `MfaService.confirm:131-133` uses
`confirmIfUnconfirmed`, an atomic conditional update, *because* (per its Javadoc) *"two concurrent calls
loading the same unconfirmed row would otherwise both pass verification and both generate/persist a full
set of recovery codes."* So the server has already paid for this race — and a client that lets the visitor
press submit twice with a valid code produces a 200 **and** a 409 for one action, with the recovery codes
arriving in the first response and an error state possibly overwriting it. That is a direct hazard to
T68's "exactly once".

· **Recommended brief amendment:** add an AC requiring the submit affordance to be unavailable while a
confirm is in flight, and a test case asserting two rapid submits produce exactly one request. `agents.md:65`
already forbids automatic replay of non-idempotent POSTs; this is the manual equivalent.

## F8 — A six-character cap on the field would contradict the contract the brief just quoted

· **Severity:** **Medium**

· **Evidence:** The brief correctly notes `TotpCodeRequest` is `code: string, maxLength: 20` with **no
`minLength` and no `pattern`**, and says *"the contract never says a TOTP code is six digits, so neither may
the client."* The obvious implementation of a code field nonetheless reaches for `maxLength={6}` and
`inputMode="numeric"`, which silently truncates anything longer and makes the contract's 20-character bound
unreachable from the UI.

· **Recommended brief amendment:** state the bound explicitly — the field may hint (`inputMode`,
`autoComplete="one-time-code"`) but must not cap below the contract's 20, and nothing client-side may
require six characters or digits-only. Add a test case submitting a 20-character non-numeric code and
asserting it **reaches the transport**, so the server stays the only authority.

## F9 — `problemDetail.ts` is on the do-not-modify list, yet F1's discriminator is problem-detail shaped

· **Severity:** **Medium**

· **Evidence:** *Files NOT to modify* excludes `api/problemDetail.ts` on the grounds that there is *"no type
to add while the contract declares none"*. True for the *type*. But F1 shows the needed discrimination is
"is this 401 a problem document at all" — which is exactly that module's subject, and which needs **no
contract change** because it reads a shape, not a value.

· **Recommended brief amendment:** move `api/problemDetail.ts` from *NOT to modify* to *may modify, shape
only*, or state which module owns the shape test. Leaving it forbidden pushes the logic into
`sessionBoundary.ts` where it is harder to test in isolation.

## F10 — `mfa.submitting` already exists and means something else

· **Severity:** **Low**

· **Evidence:** `i18n/catalogue.ts:287-300` declares `mfa.submitting` = *"Preparing your setup code…"* — the
**begin** step's in-flight line. The TIB asks for "the in-flight line" among its new keys without naming it,
and the cheapest implementation reuses `mfa.submitting`, which would show "Preparing your setup code" while
confirming one. AC9's set equality would still pass, because the key is both used and declared.

· **Recommended brief amendment:** require distinct keys for the confirm step and say so in AC9's wording:
set equality is necessary but does not catch a key whose copy is wrong for the state that renders it.

## F11 — Verified, not a defect: the whitespace guard matches the server exactly

· **Severity:** **Positive**

· **Evidence:** AC5 and test case 9 refuse a whitespace-only code locally. I checked whether that invents a
rule the server does not have: `TotpCodeRequest` is annotated **`@NotBlank`** (`dto/TotpCodeRequest.java:14`),
and `MfaControllerIntegrationTest.confirmRejectsBlankCodeWithValidationError` asserts the 400. So a local
guard on blank-after-trim mirrors the server's own bound rather than adding a client-side rule, and the
brief's justification ("spares the account an `mfa.failed` audit row") is also right: `@NotBlank` fails
before `MfaService` is reached, so no audit row is written server-side either way — the saving is the round
trip, not the audit. One word of the brief's reasoning is therefore slightly off while its conclusion stands.

· **Recommended brief amendment:** keep AC5; correct its parenthetical to say the round trip is what is
saved.

## F12 — Case 15's fixture must be unfakeable

· **Severity:** **Low**

· **Evidence:** Test case 15 asserts none of the ten recovery codes appears in the rendered output. If the
fixture codes look like anything the UI might legitimately render (short, digits, dictionary words), the
assertion is weak; and if the implementation never reads the body at all, the case passes trivially and
would keep passing if a later change rendered a *different* set of codes.

· **Recommended brief amendment:** require fixture codes that cannot occur by accident (long, distinctive,
non-numeric), and pair the negative with a positive: assert the same render **does** reach the confirmed
state named in F4, so the case cannot pass by rendering nothing at all.

---

## Summary

| # | Severity | One line |
|---|---|---|
| F1 | **Critical** | An operation-keyed "401 is final" strands the user when the token really expires; the discriminator must be the response. |
| F2 | High | That discriminator is global to every operation, and reading the body in middleware consumes it. |
| F3 | High | AC3's "able to retry" is false for 404 and 409; AC4's single line would tell an enrolled user they failed. |
| F4 | High | The brief never says what success shows, so AC1 has no assertion target. |
| F5 | High | A third field primitive breaks a hardcoded sized exception in six places in a file the brief does not list. |
| F6 | Medium | "Still on the route" can be true with the token already cleared; assert the token directly. |
| F7 | Medium | No in-flight guard, though the server's 409 exists for exactly that race. |
| F8 | Medium | A `maxLength={6}` field would contradict the contract the brief quotes. |
| F9 | Medium | `problemDetail.ts` is forbidden yet owns the shape test F1 needs. |
| F10 | Low | `mfa.submitting` already means the begin step; set equality would not catch the reuse. |
| F11 | **Positive** | The whitespace guard mirrors `@NotBlank`; one word of its justification is wrong, the rule is right. |
| F12 | Low | Case 15's fixture must be unfakeable and paired with a positive. |

**The brief is not ready to freeze on F1 alone.** Its central remedy, stated as the thing that decides the
task, would substitute a worse failure for the one it fixes. F3 and F4 are the next two, and both are
cheap to settle in Phase 4.

---

## Addendum, written after Kimi's Phase 3 landed

Kimi's `03-design-challenge.md` arrived while this was being written. The two overlap substantially and
Kimi's is better on several points — but they disagree on the one that matters.

**Kimi covers, and this file need not:** F4 (what success shows — Kimi's §3.4 and its
`confirmSuccessMessage` key), F6 (its §12 case 3 asserts the token, the notice *and* the route), F7 (its
§6.1 `confirming` guard), F8 (its §2.3 refuses `maxLength={6}` in the same words and for the same reason),
F10 (its §8 names a distinct `confirming` key), and F12 in part (its §7.2 asks for ten deterministic codes).

**Kimi misses, and these stand:**

- **F1 — and Kimi's preferred Option A is the mechanism F1 shows is defective.** Its §1.1 proposes
  `AUTH_FINAL_401_OPERATIONS`, keyed on `"<METHOD> <schemaPath>"` alone, and its §1.4 calls that *"the
  smallest change that satisfies AC3"*. It is smaller than the problem: the operation does not determine
  what the 401 *means*. Its §11 risk table even asks "does the boundary change affect other operations?"
  and answers that the set is opt-in — the right answer to the wrong question. The hazard is not other
  operations; it is **this** operation's two different 401s.
- **F3** — Kimi's §3.3 routes 401, 400, 404 *and* 409 to one `failure` state with `context='confirm'` and
  "stay on form", so a visitor whose enrollment is already confirmed is told to try again.
- **F5** — Kimi's §10 *Modify* table omits
  `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` entirely, so the sized
  two-element excusal would be discovered by a failing suite rather than planned for.
- **F2 / F9** matter only under F1's corrected mechanism, and F1's recommended discriminator
  (`WWW-Authenticate`, a header) makes both moot — no body is read, so nothing is consumed and
  `problemDetail.ts` need not change.

**One factual slip in Kimi's artifact.** §1.4 says to change *"the two callers in `client.ts` and
`oidc.ts`"*. **There is no `frontend/src/api/oidc.ts`** — `ls frontend/src/api/` lists eleven files and
none is `oidc.ts`; `createOidcApi` is at `client.ts:76`, beside `createAuthApi`. Both callers are in the
one file. The instruction is otherwise right.

**No code written.**
