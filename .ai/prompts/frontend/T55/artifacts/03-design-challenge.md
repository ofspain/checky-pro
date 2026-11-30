<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T55 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Spec section** | Phase 1 — Auth & account: registration and reset |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md`, task 55):**
> **Change password needs current.** Change-password requires the current password first. Verifies `changePasswordRequiresCurrentPassword`. Cites R16.

---

## Findings

### 1 · The contract does not declare the errors the brief wants to handle
· **Issue:** `POST /accounts/me/password` (`changeOwnPassword`) in `contracts/api/auth.yaml` lists **only** `204`. The generated client type therefore knows only `204` (`libs/ts/api-client/src/generated/auth.ts:782-790`).
· **Severity:** **High**
· **Evidence:**
  - `contracts/api/auth.yaml:114-127` declares `204` only.
  - `libs/ts/api-client/src/generated/auth.ts:770-790` reflects exactly that response set.
  - The brief's AC7 requires handling a `400 CURRENT_PASSWORD_MISMATCH` and OQ-T55-4 mentions a `VALIDATION_ERROR` type.
· **Why it matters:** `agents.md` API access rules require every backend call to go through the generated client and errors to be RFC 9457 `application/problem+json`. If the contract omits the error responses, the generated client gives no typed access to problem details. Implementing AC7 would require either (a) hand-parsing a raw/stream response inside the screen, violating the spirit of the generated-client rule, or (b) changing the contract, which is outside this task's scope and would need a backend/spec change.
· **Recommended brief amendment:** Add an explicit decision: either (1) the contract is updated first to declare `400` with problem-detail types, or (2) T55 handles only `204` vs. non-204 and shows generic failure copy, deferring specific mismatch copy to task 56/57 when the contract is fixed. AC7 should not claim a specific problem type the client cannot see.

### 2 · OQ-T55-1 remains a genuine gate, not a default
· **Issue:** The brief says *"Default: yes, the minimum the claim needs"* for whether T55 owns the authenticated wiring. A design challenge cannot let a gate default.
· **Severity:** **High**
· **Evidence:** `cleanReauth.ts:13-16` states: *"Nothing in production constructs the boundary today... Nor does any task build silent re-authentication itself"*. T55 is the first authenticated screen.
· **Why it matters:** If the owner (Phase 4) does not explicitly ratify that T55 owns production `SessionBoundary` construction, the task has no valid implementation path. The brief must either close this gate with a decision or mark T55 blocked pending a new wiring task.
· **Recommended brief amendment:** Change OQ-T55-1 from a default to a required decision. If the answer is yes, state the boundary construction location (OQ-T55-2) as a locked decision. If no, record T55 as blocked.

### 3 · Boundary construction location is unresolved and conflicts with bundle conventions
· **Issue:** OQ-T55-2 asks where the boundary is constructed. "One per tab" suggests a singleton, but the bundle avoids module-level mutable state except for `accessToken.ts` (which documents itself as the one exception).
· **Severity:** **Medium**
· **Evidence:**
  - `accessToken.ts:6-11` explains why module-level mutable state is allowed only there.
  - `sessionBoundary.ts:19-21` says *"Production wiring creates exactly one and passes it to every client"*.
  - `mountShell.tsx` currently creates no boundary; `AppShell` is stateless.
· **Why it matters:** Constructing a `SessionBoundary` inside `AccountScreen.tsx` would create one per screen mount, violating L18/R21. Constructing it as a module-level singleton outside `accessToken.ts` introduces a second module-level mutable state without the documented justification. Constructing it in `mountShell.tsx` means the boundary exists for every tab load, even public-only visits.
· **Recommended brief amendment:** Decide among:
  - `mountShell.tsx` constructs one boundary per tab load and passes it down (e.g., through a React context or prop drilling), accepting that public routes pay the cost;
  - a new lightweight module holds a lazily-created singleton with documented rationale;
  - or T55 is narrowed to only the screen, and a separate task owns the boundary wiring.

### 4 · `/app/account` scope is ambiguous: hub or form?
· **Issue:** OQ-T55-3 asks whether `/app/account` is a hub or only the change-password form. The brief does not decide, yet the proposed file is named `AccountScreen.tsx` and the route already lists `account/sessions` and `account/mfa` as siblings.
· **Severity:** **Medium**
· **Evidence:**
  - `design.md:140` lists `/app/account`, `/app/account/sessions`, `/app/account/mfa`.
  - `routes.tsx:112-114` mirrors that list.
  - The brief proposes `features/account/AccountScreen.tsx` as the screen for `/app/account`.
· **Why it matters:** If `/app/account` is a hub, T55 is building navigation and layout chrome for future tasks, which exceeds the one-line task text. If it is only the change-password form, naming it `AccountScreen` is misleading and future hub work will have to rename or replace it, breaking tests.
· **Recommended brief amendment:** Decide and lock: either `/app/account` is *only* the change-password form today (name it `ChangePasswordScreen.tsx`), or it is a hub with the change-password form as its only child today (name it `AccountScreen.tsx` and render an outlet).

### 5 · AC7 is untestable as written because the generated client hides the problem type
· **Issue:** AC7 says *"a 400 `CURRENT_PASSWORD_MISMATCH` reports that specific failure, not a uniform one"*. The generated client cannot distinguish a 400 problem type because it is not declared.
· **Severity:** **High**
· **Evidence:** Same as finding 1: `libs/ts/api-client/src/generated/auth.ts:782-790` has no `400` entry, so `client.POST('/accounts/me/password', ...)` returns a typed response with only `data` for 204 and `error` typed generically.
· **Why it matters:** A test can mock an HTTP 400, but the screen cannot read `CURRENT_PASSWORD_MISMATCH` from the generated client's typed result without casting or raw parsing. Either the contract must change, or AC7 must be weakened.
· **Recommended brief amendment:** Tie AC7 to a contract update. If the contract is not updated, replace AC7 with: "a non-204 response shows a generic failure message; specific error mapping is deferred to task 56/57."

### 6 · The rate-limit notice is not wired in production
· **Issue:** `createAuthApi(boundary, rateLimit?)` accepts a rate-limit notice, but `mountShell.tsx` does not create or mount `RateLimitNotice`. T55 would be the first production caller of `createAuthApi`.
· **Severity:** **Medium**
· **Evidence:**
  - `client.ts:33-39` defines `createAuthApi` with optional `rateLimit`.
  - `mountShell.tsx` has no `RateLimitNotice`.
  - `RateLimitNotice.tsx:11` says *"Don't mount it in `AppShell` until the first screen adds that provider tree."*
· **Why it matters:** If T55 constructs `createAuthApi` without a rate-limit notice, a 429 on the first authenticated call shows no copy (R23 violation). If it wires the notice, T55 owns production notice mounting, which is beyond the task text and affects the entire app.
· **Recommended brief amendment:** Add a decision: either T55 wires `RateLimitNotice` at the app root as part of authenticated wiring, or T55 passes no notice and accepts that 429 handling is deferred (with an explicit carried open question).

### 7 · `renew()` always rejects today, so the bearer test is the only real renewal behaviour observable
· **Issue:** `accessToken.ts` declares a `renew()` seam but `cleanReauth.ts:14-16` confirms no task builds silent re-authentication. Therefore a 401 on `POST /accounts/me/password` is final by construction.
· **Severity:** **Low**
· **Evidence:**
  - `cleanReauth.ts:13-16`: *"`accessToken.renew()` therefore always rejects"*.
  - `sessionBoundary.ts:11-14` defines the `renew()` contract.
· **Why it matters:** AC4 requires the bearer to reach the request, but AC11's "exactly one renewal boundary per tab" can only be tested structurally (one construction) or by mocking `renew()`. The brief should be clear that renewal behaviour itself is not verified end-to-end in T55.
· **Recommended brief amendment:** Clarify AC11: it is a structural/count assertion, not an assertion that silent re-authentication works.

### 8 · Focus behaviour on success vs. failure is unspecified
· **Issue:** The brief lists AC10 (managed focus, live region) but does not specify where focus moves after success or after a specific error.
· **Severity:** **Low**
· **Evidence:** AC10 says *"one `<h1>`, managed focus, live region, primitives only"*; no success/failure focus target is named.
· **Why it matters:** Past screens (T53) have explicit focus decisions documented because unmounting the submit button drops focus to `<body>`. The change-password form has the same risk on success.
· **Recommended brief amendment:** Add a focus decision: on success, focus moves to the heading or to the success text; on failure, focus moves to the error message. State which element receives it.

### 9 · The file list undercounts the boundary module
· **Issue:** The brief says *"Nine modified + two created = eleven, with a twelfth if the boundary gets its own module."* But if the boundary is constructed outside the screen, a new module is required, not optional.
· **Severity:** **Low**
· **Evidence:** OQ-T55-2 and finding 3 above show that constructing inside the screen violates "one per tab".
· **Why it matters:** Treating the boundary module as optional understates the file surface when the only valid locations are outside the screen.
· **Recommended brief amendment:** List the boundary module as required once OQ-T55-2 is decided.

### 10 · `publicRouteSetIsExactlyTheDeclaredSet.test.tsx` may still need a mirror
· **Issue:** The brief says `publicRouteSetIsExactlyTheDeclaredSet.test.tsx` is *not* expected to change because the public set is unchanged. However, that suite may have assertions about the authenticated route set or total route count.
· **Severity:** **Low**
· **Evidence:** Phase 1's file list explicitly flagged `publicRouteSetIsExactlyTheDeclaredSet` as *"an authenticated addition — the first since T42, so its shape is unverified for this case"*. Phase 2 later says it is unchanged.
· **Why it matters:** A count pin that checks the gated route list will need updating; the brief's confidence should be verified by re-reading the suite rather than assumed.
· **Recommended brief amendment:** Replace the "not expected" claim with a measurement instruction: grep `publicRouteSetIsExactlyTheDeclaredSet.test.tsx` for `AUTHENTICATED_ROUTE_PATHS` or route-count assertions before finalizing the file list.

---

## Summary

The brief correctly identifies T55 as the task that forces the first authenticated wiring decision, but it leaves three load-bearing questions open as if they had safe defaults:

1. **Contract errors (findings 1, 5):** `auth.yaml` declares only `204`; AC7 cannot be implemented against the generated client without a contract change. This is the highest-severity issue.
2. **Wiring ownership (findings 2, 3):** Who constructs the `SessionBoundary`, and where, is unresolved and conflicts with the bundle's state conventions.
3. **Route scope (finding 4):** Whether `/app/account` is a hub or the change-password form affects naming and future work.

Secondary issues are rate-limit notice wiring (6), renewal test scope (7), success/failure focus (8), the optional boundary module (9), and the unverified public-route mirror (10).

**Phase 3 complete.** No production or test code changed.
