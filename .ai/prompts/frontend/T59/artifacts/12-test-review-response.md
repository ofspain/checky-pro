<!-- MODEL: Claude Opus 5 — Phase 12 (Test Review Response). -->

# frontend · T59 · Phase 12 — Test Review Response

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Result** | 21 / 21 · 2335 / 2335 · one review finding **corrected** · production unchanged |

---

## 1 · R1's assessment is wrong, and I measured it both ways

Kimi's R1 says:

> *"A screen posting to `/accounts/password-reset` instead of `/accounts/verify-email` would now fail AC1
> even though the transport answers identically."*

**It would not.** I swapped `VerifyScreen`'s POST path and ran it:

| Measurement | Result |
|---|---|
| T59's own suite with the path swapped | **21 / 21 passed** |
| Whole suite with the path swapped | **4 failed** — `verifyFailureShowsOneUniformMessage` (1), `verifyFromLinkShowsSuccessState` (3) |

Three token states posting to the same wrong path are still three **identical** outcomes, and a lower bound
on a non-empty list cannot tell which path it holds. AC1 compares `sent` *across states*; it never compares
it to a name.

## 2 · The conclusion survives, the rationale does not

Phase 9's decision — cite the existing assertions rather than re-drive both screens — is **confirmed** by
the same measurement: endpoint identity is genuinely guarded, 4 cases deep, in the two suites AC4 cites.
Kimi reached the right verdict on the wrong mechanism, crediting T59 with a guarantee it deliberately
delegates.

**This is the failure mode that matters in a review of a measurement task:** over-crediting is as misleading
as missing a gap, because the next person to touch those cited assertions will believe T59 self-guards and
delete them. What stops that is **TR-T59-20**, which fails the moment the cited assertion is renamed — not
anything in AC1.

## 3 · My own comment invited the error, and is fixed

The `Outcome.sent` doc comment narrated the missing link in the past tense — *"NOTHING tied that screen to
that endpoint … all twenty cases would still have passed"* — as motivation for adding the field, which reads
as though adding it closed the gap. It did not: 21 cases still pass.

Rewritten to state the division explicitly, with the measurement in it, and to name where identity is
actually owned. Kimi's R1 is cited in the comment as the error it prevents, because a reviewer making a
mistake *from the code as written* is evidence about the code, not only about the reviewer.

## 4 · R9 verified and accepted

`sent: [...sent]` at line 152 does copy rather than share, so the three outcomes cannot alias one mutable
array. Had they aliased, every comparison would have been trivially equal. Correct finding, and one I had
not called out myself.

## 5 · Findings ledger

| Finding | Disposition |
|---|---|
| R1 | **Assessment corrected** — measured; the conclusion stands on Phase 9's stated rationale, not Kimi's |
| R2–R8, R10 | Accepted; verified against source |
| R9 | Accepted, verified at line 152 |

## 6 · Net change

Comment only. **21 / 21** named, **2335 / 2335** whole, anchors re-preflighted after the edit (21/21 match
once), production unchanged.

**Phase 12 complete.**
