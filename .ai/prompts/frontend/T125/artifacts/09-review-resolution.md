<!-- MODEL: Claude Opus 5.5 — Phase 9 (Review Resolution). -->

# frontend · T125 · Phase 9 — Review Resolution

Kimi's Phase 8 review (0aadae57) recommends accepting, with one suggestion. Checked against the source:

| Kimi says | Measured | Verdict |
|---|---|---|
| Named 18/18, T124 25/25, T123 35/35; whole 3882/3882; `tsc` 0; `oxlint` 0; harness 14/14 | the same at dbafcba1 | **right** |
| "all notification + invoice suites: 107 files, 3882" | that is the **whole suite**. The two folders are **605** (587 + 18) | **mislabelled**, the fourth task running |
| Manifest AC5 = **4** | **5**: three `it.each` rows (500, non-list, rejection), the recovery case and the failed-at-mount case. Kimi lists all five in its own cell. The manifest then sums to 17, not 18 | **wrong** |
| 5.8 / 6.1: the `current` guard "is already exercised by T124" | T124 never lands a **read** after leaving. Its leave cases cover the timer and the abort (rows 15, 25), not a state set | **wrong** |
| **6.1: add an AC6 case asserting `setItems`/`setRead` are not called** | React's state setters cannot be spied on from a test. **Measured instead:** with the guard **removed**, a probe navigated away during a held re-read, landed it, and advanced 5 s. The DOM was **unchanged**, with **no `console.error` and no `console.warn`**: the probe **passed**. A case for AC6 therefore cannot fail on the mutant it would exist to catch. The probe and the mutation were reverted, and the tree is clean | **declined**: unmeasurable, as 05 §2 said |
| Accept | — | **agreed** |

**No change.**
