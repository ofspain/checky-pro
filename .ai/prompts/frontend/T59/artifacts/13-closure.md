<!-- MODEL: Claude Opus 5 — Phase 13 (Closure). -->

# frontend · T59 · Phase 13 — Closure

| | |
|---|---|
| **Task** | **T59 — Identical across token states** (R30 clause 2, L4) |
| **Status** | **CLOSED — PASS** (2026-12-03) |
| **Suite** | `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx` |

---

## 1 · Final verification — independently re-derived, not taken from the review

| Gate | Result |
|---|---|
| Named suite | **21 / 21** |
| Whole suite | **2335 / 2335** (50 files) |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| Harness | **20 / 20 regressions killed**; canary killed; **0 survivors, 0 broken, 0 disagreements** |
| Coverage | **21 of 21 cases hold a targeted kill** — none canary-only, none excused |
| Canary reach | 4 cases |
| **Production code** | **unchanged** |

## 2 · What T59 establishes

Bad, expired and already-used tokens render **one outcome** on both token surfaces. Both settle on
`response.ok` and nothing else, so three states collapse into one boolean before anything renders — pinned
by an enumerated source scan with a positive `response.ok` assertion, comments stripped, rather than trusted.

This completes **R30** (T58 = account states, T59 = token states) and the package's third and strongest
uniformity mechanism:

| mechanism | surfaces | why uniform |
|---|---|---|
| never looks | `reset/request`, `resend-verification` | zero-argument settle handler |
| reads and renders | `register` | **not** uniform — T58's AC9 records the deliberate leak |
| reads one boolean | `verify`, `reset` | three states collapse before rendering |

The two surfaces earn it **differently**, and `canReadError` makes that a field rather than prose:
`verify-email` declares no failure response, so the contract forecloses the read; `password-reset` declares
a `400` with `ProblemDetail`, so the restraint is the screen's. Reset is the surface to watch if the contract
grows.

## 3 · Four things this task got wrong first

| Gap | Found by | Cost of missing it |
|---|---|---|
| `canReadError` doing double duty as the driver's trigger | **me**, re-reading a clean first run | TR-T59-10 would have broken the instrument, not failed the claim — a kill attributed to the wrong thing |
| **AC1's leak check unmeasured on both surfaces** | **the coverage audit**, behind a 15/15 score | the case closest to T58's AC9, and the reason the task exists, proving nothing |
| both contract rows missing; AC7 with no reset mirror | **me**, while building the harness | AC3a is the row verify's entire premise rests on |
| the endpoint link asserted nowhere *inside* the suite | **me**, after Kimi returned 16 positives | AC3a's contract claim and AC4's source claim joined by nothing |

**Kimi found none of these four.** Its two rounds were 26 findings, all Positive, one of them factually
wrong. The lesson is not that the review lacked value — R9's aliasing catch was real and mine missed it —
but that **a clean sheet is a reason to run your own adversarial pass, not to stop.**

## 4 · The two findings worth carrying out of T59

**A fixture field that merely correlates with another is a latent misattribution.** It happened twice here:
`canReadError`/`trigger` (Phase 6), then `endpoint`, which was read by the contract lookup, the test names
and the exclusion list, and by no assertion about what happened. The reflex: *what reads this field, and does
any assertion depend on what actually occurred?*

**"Nothing asserts this" and "nothing asserts this HERE" call for opposite fixes.** My first endpoint fix
re-drove both screens; four existing assertions already covered it, so it became a citation. One grep
separated a duplicate from a gap — and TR-T59-20 is what makes the citation worth more than the duplicate,
because it fails the moment the cited assertion is renamed.

A corollary arrived in Phase 12: **over-crediting is as misleading as missing a gap.** Kimi's R1 credited
AC1 with catching a wrong endpoint; measured, T59 passes 21/21 under that swap while two other suites fail 4
cases. Believing R1 would lead someone to delete the very assertions T59 depends on.

## 5 · Process notes

- **The preflight caught a row a later phase had silently broken** — `TR-T59-8` anchored on the exact line
  Phase 9 edited, matching 0 times. A 0-match prints `BROKEN`, not a survivor, so the run would have read
  `survivors: none` with the score overstated. The single-match check must re-run over **every** row after
  any change to a mutated file.
- **A `BROKEN` row was worth more than a clean one.** The first leak mutant declared its carrier in the
  settle callback's scope; the harness refused to credit it — *"nothing ran, so this criterion is
  UNMEASURED"* — which is the entire value of keeping `BROKEN` separate from `KILLED`.
- Every anchor was read from its target; no anchor was typed from memory.

## 6 · Carried forward

Unchanged by T59: `OQ-T57-3`, `OQ-T57-4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T43-2`, `FU-T42-1`, `FU-T56-1`, and
T58's two spec findings (`package.md` §8 maps one verification name to R30 for both T29 and T58; T29's AC4
`describe` title contradicts its body).

**No new open questions.** No spec file was edited; no production code changed.

**T59 CLOSED — PASS.**
