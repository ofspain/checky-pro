<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T59 · Phase 2 — Task Implementation Brief

## Task

**T59 — Identical across token states.** Bad, expired and already-used tokens render identical error copy
and treatment. Verifies `identityErrorsIdenticalAcrossTokenStates` — **the name is free**. Cites **R30, L4**.

## Purpose

R30's second clause. T58 closed the account-state half on the public forms; this closes the token half on
the two token-bearing surfaces. Phase 1 measured that **neither screen can observe a token state** — both
read `response.ok` and nothing else — so the task's job is to make that **falsifiable rather than merely
true**, and to pin the contract so the one boolean stays the whole story.

## Scope

**In:** `verify` and `reset`. Three token states injected as hostile problem documents; identical outcome;
each arrival reaching its outcome; the `response.ok`-only source claim; the contract pins; styling sameness
**and non-emptiness**; clock-at-zero; citations of the two existing suites and of T58's boundary.

**Out:** account states (T58). Status-uniformity, tokenless links, empty tokens and dead transports — all
owned by `verifyFailureShowsOneUniformMessage` and `passwordResetFailureUsesSameUniformMessage`. Tree-wide
state-word, timer and gate scans (T29). Server timing (R30 excuses it). `register`, `reset/request`,
`resend-verification` (T56, T58). **Any production change.**

## Business Rules

- **R30** — identical copy, redirect target and visual treatment across bad, expired and already-used
  tokens; SPA-observable only.

## Locked Decisions

- **L4 `[ALL]`** — enumeration-safe UI across the three token states on every public surface, including the
  SPA's own timing. **No lockout timers.** The ADMIN carve-out is irrelevant to tokens.
- **R30/L4 timing reading** — frozen in T58: L4 platform-wide, R30 the SPA's slice, T29 owning the
  tree-wide timer scan.
- **L13** — no state library enters for this task.

## Dependencies

`createMemoryRouter` + `appRoutes` · `I18nextProvider` + `en` · `vi.stubGlobal('fetch', …)` with the
browser-`Request` shim · `contracts/api/auth.yaml` read as text · both existing suites and T58's suite, read
for citation.

## Inputs

Three fixtures — **bad, expired, used** — as hostile problem documents, each naming its own state and no
other's. **Out of contract on purpose**: `verify-email` declares no failure response at all, so any error
body is by definition what a misbehaving server or proxy would send. AC3 pins that separately; the two
claims are never conflated.

## Outputs

One test suite. No user-visible change.

## State Changes

None.

## Files to Create

- `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx`

## Files to Modify

**Expected: none.** Phase 1 §3 measured why. A production edit is a finding to report, not a step to take.

## Files NOT to Modify

`spec/**` · `contracts/api/auth.yaml` · `verifyFailureShowsOneUniformMessage.test.tsx` and
`passwordResetFailureUsesSameUniformMessage.test.tsx` — **cited, not edited** · T58's suite, likewise · T29's
suite (and note **T58's spec finding B**: its AC4 `describe` title contradicts its body since T173 landed —
do not inherit that staleness when citing).

## Acceptance Criteria

| AC | Claim |
|---|---|
| **AC1** | both surfaces produce an **identical outcome** — copy, redirect target, DOM shape, styling — for all three token states |
| **AC1b** | **each** arrival reached its surface's outcome marker, not merely rendered something |
| **AC2** | the three fixtures are **genuinely three**, each naming its own state and no other's |
| **AC3** | `verify-email` declares **exactly one response and no problem schema**; `password-reset` declares two codes and a two-value enum naming no token state |
| **AC4** | neither screen reads anything but `response.ok` — comments stripped, with a positive assertion that `response.ok` **is** read |
| **AC5** | styling identical across the three states **and non-empty** |
| **AC6** | each outcome reached **with the clock at zero**; no lockout timer; a control proving the assertion can fail |
| **AC7** | the two existing suites **cited by exact assertion** for status-uniformity, tokenless and empty-token arrivals |
| **AC8** | T58's boundary **cited by exact assertion** — account states are T58's, token states T59's |

## Required Tests

Convention, with T58's lessons applied from the start rather than discovered:

- the **fixture-distinctness gate first** — every equivalence below it is vacuous if three fixtures are
  secretly one;
- **AC1b from the outset.** T58 found the *same* vacuity twice (AC5, then AC1): a non-emptiness assertion
  passes on a form's own heading. **Assert the outcome marker, never merely non-trivial text.**
- lower bounds on every text scan; comment stripping on every code scan; a positive control per needle;
- a **canary** whose breadth is read, not merely whether it fired — T58's canary killed 5 cases and looked
  sufficient while three AC1 equivalences were untouched;
- harness rows **mirrored across both surfaces** — T58's first pass left one of two riding on the other's
  reputation, scoring 10/10 while covering 12 of 23 cases;
- every harness anchor **derived from the file**, with a single-match assertion before the run.

## Constraints

- **No production change expected**; the deliverable is a measurement.
- A coverage number counts whether each case *has* a killer, not whether it *claims* anything.
- A record case living in a **source file** is measurable and gets a row; only an **artifact** case is
  excusable.
- Commit tests before running the harness.

## Open Questions

| ID | Question |
|---|---|
| **OQ-T59-1** | AC4: enumerated forbidden list, or blanket "reads nothing else"? **Recommendation: enumerate plus a positive `response.ok` assertion** — T58's AC1b shape, which killed its target row. A blanket scan is stronger but fails on an unrelated legitimate read. |
| **OQ-T59-2** | Cite T58's boundary by exact assertion, or name it in prose? **Recommendation: cite** (T173), so a rename is visible here. |
| **OQ-T59-3** | `verify-email` declares no failure response, so **openapi-fetch's typed `error` is `never`** for it. Does AC4's scan need to account for a screen that *could not* read `error` even if it tried, versus `password-reset` where it could? **Recommendation: yes, state it** — the two surfaces have different *opportunity*, and a claim that reads identically for both would overstate verify's achievement. |

**Phase 2 complete.** Nothing designed, no code written.
