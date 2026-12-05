<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T71 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

## 1 · Disposition

| Finding | Severity | Resolution |
|---|---|---|
| I1–I10, I16 | Positive | Acknowledged; nothing to do. |
| **I11** — the L2 prose and the credential row are stale | **Concern** | **ACCEPTED AND FIXED**, and it was older than the review thought — see §2. |
| I12 | Observation | Acknowledged; the flat union is the file's own settled shape. §3. |
| I13 | Observation | Correct; `confirm` is T67's. Carried, recorded in the screen. |
| I14, I15 | Observation | Pre-existing; carried. |

**Every claim was checked against source before being accepted.** Kimi's numbers were right this time:
`loginChallengeRunsInsideSasFlow…`'s header really did carry the false sentence, the
`MfaEnrollmentScreen.tsx` credential row really did credit only task 67, the union really has eight
values, and `confirm` really still guards on `status`.

## 2 · I11, and the part the review missed

Kimi: the header says the SPA "collects a password exactly once, to create an account, and never to
authenticate one", which R12 falsifies.

**True — and it was already false at task 55.** R16's `ChangePasswordScreen` collects a current password,
and it collects it *precisely in order to re-authenticate*. T71 is the second such screen, not the first.

What makes that worth recording is **where the contradiction sat**: in a row of the very same table, two
screens below, whose own `why` reads *"It is permitted because R16 REQUIRES the current password"*. The
table knew. The paragraph explaining the table did not.

**The counts were right the whole time.** The sentence was wrong, and **nothing in that file could fail
because of it** — a reason has no behaviour. That is the shape this project has been bitten by before: a
record case exempted as unreachable, hiding a stale header for an entire task.

### Fixed

1. **The header now names three kinds of password collection** and says which is forbidden: interactive
   login (never — L2, SAS-hosted), account creation (R1/T43), and re-authentication of an action by an
   already-authenticated account (R16/T55 and R12/T71). It also records that the old sentence was false
   from T55 and why nothing caught it.
2. **The `MfaEnrollmentScreen.tsx` credential row** now reads *"TASKS 67 AND 71 — ONE FORM, TWO
   REQUIREMENTS"*, names R11 clause 2 *and* R12, and says why the count stays at one: T71 switched the
   form's `onSubmit` rather than adding a second, and two conditionally-rendered forms would still spell
   the primitive twice.
3. **It is pinned.** A new case in the named suite asserts the false sentence is gone, that the header
   names both R12 and R16, and that the row's `why` names both requirements. A future task adding a third
   re-authentication has to come and say so.

### And the pin's own first draft was wrong

It sliced the row by **file name alone**, which is ambiguous: that suite holds **two** tables and this
screen has a row in both — a credential-hit row and a copy-budget row. The slice landed in the copy table
and asserted the absence of `R12` in a row about the word *"mfa"*, failing for a reason unrelated to its
claim. It is now anchored on the `file` + `what` pair, with a guard that the slice really found the
credential row. Logged as the same hazard as `derive-harness-anchors-from-the-file`: **a name is not a
selector when the name appears twice.**

## 3 · I12 — the eight-value union

Acknowledged, and the design is deliberate rather than drift. Phase 3 proposed a separate `view` mode plus
a `disableStatus`; the frozen brief kept one flat union because the two flows are **not** orthogonal —
they are mutually exclusive views of one screen reached through one `begin` call, and two unions would
make four of the nine combinations unrepresentable but typable. The file's own header already said this
about `failureContext`, and `ChangePasswordScreen` settled the pattern first.

Kimi's "worth watching if the route gains more modes" is fair. Recorded as **`OQ-T71-4`**: if a third mode
lands on this route, the union is the thing to revisit, not `failureContext`.

## 4 · Gates after the fix

| | |
|---|---|
| Named suite | **53 / 53** |
| Whole suite | **2599 / 2599**, 56 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |

**Production code changed by this phase: none.** The change is one test file's prose and one row's reason,
plus the case that keeps both honest.
