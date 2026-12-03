<!-- MODEL: Claude Opus 5 — Phase 7 (Mutation Harness). -->

# frontend · T59 · Phase 7 — Mutation Harness

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Produces** | `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt`, this artifact |

```
baseline whole suite: 0 failed of 2334, exit 0
regressions:   18/18 killed
canaries:      ['TR-T59-13'] - none survived, kills 4 cases
survivors:     none
broken:        none
disagreements: none
```

**Coverage: 20 of 20 cases hold a targeted kill.** Nothing canary-only, nothing excused.

---

## 1 · The first pass scored 15/15 and left the task's central case unmeasured

Sixteen rows, every regression killed, no disagreements — and the audit said **17 of 20**. The three gaps
were AC6's control and, far more seriously, **AC1's leak check on both surfaces.**

That is the case closest to T58's AC9 and the reason this task exists: *"shows none of the server sentence it
was sent."* TR-T59-1 and -2 make the screens **branch** on the problem document, which kills the
equivalence. **Nothing made them render it.** So the two cases guarding against a T56-shaped regression sat
behind a perfect score proving nothing.

**TR-T59-17 and -18** fix that, and they kill exactly the right three cases each: the equivalence, the leak
check, and AC4's source scan.

## 2 · Writing them took a different shape, and the first attempt was BROKEN

The settle handler and the render site are a dozen lines apart, so a mutant that genuinely leaks must span
both — stash the `detail` at settle, interpolate it at render. My first version declared
`let leakedDetail = ''` **inside the settle callback**, a different scope from the render, so every case
threw and both rows scored `BROKEN`.

**The harness called that a disagreement rather than crediting it:**

> *expected own, got BROKEN — DISAGREES: nothing ran, so this criterion is UNMEASURED*

A row that breaks the file is not evidence about the suite, and refusing to score it as a kill is the whole
value of the `BROKEN` category. Rewritten to carry the value on `globalThis`, which needs no declaration, so
the mutant compiles and leaks for real.

## 3 · Two gaps were in my own plan, found while building

- **both contract rows were missing** — I dropped them when writing the table, which would have left AC3a
  and AC3b unmeasured, and **AC3a is the row T59's premise rests on** (`response.ok` is `verify-email`'s
  entire defence);
- **AC7 had a row for the verify citation and none for reset** — the mirror blind spot T58 taught, recurring
  in the very task that set out to avoid it.

## 4 · Every anchor was read from its target

The preflight asserts a single match for all 19 rows before the run, and it came back clean. T58's contract
row took four attempts — a 2-match anchor on byte-identical `responses:` blocks, a guessed indentation, a
quote-swap that corrupted the literal, and a folded block scalar — so none of that recurred here.

## 5 · Rows

All 19 `KILLED/own`. Worth naming:

| Row | Why it matters |
|---|---|
| **TR-T59-17 / -18** | the T56-shaped leak, on both surfaces — the rows the first pass lacked |
| **TR-T59-10** | flips `canReadError`, failing AC4's asymmetry claim. Phase 6 separated `trigger` from it precisely so this mutant fails the **claim** and not the driver |
| **TR-T59-9** | keys on `response.status === 204` instead of `response.ok`, killing AC4's **positive** assertion — the one that stops a deleted branch satisfying every forbidden-read check |
| **TR-T59-14** | gives `verify-email` a `400` with `ProblemDetail`, failing AC3a |
| **TR-T59-7 / -8** | AC5's two halves separately — sameness and non-emptiness |

## 6 · The canary kills 4, and that is the honest number

It answers every state with a `200`, so both AC1 equivalence cases and both AC6 clock cases fail. It does
**not** reach AC5 (styling is still non-empty) or the leak checks (a success body is not rendered either) —
both of which are covered by targeted rows instead. Reporting 4 rather than implying breadth is the point:
T58's canary killed 5 and looked sufficient while three AC1 equivalences were untouched.

## 7 · Production code

**Unchanged.** `REVERT_PATHS` covers `frontend/src` and `contracts/api/auth.yaml`; the tree is clean and
every mutant reverted.

**Phase 7 complete.**
