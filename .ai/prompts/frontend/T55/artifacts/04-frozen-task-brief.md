<!-- MODEL: Human Approval — Phase 4 (Owner Gate / Frozen Task Brief). -->

# frontend · T55 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/03-design-challenge.md` |
| **Produces** | `artifacts/04-frozen-task-brief.md` |

**Kimi's Phase 3 is the strongest of this pipeline so far: ten findings, and the three it ranked highest were
all real.** Two of them corrected the brief and one corrected me. The owner decided all three.

---

## 1 · The owner's decisions

| | |
|---|---|
| **OQ-T55-1 / OQ-T55-2** | **T55 owns the wiring**, in a **new module holding a lazily-created singleton boundary**, with documented rationale as `accessToken.ts` has. Satisfies L18's one-per-tab, costs nothing on a public-only visit, and keeps session state out of every screen. **Partly closes OQ-T33-2** |
| **AC7 / the contract** | **AC7 is weakened.** Any non-`204` shows **one generic failure message**; specific mismatch copy defers to tasks 56/57. **The contract is not amended** |
| **OQ-T55-3** | **`ChangePasswordScreen.tsx`** — the form, not a hub. No outlet, no navigation chrome for tasks that do not exist |

## 2 · Kimi's findings 1 and 5 were right, and they change an AC I wrote

**Verified against the generated source, not taken on trust.** `libs/ts/api-client/.../auth.ts`:

```ts
changeOwnPassword: { …
  responses: { 204: { headers: {…}; content?: never } };   // ← and nothing else
};
```

**My AC7 was not implementable.** It is worse than Kimi said: **a 400 status alone cannot discriminate**,
because `PasswordPolicyViolationException` is *also* a 400. Telling a mismatch from a policy rejection needs
the problem document's `type`, which the generated client does not type — so AC7 required either a contract
change or hand-parsing a body.

**This is OQ-T53-5 arriving a third time, and now it blocks something rather than merely being noted.** The
pattern across three endpoints: `/accounts/password-reset`, `/accounts/me/password`, and whatever task 56
needs — **the server distinguishes its failures and the contract declares none of them.**

### The consequence for this screen, stated plainly

**R16 is still fully satisfied.** R16 requires the SPA to *require* the current password and a new one that
meets policy — it does **not** require reporting *why* the server said no. **What is lost is only the
specific copy**, and `tasks.md` gives that to 56/57.

## 3 · Kimi's finding 10 corrected me, and the measurement went the other way

Kimi said my Phase 2's *"not expected to change"* for `publicRouteSetIsExactlyTheDeclaredSet` was an
assertion where a measurement belonged. **It was right that I asserted it.** I then measured:

| | |
|---|---|
| `:38` | the suite **does** import `AUTHENTICATED_ROUTE_PATHS` — so the flag was well placed |
| `:290` | `.toBe(PUBLIC_ROUTE_PATHS.length + AUTHENTICATED_ROUTE_PATHS.length + 1)` — a **derived** count, not a literal |
| `routes.tsx:195-198` | **every** authenticated path already has a route object; only `HOME_PATH` has an `element` |
| grep for a pin on *which* paths carry elements | **none exists** |

**So the conclusion stands and the reason is now known:** `AUTHENTICATED_ROUTE_PATHS` does not change, the
derived count does not move, and T55 adds a second `element` branch beside `HOME_PATH`'s. **Measured, not
assumed** — which is the correction Kimi was actually asking for.

## 4 · The remaining findings

| | |
|---|---|
| **F3** boundary location conflicts with conventions | **ratified and decided** — §1. The new module must document *why* it holds module state, the way `accessToken.ts` does, or it is the second undocumented exception |
| **F6** the rate-limit notice is unwired | **accepted, and deliberately not fixed.** Its quote is accurate: *"Don't mount it in `AppShell` until the first screen adds that provider tree: T01's test asserts the shell renders no markup."* **All five existing production callers pass no notice**, so passing none is consistent with every caller in the bundle, not an oversight. **Recorded as OQ-T55-5**, and T49's 429 landmine still stands |
| **F7** renewal is unobservable | **accepted.** `AC11 is structural** — exactly one boundary is constructed per tab. It does **not** claim silent re-auth works; `renew()` rejects by construction |
| **F8** focus on success/failure is unspecified | **accepted and now specified** — §5 |
| **F9** the boundary module is required, not optional | **accepted** — §1 makes it required, so the file count is **ten modified + three created** |
| **F2** a gate cannot default | **accepted in principle, and it is why this gate was put to the owner rather than defaulted** |
| **F4** hub vs form | **decided** — §1 |

## 5 · Focus, specified (F8)

| | |
|---|---|
| **On arrival** | the heading holds focus, as every screen since T174 |
| **On success** | the form unmounts, so focus would fall to `<body>` — **it moves to the heading**, and the success copy is announced by the live region |
| **On failure** | the form **stays mounted** (the visitor must be able to retry), so **focus is not moved**, and the failure copy is announced by the live region |
| **While submitting** | **focus is not moved** — T53's D-T53-2, whose mutant TR57 killed exactly one case |

## 6 · Acceptance criteria — frozen

**AC1** `/app/account` resolves under `/app` only and is **gated** · **AC2** both password fields, both
`type="password"` · **AC3** `POST /accounts/me/password` with both fields through **`createAuthApi`** ·
**AC4** the request carries the **bearer** — the first production assertion of this · **AC5** an empty
current password **does not send** · **AC6** a `204` reports success from the catalogue · **AC7
(WEAKENED)** every non-`204` reports **one generic failure**, and **no case asserts a reason**, because the
client cannot see one · **AC8** neither password reaches storage, the URL, or the DOM as a value, each with
a **control** · **AC9** `parseAs: 'stream'` + census row · **AC10** one `<h1>`, focus per §5, live region,
primitives only · **AC11** **structurally** exactly one boundary per tab · **AC12** suite, lint, types
green, and every new case fails before the screen exists.

## 7 · Files — ten modified, three created

**Created:** `features/account/ChangePasswordScreen.tsx` · `auth/tabSession.ts` *(the boundary singleton)* ·
`features/account/changePasswordRequiresCurrentPassword.test.tsx`

**Modified:** `app/routes.tsx` (`ACCOUNT_PATH`, a second `element` branch) · `i18n/catalogue.ts` ·
`screensRenderThroughDesignSystemPrimitivesOnly` (**13 → 14**, **26 → 27**, key-set) · the three mirrors
(`unauthenticatedRoutes…:969-970` · `registrationAccepts…:615-616` · `homeRoute…:355`) ·
`routesResolveUnderAppPrefixOnly` (`SCREENS_ATTACHED_SO_FAR`) · T175's census · the credential scan
(**one** `<Form>` row) · **and `publicRouteSetIsExactlyTheDeclaredSet` is expected NOT to change, for the
measured reason in §3.**

## 8 · Open questions

| | |
|---|---|
| **OQ-T55-5** *(new)* | the rate-limit notice is unwired for the **first authenticated call**; a 429 shows nothing. Consistent with all five existing callers, deferred deliberately |
| **OQ-T55-4** | **CLOSED** by the AC7 decision — folded into OQ-T53-5 |
| **OQ-T53-5** | now seen on **three** endpoints: the server distinguishes its failures, the contract declares none. **Task 56 inherits a blocker, not a question** |
| **Carried** | FU-T52-1 · FU-T43-2 · OQ-T43-9 · FU-T49-1 · FU-T42-1 · **OQ-T33-2, partly closed here** |

---

**FROZEN. Phase 5 — Implementation Plan — may begin.**
