<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T73 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |
| **Produces** | `artifacts/05-implementation-plan.md` |

## 0 · One frozen decision is narrower than written: D3's authenticated-set pin is already someone else's

D3 said "`AUTHENTICATED_ROUTE_PATHS` equals the eleven §4c paths". Measured while planning:

- `design.md:140-141` (§4c) lists **nine** authenticated paths. The other two, `invoices/:id` and
  `receipts/:id`, are the email deep-link routes at `design.md:146-148`. So "§4c's eleven" was the wrong
  citation, although eleven is the right number.
- `app/routesResolveUnderAppPrefixOnly.test.tsx:271-272` **already pins all eleven, in order.**

Under `nothing-asserts-this-vs-here`, T73 **cites** that pin and does not repeat it. AC4 keeps what is L5's:
no route names a bootstrap, and `MFA_PATH` is the only MFA route, session-gated and not public. This
narrows D3 without changing what AC4 proves. Recorded here so Phase 12 does not read it as a dropped
assertion.

## 1 · Steps

1. **Fixtures (1 case).** URI copied from T68's suite (T66's measured shape), ten 43-character codes in
   T68's shape, opaque token with no `.`.
2. **Driver `walkThePath()`.** Arrive at `home` → assert the home heading and no request → `router.navigate`
   to `/${MFA_PATH}` → assert the wizard heading, the URI and the code field → type `123456` and submit →
   assert all ten codes and an unticked, ungated acknowledgement → tick → assert the account link appears.
   It records `visibleWords` (text plus `aria-label`, `title`, `placeholder`, `alt`) at each of the four
   reachable views. Begin runs on arrival, so "wizard offered" and "provisioning shown" are one view.
3. **AC1 (3 cases):** final location; exactly `POST …/totp` then `POST …/totp/confirm` with `{code}`;
   bearer equals `Bearer ${TOKEN}`, and no URL or body names a role or factor claim (with a non-empty probe).
4. **AC2 (4 cases):** graph probe (roots, `accessToken`, `routes`, `client`, size > 20); cut honesty (every
   name imported from the route table is all-caps, with a probe that the reader sees a component import);
   needle sentinels, each also proven blind to comments; the negative over the graph.
5. **AC3 (3 cases):** expression sentinels plus a neutral sentence; four rendered views; every `en.mfa`
   value (more than 40, all strings).
6. **AC4 (3 cases):** bootstrap-expression sentinels (and `admin` passes, because it is §4c's R27 route);
   no bootstrap route in either set; exactly one MFA route, authenticated and not public.
7. **AC5 (2 cases):** three MFA endpoints in the stripped screen; T70's sentence about T73 plus `tasks.md:139`.
8. **Gates**, then commit **before** the harness.

## 2 · Harness rows planned (Phase 7)

| Row | Mutant | Must kill |
|---|---|---|
| canary | begin answers non-201 (screen's begin call removed) | AC1 driver, so every AC3 view case |
| role read | `RequireSession` reads `accessToken()` and checks `.roles` | AC2 negative |
| decode on path | `accessToken.ts` gains `atob(token.split('.')[1])` | AC2 negative |
| cut broken | wizard imports a non-constant from `routes` | AC2 cut |
| hint, rendered | `mfa.manualEntryHint` gains "required for merchants" | AC3 views + catalogue |
| hint, catalogue only | an unrendered `mfa.*` key says "must" | AC3 catalogue |
| hint, home | `home.explanation` says enrollment is required | AC3 views (home) |
| bootstrap route | `AUTHENTICATED_ROUTE_PATHS` gains `account/bootstrap` | AC4 |
| second MFA route | public set gains `mfa/setup` | AC4 |
| wizard made public | `MFA_PATH` moved to the public set | AC4 |
| fourth endpoint | screen names `/accounts/me/mfa/bootstrap` | AC5 |
| role in request | confirm body gains `role: 'MERCHANT'` | AC1 request case |
| gate skipped | the account link renders before the acknowledgement | AC1 driver |
