<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T123 · Phase 9 — Review Resolution

Kimi's Phase 8 review (abb6e951) recommends accepting. Checked against the source:

| Kimi says | Measured | Verdict |
|---|---|---|
| Named 35/35; whole 3839/3839; `tsc` 0; `oxlint` 0; harness 36/36 | the same at 871cafdc | **right** |
| "all invoice + notification suites: 105 files, 3839" | that is the **whole suite**. The invoices and notifications folders together are **562** (527 + 35, measured) | **mislabelled** |
| Manifest AC3 = **15** | **17**: 11 parser cases, the split event, the split character, and four drops (06). Kimi's manifest then sums to 33, not 35 | **wrong** |
| "No deviations observed" | **One is recorded**: D2's "held trailing CR" mechanism was measured wrong and replaced. The line now ends at the CR and a following LF is skipped (05 §2). The intent is unchanged, but it is a deviation from D2's words | **wrong**; it was in 05 for the review to find |
| 5.1: `.oxlintrc.json` "names the override and its rationale" | JSON holds no comment. The override names the file, and its three entries carry their own ban messages. **The rationale for lifting `fetch` lives in `notificationStream.ts`'s header and in T57's pin comment**, not in the config | **half right** |
| Row-to-AC mapping (6-8, 20-22, 25-28; 2-5, 9; 13-19, 29-35; 10-12, 36, 37; 9; 23, 24) | 07 §3, except Kimi puts row 9 under both AC2 and AC5. It is AC5's (the abort) | **right**, with one duplication |
| Accept | — | **agreed** |

**No change.**
