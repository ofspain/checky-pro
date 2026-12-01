<!-- MODEL: Claude Opus 5 — Phase 13 (Closure). -->

# frontend · T57 · Phase 13 — Closure

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup (R17 clause 2) |
| **Verdict** | **CLOSED PASS** |

## Acceptance criteria

| | Criterion | Held by |
|---|---|---|
| AC1 | one hashing primitive, and it is PKCE's | both bounds; TR100 upper, TR101 lower |
| AC1b | the scan reaches **every root the SPA ships from** | TR116, exactly one case |
| AC2 | the one digest is SHA-256; no SHA-1 in any casing | TR102 + a control |
| AC3 | the primitive **refuses** anything that is not a code verifier | TR103, behavioural |
| AC4 | no breach host or range endpoint anywhere | TR104, TR105, TR115 + a control |
| AC5 | no transport the lint ban cannot cover | ten channels, held by a **chain**: TR104/TR105/TR110 (mechanism), TR118 (the list), TR119 (the patterns) |
| AC5b | `index.html` loads **exactly one** script | TR117, exactly one case |
| AC5c | the channel list itself is pinned | TR118, exactly one case |
| AC6 | every request goes to a path the generated client declares | TR108 lower bound + canary |
| AC7 | the password reaches no request URL, **decoded**, in all three flows | TR106, TR112, TR113 |
| AC8 | the fetch/XHR ban is **cited, not duplicated** | TR107 |

## What this task actually changed in production

**One file: `.oxlintrc.json`** — 4 banned globals (`fetch`, `XMLHttpRequest`, `EventSource`, `WebSocket`)
and 29 property pairs (7 window objects × 4 transports, plus `navigator.sendBeacon`). No screen, no
module, no route changed. R17 clause 2 was **already true**; T57 makes it measurable.

## The five things worth carrying forward

1. **A clean board is a property of the questions asked.** Phase 7 closed 12/13 with no disagreements;
   Phase 8 returned 16 Positives; the suite's central scan was reading one directory while calling itself
   tree-wide. Two green runs and an accurate review all missed it.
2. **A denominator taken from the kill list can only flatter the suite.** "16 of 17" was really 16 of
   **29**, with **12 cases killed by nothing** — and auditing those twelve found the unpinned channel list.
3. **A list feeding `it.each` must be pinned, not just iterated.** The control that proved the needles
   worked iterated the same list, so deleting an entry deleted its own control. Removing `WebSocket` left
   the suite **green at 28 passed**.
4. **A lower bound written before it is needed pays for itself.** The TR108 guard caught the path
   extraction returning **zero** paths on its first run — an empty allowlist makes every AC6 assertion pass.
5. **The guards fire in the right order and neither failure scored a kill.** TR118 went BROKEN (an
   `it.each` row vanished), then refused for an ambiguous anchor (AC5c's comment quotes what it pins), then
   killed exactly one case.

## Ledger

| | |
|---|---|
| **D-T57-1** | AC5's vocabulary is the union with T36's measured list — four channels the freeze had missed, `new Audio` among them |
| **OQ-T57-1** | **closed** — extend the oxlint ban: yes |
| **OQ-T57-2** | **closed** — derive the allowlist from the generated client |
| **OQ-T57-3** | **open** — the verifier guard tests shape, not provenance: a 43–128-char unreserved-set password passes it. Held by a case that records the limit |
| **OQ-T57-4** | **open** — `index.html`'s script channel is pinned by **count**, because the module entry is itself a script tag. *(Cited as `OQ-T57-6` in the suite before this phase; renumbered, since 4 and 5 were never defined.)* |

## Final measurement

```
named suite  : 30 / 30
whole suite  : 2268 / 2268   (47 files)
tsc --noEmit : exit 0
oxlint src   : exit 0
harness      : 16/17 regressions killed, 1 canary killed,
               1 declared survivor (TR109), 0 broken, 0 disagreements
```

**Coverage, against the denominator `vitest` reports — 30 cases, not the kill list's 17:**

| | |
|---|---|
| targeted kill | **17** |
| canary-only | **1** (the recorder control, whose instrument *is* the canary) |
| no mutant | **12** |

## The twelve, each accounted for rather than counted

This is the part Phase 10 got wrong by counting the wrong set, so it is spelled out.

- **3 controls and the `OQ-T57-3` limit recorder** assert over **literals**. No production mutant can
  reach them, by design — they are the instruments that prove the patterns, not claims about the code.
- **`reads CODE, not prose`** is held by **TR109's declared survival**. A survivor that was predicted
  measures the instrument's direction; that is why it is paired with TR110.
- **7 channel rows** share one `it.each` body and have no mutant of their own. They are held by a
  **chain**, and each link now has a row:

  | Link | Row | Kills |
  |---|---|---|
  | the scan mechanism fires | TR104, TR105, TR110 | their own channels |
  | the **list** cannot shrink | **TR118** | exactly one case (AC5c) |
  | the **patterns** cannot go blind | **TR119** | exactly one case (the control) |

  TR119 was the last open question of the task: AC5c pins labels and length but **not the regexes**, so a
  pattern could have been broken with the label and count intact. The control catches exactly that, and
  TR119 proves it — so the seven rows are held rather than vacuous.

## Verdict

**CLOSED PASS.** Six measured runs. One production file changed, and R17 clause 2 was already true before
it — the task's product is that it is now **measurable**, and the three times this task was wrong about
its own measurements are recorded above rather than smoothed over.

**NEXT IS TASK 56** (breach rejection shows server copy), which remains **parked at Phase 1** pending the
owner-approved `contracts/api/auth.yaml` error-response amendment. `D-T55-2` closes and `OQ-T55-6` folds
into that same contract edit.
