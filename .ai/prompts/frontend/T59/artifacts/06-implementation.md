<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T59 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Result** | 20-case suite · **2334 / 2334** (50 files) · `tsc` 0 · `oxlint` 0 · **no production change** |

---

## 1 · It passed on the first run, which is a reason to look harder

Twenty cases green immediately. T58 and T56 both had failures that *taught* something — a crude AC6 scan
that revealed L4's carve-out is pre-declared rather than absent, three needles that matched their own
explanation — so a clean first run is not evidence of a good suite. Reading it again found one real flaw.

## 2 · The flaw: `canReadError` was doing two jobs

`arrive()` branched on `canReadError` to decide whether to type a password and click submit. The two
properties coincide today — verify POSTs on mount *and* its contract declares no problem schema; reset POSTs
on submit *and* its contract declares one — so everything passed.

**But TR-T59-12 flips `canReadError` to kill AC4's asymmetry claim.** Under the conflated version that
mutant would have changed how the driver *drives*, so it would have broken the instrument instead of failing
the claim it was aimed at — and the kill would have been attributed to the wrong thing.

Fixed by adding `trigger: 'mount' | 'submit'` as its own field, pinned separately so neither can be quietly
folded back into the other.

> The general shape: **a test fixture field that happens to correlate with another is a latent
> misattribution.** The harness is what would have exposed it, but only as a confusing result rather than a
> clear one.

## 3 · What the suite claims, and the three mechanisms it completes

Both surfaces settle on `response.ok` and nothing else, so three token states collapse into one boolean
before any rendering decision. AC4 pins that construction rather than trusting it — a positive assertion
that `response.ok` **is** read (deleting the branch would satisfy every forbidden-read assertion), plus an
enumerated forbidden list, comments stripped.

| mechanism | surfaces | uniformity holds because |
|---|---|---|
| never looks | `reset/request`, `resend-verification` | the settle handler takes no argument |
| reads and renders | `register` | **it does not** — T58's AC9 records the leak |
| reads one boolean | `verify`, `reset` | three states collapse before anything renders |

**T59 has no AC9 analogue**, stated in the header because a reader arriving from T58 will look for one.

## 4 · The asymmetry is asserted against the contract, not described

`canReadError` is checked against `auth.yaml` itself: each surface's own block must mention `ProblemDetail`
exactly when its flag says so. **Verify could not read a problem document even if it tried** — the contract
forecloses it; **reset could and chooses not to.** So reset is the surface to watch if the contract grows,
and a stale flag fails rather than misleading.

AC3a is the inverse of T58's AC3: the claim is an **absence**, scoped to verify-email's own block, because
`ProblemDetail` exists in the document and other endpoints reference it.

## 5 · Lessons applied without rediscovering them

| From | Applied |
|---|---|
| T58 (twice) | AC1 asserts identity **and** arrival in one case — the marker is `failureMessage`, never the heading, because neither catalogue group has a `failureHeading` and the heading is shared with idle |
| T58's Kimi finding 8 | AC5 asserts styling sameness **and non-emptiness** |
| T56 (three times) | every code scan strips comments |
| T57's TR108 | every text scan carries a lower bound |

## 6 · Files

**Created:** `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx` — the spec's
own name, which was free. **Modified: nothing.**

**Phase 6 complete.**
