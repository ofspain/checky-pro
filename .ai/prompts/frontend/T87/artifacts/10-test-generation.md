<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T87 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "Not offered" over an empty screen | each `it.each` row asserts the shown status word first; row 2 kills all four |
| The COMPLIANCE list passes over an empty list, or with the lookup present | the filter **includes** the lookup's button, so its absence is asserted by the exact list; row 20 kills it alone |
| "The same line for both bodies" passes because neither reply landed | the line is asserted announced and focused in each instance; row 9 kills both |
| Status words absent because they never could appear | `LOCKED`/`Locked` against a screen whose buttons say "Unlock": the match is case-sensitive, and "Unlock" carries neither (`lock`, lowercase, after `Un`) |
| "None opens while busy" matches wording that never renders | the replace case asserts the suspend and unlock confirm messages by the same words; rows 8, 15 |
| The copy case holds a string nobody renders | the AC2/AC3 cases render that key; the copy case holds its **value** |
| "No server text" | a belt, as T85-T86 |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 22: 1 canary, 18 killable, 1 equivalent (17), 2 predicted survivors (18, 19) |
| Result | **18 / 18 killed**; canary live; 0 broken |
| Per-case | **21 / 22** (the `tasks.md` record) |
| Named / whole | **22 / 22**; **2946 / 2946** |
