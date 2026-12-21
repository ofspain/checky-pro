<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T129 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Three statements are wrong or stale:
- **"28 rows: 1 canary, 27 regular".** There are **29**: the canary and 28 regular, as its own "28/28" implies.
- **Row 25's note** repeats 07. 09 §2 has since measured the `aria-busy` check failing on its own.
- **"The record case is … not mutation-tested".** `07-named-suite-audit.txt` shows the edited record failing it.

Its 3966 is 3949 plus T130's 17 new cases, already on the branch.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **R36**, export half: "only that merchant's data" | the request names nobody and carries the tab's bearer (rows 2, 4); the server scopes by it; a file arriving under another token is not saved (row 19) | **met**, resting on the server: the rows carry no owner to check |
| **R36**, amounts | the file is unchanged (row 13); T130 | **met as OQ-T129-1 (a) froze it** |
| **L6, L14** | generated client; no new route | **met** |
| **`exportRequestScopedToMerchant`** | 33/33, and the record is asserted | **met** |

**Not checked:** the live endpoint; Safari and Firefox.

## 3 · Verdict

**PASS.** **Carried:** OQ-T129-1/2 (frozen a); FU-T129-1 (the token compare, when renewal is built); T128's list, unchanged.
