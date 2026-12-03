<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T58 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T58 — Identical across account states |
| **Verifies** | `identityErrorsIndistinguishableAcrossAccountStates` |
| **Cites** | R30, L4 |

> **The headline finding: this task's named verification already exists, with 46 cases, and it was built by
> another task.** Everything below is shaped by that.

---

## 1 · The named test already exists

`frontend/src/auth/identityErrorsIndistinguishableAcrossAccountStates.test.tsx` — **2098 lines, 46 cases,
AC1–AC11**, added by `b0078d0c` *"frontend T29: phase 6"*.

**Two tasks name one verification**, and their statements differ:

| | |
|---|---|
| **T29** | *"**Uniform sign-in failure.** Every SAS failure shows one uniform message."* Cites **R10, R30** |
| **T58** | *"**Identical across account states.** Unknown, missing, locked, suspended, and deleted accounts render identical error copy and treatment."* Cites **R30, L4** |

T29 is **surface-scoped** (the sign-in failure); T58 is **state-scoped**, and cites **L4**, which T29 did not.
That difference is where T58's work has to live, and Phase 1 must establish it precisely rather than assume
the task is already done or already redundant. **I do not yet know** which it is.

## 2 · What T29's suite covers

Read case-by-case, not inferred from the name:

| AC | Claim | Reach |
|---|---|---|
| AC1 | every account state ends in the one discard closure | **callback only** |
| AC2 | five states → one identical struct (plus distinctness guards and three controls) | **callback only** |
| AC3 | the state, description and URI do not survive the discard | callback + swept surfaces |
| AC4 | no failure screen carries a class or an inline style | callback render |
| AC5 | the sentence renders **with the clock at zero** | callback render |
| AC6 | no production module holds an unexplained timer | **tree-wide** |
| AC7 | no production module names an account state (comment-stripped) | **tree-wide** |
| AC8 | no user-facing string names an account state | **catalogue-wide** |
| AC9 | nothing gates a failed sign-in on an account state or a role | **tree-wide** |
| AC10 | the `signIn` key set is exactly the seven that exist | catalogue |
| AC11 | every instrument has been shown to report dirty | the suite itself |

**The behavioural half is the OAuth callback arrival**; the scanning half (AC6–AC9) is already tree-wide.
The suite imports no screen module — it drives arrivals through a memory router and reads the tree from
disk.

The fixtures are the five OAuth error responses (`error`, `error_description`, `error_uri`), and **AC2's
first block exists to prove the five fixtures are genuinely five** — a documented answer to Kimi's F2
objection that one response cannot represent five states. That guard is the reason the equivalence claims
below it mean anything.

## 3 · The other identity surfaces, and what they assert today

Seven screens under `src/features/account/`, five with a uniformity suite of their own:

| Suite | mentions of `locked`/`suspended`/`deleted` |
|---|---|
| `registrationAcknowledgementIsIdenticalForExistingAndNewEmails` | 1 |
| `passwordResetRequestAcknowledgementIsUniform` | **0** |
| `resendVerificationAcknowledgementIsUniformAndNeedsNoSession` | 4 |
| `verifyFailureShowsOneUniformMessage` | 2 |
| `passwordResetFailureUsesSameUniformMessage` | 2 |

Counts this low are prose, not parametrised fixtures. **The five account states are not systematically
driven through any surface except the callback.** Whether that is a gap or correctly out of scope depends on
whether those endpoints can return a state-distinguishing answer at all — the server is uniform by design
(a `202` whether or not the address exists), so Phase 1 must decide whether T58's claim is *"the server
cannot tell you"* or *"the SPA would not leak it even if the server regressed."* These are different tasks
and only the second needs code.

## 4 · Established patterns this task must follow

- **Scans strip comments** before matching anything about what code does — T56 broke three cases on this and
  T29's AC7 has four controls devoted to it, including one proving a state word inside a URL *string*
  survives stripping.
- **A scan over an empty tree is refused, not reported clean** (T29's own guard, `AC7`/`AC8`) — the same
  class of error as T57's path extraction returning zero paths.
- **Controls are paired with every needle**: T29 carries 23 explicit `CONTROL:` cases out of 46, which is
  the local norm for a suite whose assertions are negative.
- **An allowlist is an upper *and* lower bound** (AC7's state-source row).
- Suites are driven through the **real route table** with `createMemoryRouter`, rendered through
  `I18nextProvider`, and copy is asserted from `en`, never from a literal in the test.

## 5 · Testing conventions

Vitest + jsdom, `pnpm`, `oxlint`, `tsc --noEmit`. Current baseline **2291 / 2291 across 48 files**. The
mutation harness (`.ai/prompts/frontend/T*/artifacts/07-mutation-harness.py`) reverts with `git checkout`
over `REVERT_PATHS`, so **tests must be committed before it runs**. Coverage is audited against the
denominator `vitest` reports, never against the kill list.

## 6 · Known gaps and unknowns

- **I do not know** whether T58 is already satisfied by T29's suite, or whether L4's *"every public or
  self-service surface"* leaves a real behavioural gap. That is Phase 1's first job.
- **R30 and L4 disagree about timing on their face.** R30: *"Server response timing is out of SPA scope."*
  L4: *"Copy, redirects, styling, **and timing** are identical."* L4 is `[ALL]` (platform-wide) and R30 is
  the SPA's slice, so they are probably consistent — but the reading must be made explicit, because T29's
  AC5/AC6 already assert the SPA-side part (clock at zero, no unexplained timer) and a second task should
  not re-own it.
- **L4 carries a carve-out T29 never had to consider**: the ADMIN-only status view (`adminGetAccount`, R27,
  D-033) is deliberately excluded. Whether the SPA has such a surface yet is unverified.
- T59 (`identityErrorsIdenticalAcrossTokenStates`, token states) is R30's other half and is the adjacent
  task; whichever lands first may own a shared instrument.

**Phase 0 complete.** No code read into the artifact, nothing designed, no files changed.
