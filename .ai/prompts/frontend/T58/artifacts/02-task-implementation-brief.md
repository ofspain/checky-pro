<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T58 · Phase 2 — Task Implementation Brief

## Task

**T58 — Identical across account states.** Unknown, missing, locked, suspended and deleted accounts render
identical error copy and treatment. Cites **R30, L4**. Spec verification name:
`identityErrorsIndistinguishableAcrossAccountStates` — **already held by T29** (see Open Questions).

## Purpose

T29 proved the five account states are indistinguishable **at the OAuth callback**. L4 — which T29 does not
cite — extends that duty to *"every public or self-service surface, without carve-out there."* T58 closes
the behavioural gap on the three surfaces where an account state could reach the SPA, and cites T29 for
everything it already proves tree-wide.

## Scope

**In:** `register`, `reset/request`, `resend-verification` — the three public surfaces whose error cause is
an account state. A behavioural claim (identical outcome across five injected states), a contract claim (no
state-distinguishing response is declared), a styling claim, a clock-at-zero claim, and the pin that L4's
ADMIN carve-out still has no SPA surface.

**Out:** the callback (T29). `verify` and `reset` — **token** states, T59. `account`/change-password:
authenticated, and L4 governs *"unauthenticated or low-trust"* callers. Re-proving AC6–AC9 of T29's suite,
which are already tree-wide. Server timing (R30 excuses it explicitly). Any production change.

## Business Rules

- **R30** — copy, redirect target and visual treatment identical across the five account states; covers
  SPA-observable copy, redirects and styling only, server timing excluded.
- **R10** — T29's citation, not T58's; named here only to mark the boundary.

## Locked Decisions

- **L4 `[ALL]`** — enumeration-safe UI on every public or self-service surface, no carve-out there,
  including the SPA's own timing. **No lockout timers.**
- **L4 / D-033 (Q14)** — the ADMIN-only `adminGetAccount` view is excluded. **No SPA surface exists**, so
  the carve-out is inert here and T58 pins that rather than relying on it.
- **L13** — TanStack Query and Zustand remain uninstalled; no state library enters for this task.

## Dependencies

`@themistra/api-client` (generated paths, `ProblemDetail` type enum) · `createMemoryRouter` + `appRoutes` ·
`I18nextProvider` + `en` from `i18n/catalogue` · `vi.stubGlobal('fetch', …)` with the browser-`Request`
shim T29 and T56 both use · `contracts/api/auth.yaml` read as text for the contract claim.

## Inputs

Five account-state fixtures, injected as the response each surface receives. The states are fixed by the
task statement: **unknown, missing, locked, suspended, deleted** — the same five, in the same order, as
T29's `ACCOUNT_STATES`.

## Outputs

One test suite. **No user-visible output changes.**

## State Changes

None. No catalogue key, no route, no storage key, no contract amendment.

## Files to Create

- `frontend/src/features/account/<name>.test.tsx` — name to be settled by **OQ-T58-1**.

## Files to Modify

**Expected: none.** If the three surfaces are already uniform — which §4 of Phase 1 argues follows from the
contract — the task is a measurement, not a change. Any production edit is a **finding** to report, not a
step to take.

Possible test-instrument touches, each a claim if made: the three existing uniformity suites, if T58's
suite would otherwise duplicate or contradict them.

## Files NOT to Modify

`spec/**` (never) · `contracts/api/auth.yaml` (T56 amended it under explicit owner approval; T58 has no
such approval and needs none) · `src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` —
T29's suite is **cited, not edited**; a change there would move T29's goalposts from inside T58.

## Acceptance Criteria

| AC | Claim | Source |
|---|---|---|
| **AC1** | each of the three surfaces produces an **identical** outcome for all five states — rendered copy, redirect target, and DOM shape | R30, L4 |
| **AC2** | the five fixtures are **genuinely five**, asserted before any equivalence claim | T29's AC2 precedent |
| **AC3** | `auth.yaml` declares **no state-distinguishing response** on these endpoints, and the `ProblemDetail.type` enum admits exactly two non-state values | L4 |
| **AC4** | no class attribute and no inline style varies with the response | R30 |
| **AC5** | the outcome is reached **with the clock at zero**; no surface defers anything behind a timer | L4 |
| **AC6** | the SPA has **no ADMIN account-status surface**, pinned so the carve-out cannot quietly become live | L4 / D-033 |
| **AC7** | T29's suite is **cited by exact assertion** for the callback and for its tree-wide scans | T173 pattern |
| **AC8** | T58's suite states the T59 boundary, so token states are not silently claimed here | R30 |

## Required Tests

The named verification is taken, so T58's suite is new and must carry, by local convention:

- a **positive control per needle** — AC2's distinctness guard is the dominant vacuity defence, exactly as
  T29 recorded against Kimi's F2 objection;
- an **empty-input refusal** on every scan (a scan that reads nothing is refused, not reported clean);
- **comment stripping** on every scan asserting what code does — T56 lost three cases to needles that
  matched their own explanation, and only the harness caught the third;
- a **canary** that makes every behavioural case fail, since the suite's core assertions are equivalences
  and an equivalence over two identical nothings is vacuous;
- harness rows including the one that matters: **a surface that branches on a state** must kill AC1.

## Constraints

- **No production change is expected**; the deliverable is a measurement.
- An equivalence suite's dominant failure mode is **passing because nothing happened**. Every equivalence
  needs a fixture-distinctness guard above it and a canary below it.
- Scans strip comments; allowlists are upper **and** lower bounds.
- Commit tests before running the mutation harness — it reverts with `git checkout` over `REVERT_PATHS`.
- Coverage is audited against the denominator `vitest` reports, never the kill list. A case asserting on a
  **source comment** is measurable and gets a row; only a case asserting on an **artifact** may be excused.

## Open Questions

| ID | Question |
|---|---|
| **OQ-T58-1** | **The spec's verification name for T58 is already T29's file.** T58's suite needs a distinct name, and `package.md` §8 maps that one name to R30 twice. Options: (a) name T58's suite for its own claim and record the §8 ambiguity as a spec finding for the owner; (b) ask the owner to add a second §8 mapping. **Recommendation: (a)** — `spec/` is never edited here, and a spec finding is the standing way to raise it. |
| **OQ-T58-2** | Ratify Phase 1 §2's R30/L4 timing reading — L4 platform-wide, R30 the SPA's slice, T29 owning the SPA half via AC5/AC6 — so T58 cites rather than re-owns. |
| **OQ-T58-3** | Do T58 and T59 share one instrument, or own one each? T59 is the adjacent task on the same requirement. |
| **OQ-T58-4** | Is injecting a response the contract forbids a legitimate fixture? **Recommendation: yes** — L4 says *without carve-out*, AC3 pins the contract separately, and defence in depth is the point. Needs ratification because it decides whether AC1 is a real claim or a hypothetical. |

**Phase 2 complete.** Nothing designed, no code written, no files changed.
