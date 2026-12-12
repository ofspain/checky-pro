<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T75 · Phase 9 — Review Resolution

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |

## 1 · Kimi's observations, checked against source

| # | Kimi | Checked | Resolution |
|---|---|---|---|
| 4.1 | `keyElements` finds the key by `font-mono`, which couples the test to a class; select by text or add a data attribute | True that it couples, but **the coupling is the assertion**. AC1 says the key renders in the monospace element, and TR-T75-3 (the key moved into proportional `Text`) dies **because** the selector finds no `font-mono` element holding it. A text selector would pass that mutant. A `data-` attribute would add a test-only attribute to a primitive whose attributes are its contract (`index.ts` rule 2), and AC5 searches attributes for the key | **Rejected, no change** |
| 4.2 | AC5 does not search the text, on purpose | True; the count in AC1 is the text claim | Accepted, no change |
| 4.3 | The four EQUIV survivors are sound; TR-T75-33 is T76's | True; Phase 7 §3 | Accepted, no change |

Kimi's §1 harness run matches Phase 7 exactly (32/32, 4 EQUIV, 0 broken). **No defect found; no suite change.**
