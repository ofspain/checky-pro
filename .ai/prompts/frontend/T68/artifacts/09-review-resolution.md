<!-- MODEL: Claude Opus 5 — Phase 9 (Review Resolution). -->

# frontend · T68 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-resolution.md` |

---

## 1 · The citations check out, which has not happened before in this package

Kimi's Phase 8 raises **fifteen findings: fourteen positive, one observation, no required production
changes.** Before disposing of any of it I verified every line reference it makes, because several of its
artifacts in this pipeline have cited source that said something else — T68's own Phase 3 argued about an
instrument it had not read, and its Phase 11 for T67 contained three factual errors.

| Finding | Citation | Verified |
|---|---|---|
| I1 | `MfaEnrollmentScreen.tsx:189-192` — the stream + clone + catch | ✅ |
| I2 | suite `:384-413` remount, `:415-430` storage-seed | ✅ |
| I3 | suite `:476-488` the warning's content case | ✅ |
| I4 | suite `:84-98` the fixtures | ✅ |
| I5 | suite `:301-321` AC2 | ✅ |
| I6 | screen `:223`, suite `:497-519` | ✅ |
| I9 | suite `:801-817` the predecessor pin | ✅ |

**Seven for seven.** Worth recording as plainly as the errors have been.

## 2 · The one claim that is wrong, and what it was worth

### I14 credits an instrument that did not exist

> *"The source pin for `setRecoveryCodes(body?.recoveryCodes ?? [])` is the real protection."*

**There was no such pin.** Not in the named suite, not in any suite in the tree — `grep -rn
setRecoveryCodes frontend/src --include "*.test.*"` returned nothing. Phase 7 §2.4 had said plainly what
does hold the claim (`TR-T68-8`, the render guard) and that `TR-T68-7`'s only killer was
`loginChallenge`'s permitted-**hit-count** scans moving, because the mutated source spells `recoveryCodes`
a different number of times — a kill that measures nothing about behaviour.

Accepting I14 would have left the next reader believing the reset-on-failure behaviour was pinned when it
was not. **That is the most expensive kind of review error: a false reassurance about coverage, which is
indistinguishable from coverage until something breaks.**

### So the pin now exists

Rather than only correcting the record, I built what Kimi imagined — because it should have existed and
the finding is right about what the row needs:

```ts
it('resets the codes on every settled confirm, not only when the reply carried some', …)
```

It pins that the assignment is a **statement and not a guarded one**: `if (body?.recoveryCodes)` leaves the
previous array in place on a reply that carried none, which is the whole defect. No behavioural case can
replace it while **D7** unmounts the form the moment the status is `confirmed` — there is no second submit
to fail — so a source pin is the only honest instrument, the same conclusion the `codesMissing` derivation
pin reached for the same reason.

**Measured:** `TR-T68-7` moves from `KILLED/inherited` with a worthless kill to **`KILLED/own`**, verified
by re-running that row alone. Every row in the table now has a real witness.

## 3 · Disposition of all fifteen findings

| # | Kimi's finding | Disposition |
|---|---|---|
| I1 | the parse fix is correct; `reader`/`streams: true` satisfies the invariant | **Accepted.** It independently reached the argument Phase 6 made, including that the invariant constrains *non-readers* |
| I2 | the remount test is stronger than counting requests | **Accepted** — and it was Kimi's own Phase 3 §7.3 that proposed it. Credit where due |
| I3 | the warning is tested by content, with a positive | **Accepted** |
| I4 | the fixtures are shaped like real codes | **Accepted** |
| I5 | the client asserts no count | **Accepted** |
| I6 | `codesMissing` is derived, and the status term is redundant but worth keeping | **Accepted.** It restates Phase 7 §2.3 correctly, redundancy and all |
| I7 | `RecoveryCodeList` follows the layer's rules | **Accepted** |
| I8 | the console and storage scans have controls | **Accepted** |
| **I9** | the predecessor-remainder pin is a real coupling | **ACCEPTED AS A FINDING, NOT ACTED ON** — §4 |
| I10 | the fixture guard is unusual but justified | **Accepted** |
| I11 | focus and reading order are correct | **Accepted** |
| I12 | the committed-mutant episode is a process lesson | **Accepted**, and already written to project memory as a standing rule |
| I13 | `TR-T68-26`'s disagreement is the good direction | **Accepted** |
| **I14** | a source pin protects `TR-T68-7` | **FACTUALLY WRONG — AND NOW MADE TRUE** — §2 |
| I15 | clipboard correctly deferred | **Accepted.** Its reasoning is better than my own note: building it here would have forced T67's AC8 persistence scan to be narrowed |

**No finding required a production change, and none was made.** The only code change in this phase is the
test pin in §2.

## 4 · I9: the coupling is real, deliberate, and registered

AC14's last case asserts on **two predecessor suites' source text**. Kimi is right that a legitimate
refactor of those files breaks it, and right to call it an observation rather than a defect.

**It stays, because the alternative is measurably worse.** `TR-T68-27` survived until this case existed:
deleting `/regenerate/i` from T66's forbidden list went completely unnoticed. Three consecutive tasks have
now narrowed that one scan — T66 dropped two needles for T67, T67 dropped one for T68 — **each leaving a
comment rather than a check**. Without the pin a fourth task could empty it a needle at a time and no
instrument in the tree would notice.

Registered as **`FU-T68-2`**: *three MFA tasks share one scope-exclusion scan, and the pin that keeps it
honest couples three suites' source text. The right fix is to lift the exclusion list into one shared,
asserted table rather than to re-pin it per task — which is a refactor across T66/T67/T68 and belongs to
whichever task next has to narrow it (T69).*

This is the third instrument in this package to assert on another suite's source, so the pattern — not
this instance — is what the follow-up names.

## 5 · What Phase 8 did not look at

Recorded because an all-positive review is itself worth auditing:

1. **The four rows the per-case audit added in Phase 7** (`TR-T68-29` … `TR-T68-32`) are not mentioned
   anywhere. Kimi verified the harness result but did not examine which cases the table measures — which
   is the gap that made Phase 7's two `27/27` scores worthless.
2. **D8's needle list is a judgement I asked to be attacked** (Phase 7 §6.1) and it was not. Nine
   phrasings plus a positive; a tenth way of promising a second look passes. The question of whether the
   warning should be pinned verbatim instead is still open.
3. **T67's F6 stands unexamined**: `WWW-Authenticate` is not a CORS-safelisted response header, so T67's
   D1 degrades silently into the rejected operation-keyed rule on any future cross-origin surface. Carried
   from T67 and still nobody's.

## 6 · State after this phase

| | |
|---|---|
| **Named suite** | 48 / 48 |
| **Whole suite** | **2480 / 2480**, 53 files |
| `tsc` / `oxlint` | exit 0 / exit 0 |
| **Harness** | 32 rows; `TR-T68-7` re-verified `KILLED/own`; full table re-running for the record |
| **Production code changed by Phase 8** | **None** |

**Phase 9 complete.**
