<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T96 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| The order cases pass because the input arrives ordered | templates `b, USER, a, B, ADMIN` and roles `t, USER, T, ADMIN`, both unsorted and mixed case; rows 3-6 each killed |
| "`[]` roles accepted" passes because the read failed elsewhere | it asserts the ENTRY (`T`, `d`, None); row 13 (refuse `[]`) killed |
| The failure table measures one branch ten times | it has ten distinct shapes; rows 7-12 and 19 each kill their own shape |
| "Stays during a re-read" passes because no re-read happened | it asserts **2** template reads first; row 23 |
| "Older read ignored" passes because the older read never landed | it releases it after the newer one shows; row 16 |
| The routed suites stop measuring their own calls | the router answers ONLY the two catalogue GETs; everything else still reaches `mockFetch` |
| T95's suite now serving the read hides a T95 regression | T95's cases read the template form, region and POST; none reads the template list, so `[]` changes nothing they assert |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 37: 1 canary, 35 killable, 1 equivalent (17) |
| Result | **35 / 35 killed own**; canary live; 0 broken; 0 disagreements (re-confirmed for row 33) |
| Per-case | **31 / 33** |
| Named / whole | **33 / 33**; **3222 / 3222** |
