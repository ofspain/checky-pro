<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T124 · Phase 9 — Review Resolution

Kimi's Phase 8 review (7d733318) recommends accepting. Checked against the source:

| Kimi says | Measured | Verdict |
|---|---|---|
| Named suites 25/25 and 35/35; whole 3864/3864; `tsc` 0; `oxlint` 0; harness 24/24 | the same at 99317595 | **right** |
| "all notification + invoice suites: 106 files, 3864" | that is the **whole suite**. The two folders are **587** (measured) | **mislabelled**, as at T122 and T123 |
| Manifest AC1 = **7** | **10**: the drop after an event, a clean end, four `it.each` rows (502, 503, a body-less 200, a rejected fetch), a 401, two aborts, and the schedule table (06). Kimi's manifest then sums to 22, not 25 | **wrong** |
| 5.10: "strengthened 401/503 body cases" | that was **T123's** Phase 7. T124's own fixes were the empty-queue fallback and rows 24-25 (07 §2) | **misattributed** |
| 6.1: clearing on `onOpen` departs from Phase 3's suggestion | it does, **by the Phase 4 freeze** (04 §1, 2.2 amended), so it is not a deviation from the frozen brief. "None observed" is right this time | **right** |
| Accept | — | **agreed** |

**No change.**
