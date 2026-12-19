<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T104 · Phase 7 — Self-review and mutation

## 1 · Runs

The harness is `07-mutation-harness.py`. It is the 68th copy of the machinery, byte-identical to T103's from
`as_tuple` to its final return. Its baseline is 3585/3585, with zero baseline failures.

| Pass | Rows | Result |
|---|---|---|
| 1 (`07-harness-run-pass1.txt`) | 47 | canary row 1 killed (40 cases). **44/44 own killed.** Rows 20 and 24 survived, as recorded in advance. No disagreements |
| 2 (`07-harness-run-pass2.txt`) | +7 (48-54) | **all 7 killed**, no disagreements |
| row 53 re-measured alone | 1 | its first form crashed every POST; the replacement kills exactly 3 cases (see §3) |

**The two survivors are equivalent.**
- **Row 20** removes the `Object.hasOwn` check. An inherited name such as `toString` or `__proto__` then maps to a
  non-field value that `markedBy` and `refuse` never match, so nothing is marked and no focus moves. The guard is
  defence in depth.
- **Row 24** removes the form's own 401 return. The boundary has already replaced the screen by then
  ([[non-ok-bodies-and-401-absences]]), so the `notCreated` it would set never renders.

## 2 · Rows that are type errors but run

Row 7 (`tokenDecimals: decimalsText`) and row 53 (a cast) would fail `tsc`. vitest does not typecheck, so both ran
and were killed by behaviour: the body's `tokenDecimals` became `"6"`, and the bearer was missing.

## 3 · Per-case audit (canary excluded)

**Pass 1: 51/69.** The 18 unreached cases were:
- toBaseUnits shifts ×6 and refusals ×8;
- the source scan;
- the 401 case;
- the form present with an empty list, and with a loaded list.

Pass 2 aimed rows 48-54 at those cases:
- 48: an unanchored regex;
- 49: `padStart` for `padEnd`;
- 50: `>=` for `>`;
- 51: a float shift;
- 52: a stray `fetch`, also killed by T-wide `lintRejectsHandWrittenBackendFetch`;
- 53: no session boundary;
- 54: the form shown only when the list failed.

**Row 53 was a broken mutant at first** ([[broken-mutants-inflate-coverage]]). Passing a fake
`{ middleware: () => ({}) }` boundary crashed every POST and killed 26 cases, which would have credited it with
the whole of AC4. Its kill breadth gave it away. The replacement, `createPaymentsClient()` (the raw generated client
with no boundary), was re-measured alone with the T104 suite. It killed exactly 3: the bearer case, the scan, and the
401 hand-off. The harness file carries the replacement.

**Pass 2: 66/69.** The 3 cases no row reaches are named here, not hidden:
- **`"1"` at 18 decimals:** padding to 18 is the same code path as 6, which row 49 reaches. A mutant that
  special-cases 18 would be contrived.
- **`""` refused:** defended twice. The regex `\d+` refuses it, and if it got through, an empty `digits` is
  refused too. No single mutation can reach it.
- **`"٣"` refused:** a JS `\d` is ASCII-only, so no edit of this regex short of a new Unicode class lets it through.

Each of these three is a specification row, recorded as the behaviour D2 requires, not as a case a mutant
discriminates.

## 4 · Self-review

- One POST per submission is enforced by the `inFlight` ref (rows 2-4), not only by `aria-busy` (row 25).
- No server text is rendered: the not-created and refusal lines come only from the catalogue (rows 45-47, and the
  frozen-copy case).
- L7: `toBaseUnits` uses strings only. The float row (51) is killed by behaviour, and the module is scanned
  (`AMOUNT_MODULES`).
- `INVOICE_DETAIL_PATH` is read at render time (FU-T37-2).

The owner items are unchanged:
- OQ-T104-1 (the chain picker) is still open to your override;
- OQ-T104-2 (no `/app/invoices/new`, because L14 lists the route set verbatim) is new at Phase 5.
