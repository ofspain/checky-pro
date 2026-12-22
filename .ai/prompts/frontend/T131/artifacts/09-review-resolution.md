<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T131 · Phase 9 — Review Resolution

Kimi's Phase 8 review (ed9b05c1) recommends accepting.

| Kimi says | Checked | Verdict |
|---|---|---|
| 36/36; 4002/4002 over 113 files; `tsc` 0; `oxlint` 0; harness 15/15 and the canary | matches 07 | **right** |
| Rows 3, 6 and 14 only this suite kills | 07 §2 | **right** |
| AC1 has 19 cases, AC2 6 | AC2's six are AC1's receipt cases, counted twice: AC1 has 13 and AC2 6 (06) | **counted twice** |
| Each edge asserts `toBaseUnits(scaleBaseUnits(…))` | it asserts `toBaseUnits(shown)` of the written shown form, which comes to the same, and does not feed the scaler's output back | **close** |
| "All six states" in the list | the list's six rows differ in decimals, not state; states are T130's | **wrong** |
| "Rows 15 and 16 interact" | they do not. Both runs failed their baselines because the machine was loaded: they ran beside each other while two other test runs went on. Run alone, each was killed | **wrong** |
| Notes 1, 2 and 4 | as 07 §3 | **right** |
| Accept | — | **agreed** |

No change.
