<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T53 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T53 — Reset success is same-device · verifies `passwordResetSuccessSaysSignInOnThisDeviceOnly` · cites **R15** |
| **Produces** | `artifacts/00-repository-understanding.md` |

> **Reset success is same-device.** The reset success message says sign in on this device only.

---

## 1 · Architecture, as it bears on this task

A React 19 SPA served under the `/app` basename, routed by react-router, calling the backend **only** through
the generated `openapi-fetch` client (`@themistra/api-client` and `src/api/client.ts`). Copy lives in one
flat i18n catalogue; every visible element comes from **13 design-system primitives** in `src/app/ui/`
(Tailwind 4, CSS-first). Tests are Vitest + jsdom, one **named suite per task**, with source scans standing in
wherever behaviour cannot see a rule.

There is **no persistence, no outbox and no resource-server security in this service** — the Phase 0 prompt's
JPA/Flyway/ArchUnit headings belong to the backend template. The frontend's equivalents are: **storage is a
rule, not a store** (L3 — access tokens never touch storage), and **the contract is the schema** (the client is
generated from `contracts/api/auth.yaml`).

## 2 · What this task touches

### Already exists

| | |
|---|---|
| **`'reset'` in `PUBLIC_ROUTE_PATHS`** | a **bare string literal** at `routes.tsx:94` — **no constant, no element**. This is *exactly* the state `'reset/request'` was in before T52, and T52's own comment says `'reset'` was left untouched because **this** task owns it |
| **`VerifyScreen.tsx`** | the only screen that reads a one-time token from the query (`useSearchParams`), with several guards its header documents as load-bearing (StrictMode double-invoke, the tokenless-arrival latch, focus not depending on whether a token was present) |
| **`PasswordResetRequestScreen.tsx`** | T52's screen — the form half of this task's shape, and the sibling whose uniform acknowledgement T52 just proved |
| **`PasswordField`** (T43), **`passwordLength.ts`** (T46) | `countCodePoints`, `ADVISORY_MINIMUM_CODE_POINTS = 12`, `ADVISORY_MAXIMUM_CODE_POINTS = 128` |
| **The instruments that will fire** | the design-system render-site/union pins (**in four files** — T52 measured this), T175's generated-client census, the timer scan, the credential scan, `publicRouteSetIsExactlyTheDeclaredSet`, `routesResolveUnderAppPrefixOnly` |

### New

`features/account/PasswordResetScreen.tsx` · a `passwordReset` catalogue section · the named suite
`passwordResetSuccessSaysSignInOnThisDeviceOnly` · a `PASSWORD_RESET_PATH` constant and its element.

### The structural novelty

**T53 is the first screen that is both halves at once:** it reads a one-time token from the query *and*
submits a form. Every screen so far has been one or the other. The two parents disagree about focus and about
what an empty query means, so their guards cannot simply be concatenated.

## 3 · The contract

```
POST /accounts/password-reset      security: []        (public — no bearer)
  body: PasswordResetConfirmRequest   required: [token, newPassword]   (both bare strings, no bounds)
  responses:  '204': Password reset           ← the ONLY declared response
```

Three consequences worth carrying forward:

1. **Success carries no body at all.** A `204` cannot have one.
2. **No failure response is declared**, which is why T54 (R15 + R4) exists and why its failure must be
   uniform — the client has nothing contractual to read.
3. **T175's lesson applies directly.** An edge or proxy can still answer `200` with HTML; `openapi-fetch`
   parses the body itself and **rejects** a non-JSON one, so the call will need `parseAs: 'stream'` and a row
   in the census — the same shape T52 shipped.

## 4 · R15's live caveat — **measured, not assumed**

R15 says the SPA must tell the user to sign in again **on this device**, and **SHALL NOT claim other devices
are signed out**, because backend R14 revokes refresh-token families only — and for a `checky-spa` login **no
family even exists**. The conservative wording stands *"until that work lands"* (Q15 → `auth-decisions.md`
**D-032**, decided 2026-10-10).

**It has not landed.** `services/auth/docs/architecture/auth-decisions.md:386` records D-032 as *"decided, not
yet built"*, selecting real Spring Session termination — and **Spring Session is not a dependency of that
service.**

> **A correction worth recording.** My first check for this grepped `auth-service/`, a directory that **does
> not exist** (the service is `services/auth/`). It returned empty and I nearly read that emptiness as
> evidence. The real search then hit `findByPrincipalName` — which *looks* like Spring Session's indexed-lookup
> idiom but is a method on `RefreshTokenFamilyRepository`, the very subsystem D-032 says is **not** the fix.
> **Two ways to get a false negative on the same question, in two commands.**

So: the screen says *this device*, and any cross-device claim is forbidden — **not as a style choice but as a
statement that is currently false.**

## 5 · Established patterns to follow

| | |
|---|---|
| **One named suite per task** | the file is named for the claim, and it is the only place this task's cases live |
| **`parseAs: 'stream'` + a census row** | for any call whose body is never read (T175) |
| **Catalogue-only copy, proven at both ends** | every key reached through `t()`, **and no English literal in the source** — T52 measured that end one alone lets a hardcoded fallback ship |
| **Controls, not just negative assertions** | a spy on `Storage.prototype`, not an instance; a control proving the column can move |
| **Scans read code, not prose** | `withoutComments`, or the header explaining a rule trips the scan enforcing it |
| **The number lives in more files than the list does** | T52: six predicted, ten actual. **Grep the number** |

## 6 · Known gaps and open unknowns

| | |
|---|---|
| **Does T53 own the failure state?** | T54 cites R15 **and R4** for uniform failure. The exact precedent is T48 (verify success) → T49 (verify failure), where **T48 built the screen**. I expect the same split, but the task text does not say so — **Phase 1/2**. |
| **Does the new password get the 12–128 guidance?** | **I do not know.** R1 is scoped by its own words to *"the registration form"*, and the contract gives `newPassword` **no bounds**. R17 says a server policy/breach rejection is shown **as returned**, with no client-side lookup. So reusing T43–T46's advisory here would be a **choice**, not a requirement. |
| **What does the success state offer?** | R15 says *tell the user to sign in again on this device*. Whether that is copy alone or a link to `/app/sign-in` is undecided — **Phase 3**. |
| **L14 vs §4c, again** | L14's prose lists *"password-reset request **and its acknowledgement**"*, but §4c's verbatim list has **nine** public paths and no reset-acknowledgement path. T52 settled this for the request (acknowledge **in place**); T53 inherits the same question for the reset itself. |
| **`/app/reset?token=<token>`** | fixed by `design.md:145-146`, the author's own note, identically to `/app/verify?token=<token>`. |
| **Carried** | OQ-T52-3 (**nothing links to T52's screen** — and T53 is the screen the *email* links to, so the two holes are not the same), FU-T52-1, FU-T43-2, OQ-T43-9. |

---

**Phase 0 complete. Next is Phase 1 — Specification Extraction.**
