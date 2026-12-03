<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T66 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/06-implementation.md` |
| **Produces** | `artifacts/07-mutation-harness.{md,py}`, `artifacts/07-mutation-run.txt` |

| Measure | Result |
|---|---|
| Rows | **29** — 28 regressions and one canary |
| Regressions killed | **28 / 28** |
| Survivors | **none** |
| Broken | **none** |
| Disagreements | **none** |
| Canary | killed, reaching **5** behavioural cases |
| **Per-case targeted coverage** | **42 / 42** |
| Baseline | **0 failed of 2380**, 51 files |
| `tsc --noEmit` / `oxlint src` | **exit 0** / **exit 0** |

`REVERT_PATHS`: `frontend/src` only. Production code unchanged by this phase; the tree is clean.

---

## 1 · Two planned rows had nothing to kill, and the fix was to the suite

Written out before the run rather than discovered as survivors after it:

- **TR-T66-4** swaps the two pad codewords, and **no round trip can see it** — the reader stops after
  `length` bytes and never looks at a pad byte. AC3 gained a case that decodes the codewords of a one-byte
  payload and compares all sixteen to hand-derived values: `0x40 0x14 0x10` then thirteen pads alternating
  from `0xEC`. That one case pins the mode indicator, the character-count field, the terminator, the bit
  packing **and** the pad order.
- **TR-T66-19** makes the transport report a **constant** bearer. Asserting the header equals
  `Bearer <TOKEN>` is satisfied just as well by a recorder that invents the string, and the original case
  could not tell the difference. AC6 gained a control that retains a *different* token and requires the
  recorded value to follow it.

## 2 · The first run scored 19/19 with nine cases unmeasured

19/19 killed and 33 of 42 cases covered are not the same statement, and **the first number reads as the
second unless the per-case audit is actually run.** Nine cases held no targeted kill after the first pass:
the 152 landmark itself (TR-T66-2 moves version *3*), the URI length measurement, the over-range refusal,
the alignment table, the corruption and transpose guards, AC6's source case, AC8's redirect, and AC11's
negative scan.

Rows **22–30** were added for exactly those nine. Final coverage is **42/42**.

This is the gap T58 found twice behind a clean score, and it is why the audit excludes canary kills: a
canary that kills five cases can make five more look covered when nothing targeted them.

## 3 · TR-T66-30 was wrong twice, and both failures are worth recording

The row claims the new route was attached **outside** the session gate — the plausible mistake for this
task, and the one TR-T66-13 cannot see, because the screen stays reachable and renders correctly while no
longer needing a session to mint a TOTP secret.

**Version 1 killed, and measured nothing.** It added a top-level `account/mfa` route while *leaving* the
path in `AUTHENTICATED_ROUTE_PATHS`, so the gated route still matched first and the public one was
shadowed. The redirect case passed; six unrelated cases failed instead. The row was scored **KILLED/own**
by its own suite with the criterion it exists for **still unmeasured** — the misattribution a per-case
audit catches and a kill count cannot.

**Version 2 was BROKEN**, for the reason T57's TR118 recorded: *deleting* the entry removed two `it.each`
rows elsewhere, the total dropped from 2380 to 2378, and the guard reported BROKEN. Correctly — a row that
stops tests from existing measures nothing.

**Version 3 renames** the entry instead, so the authenticated list keeps its length and `account/mfa`
becomes public for real. It now kills exactly one case in T66's suite: *"redirects to sign-in when the tab
holds no token"*.

## 4 · What the rows are aimed at

This is the first harness in a while pointed at **arithmetic** rather than at copy. Most rows change a
number by one and leave a symbol that renders as a perfectly plausible QR:

| Row | Mutant | Kills |
|---|---|---|
| TR-T66-1 | capacity `>=` → `>` | the 152/153 boundary — moves the **default** deployment to version 9 |
| TR-T66-2 / 22 | version 3's, then version **8's**, error-correction count off by one | the derivation; the 152 landmark |
| TR-T66-3 | the Reed-Solomon generator uses the wrong root | the published worked-example vector |
| TR-T66-4 | pad codewords swapped | the hand-derived codeword case, and nothing else |
| TR-T66-5 | the finder-pattern penalty (N3) stops scoring | the 593 figure — invisible to every round trip |
| TR-T66-6 / 7 | the quiet zone is not drawn; the SVG draws the **transpose** | the quiet-zone case; the rendered decode |
| TR-T66-18 / 26 / 27 | the **oracle's** format reader reverts to positions 4–0; it stops refusing a bad mode; `transpose` stops transposing | the oracle's own three guards |
| TR-T66-20 | version 8 interleaved over 2 blocks instead of 4 | the oracle's independent de-interleaving |
| TR-T66-24 / 25 | an over-long payload clamps instead of throwing; alignment spacing off by one version | the refusal; the published centre table |
| TR-T66-8…14, 28, 29, 30 | the URI text, the accessible name, a `sessionStorage` cache, an off-origin `img`, the status number, the detached element, a literal, an assembled path, a recovery-codes holder, the ungated route | AC1, AC4–AC11 |
| TR-T66-16 / 17 | a cited T59 assertion renamed; a cited exclusion renamed | the two citation cases |
| **TR-T66-21** canary | the server answers a different URI | 5 behavioural cases |

**TR-T66-18 defends the oracle itself.** It reverts `readMask` to the bug it actually had. On a mask-0 grid
*both* the 14–10 and the 4–0 readings return 0, so the published-value case is non-vacuous only because of
its mask-5 half — and this row is what proves that half is load-bearing rather than decoration.

## 5 · The spec is not mutated

**TR-T66-17 renames the citing side, in this suite's own exclusion table, not `spec/frontend/tasks.md`.**
`REVERT_PATHS` covers `frontend/src` only, so a spec mutant would never be reverted at all — and *"never
modify the specification files"* exists for exactly the case where a harness dies mid-row. Renaming the
citing side proves the same link, which is the same shape as T59's TR-T59-5.

## 6 · TR-T66-15 is void

Phase 5 planned a row mutating a production import of `decodeQr.ts`. There is no such file: a test-only
module under `src/` appeared in the production-tree scan, so the oracle moved inside the suite. The row is
dropped rather than rewritten — a mutant that cannot exist is not a measurement.

## 7 · Honest reporting of breadth

The canary reaches **5** cases: the rendered decode, both AC1 cases, AC5's URI carrier and AC7's render
check. It does **not** reach AC3 at all — every encoder case is independent of what the server answers —
nor AC4, AC6, AC8, AC9, AC10 or AC11. Those are covered by the twenty-eight targeted rows, which is what
the per-case audit is for.

**Phase 7 complete.** No production code changed. **Next: Phase 8 — Kimi 2.7's independent review.**
