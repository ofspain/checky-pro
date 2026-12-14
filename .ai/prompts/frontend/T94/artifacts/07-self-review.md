<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T94 · Phase 7 — Self Review

## 1 · Harness

`07-mutation-harness.py`, the fifty-eighth copy of the machinery, byte-identical from `as_tuple` to its final return
(asserted against T93's). Every anchor was asserted to match exactly once, and re-checked by loading the written file.
A placeholder row whose old and new text were identical was dropped by the builder before the file was written.

| Pass | Suite | Rows | Result |
|---|---|---|---|
| 1 (`…-pass1.txt`) | 26 cases | 26 | canary killed; 22 killed own; **3 DISAGREEMENTS**: 11, 13, 26 survived |
| 2 (`…-pass2-row11/13/26.txt`) | 27 | 11, 13, 26 | 26 **killed**; 11 survived, now **predicted** (equivalent, below); 13 **still survived** |
| 3 (`…-pass3-final-suite.txt`) | 28 (final) | 26 | baseline 0 / 3148; canary killed; **24 / 24 killed own**; 11 survived as predicted; 0 broken; **0 disagreements** |
| 4 (`…-pass4-row27/28.txt`) | 28 | 27, 28 | both **killed own** |

## 2 · What the three disagreements found: three cases that could not fail

| Row | The case | Why it could not fail | Now |
|---|---|---|---|
| 26 padded phrase loses its words | "a name with spaces … marked in words" | the expected text was built FROM the key, so a change to the key changed the expectation with it | the key's value is pinned |
| 13 a non-200 array body is shown | the failure table | every failure carried an OBJECT body. Adding a **500 with an array** did not kill it either (pass 2): openapi-fetch puts a non-ok body in `error`, never `data` | a **202** with an array: a 2xx that is not the contract's 200 is what reaches `data` |
| 11 a 401 shows the could-not-load line | "401: no could-not-load line" | the session boundary had ALREADY replaced the screen with sign-in (measured with a probe: "Your session has ended. Sign in again.", the catalogue gone), so the absence held whatever this component did | the case asserts what is true after a 401 (sign-in, the session-ended line, no catalogue). **Row 11 is equivalent**: a state set on an unmounted component renders nowhere |

Every test edit was committed before any re-run (`2566b457`, `7af44a7f`, `d9bc673a`).

## 3 · Per-case audit of the final suite (canary excluded)

**25 / 28** cases are killed by a non-canary row. The three that are not:
- **The 401 case.** No production code in T94 decides it; the boundary does (T41's). Its only candidate row, 11, is
  equivalent.
- **"No key leaks".** It was unkilled in pass 3. Row 27 (a misspelled key) now kills it, along with the empty case, so
  this case is now covered.
- **`still records T94 in tasks.md`**, a static record.

So the final count is **26 / 28**.

Pass 4 also exists because of this audit. ADMIN's arrival case ("exactly one GET, nothing else") was killed only by
row 24 (the label). Row 28 (two reads on arrival) now kills it, together with every case that counts reads.

Row 27 is also killed by the build-running lint suite: `t()` is typed, so a misspelled key is a compile error. That is a
second net for the same defect, and it is recorded.

**A cosmetic defect in five case names:** they printed "NaN read(s)", because `%i` took the reply function, not the
count. The tuple was reordered (`d9bc673a`).

## 4 · Gates

Named **28 / 28**; whole **3148 / 3148**, 78 files; `tsc` 0; `oxlint` 0.
