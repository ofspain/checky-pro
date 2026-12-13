<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T88 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No Roles row" over a screen that shows nothing | each refused case asserts the exact request list (the lookup was sent); rows 8, 22-24 kill one each |
| COMPLIANCE "no field list" over an empty screen | the case first asserts the form's explanation, then that the unlock POST was sent |
| "Never beside B" passes because B is not shown | the case asserts B's ID in the field list before releasing A's roles, then B's own roles landing; rows 3, 5 |
| An action "does not stop them" passes because no action ran | the case asserts the shown status became Suspended before releasing the roles; rows 2, 6 |
| `not.toMatch(/SERVER\|ADMIN/)` over the failed cases | `ADMIN` is the name inside two of the malformed bodies, so it would show if the shape check fell; row 13 kills the number case |
| Markup check selects nothing | `dd b` would match only under the mutant; row 16 kills it, so the selector is live |
| The mock throwing for unknown requests hides a request | `requests()` records the call before the handler throws; rows 20-25 are killed by exactly that |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 25: 1 canary, 21 killable, 1 equivalent (7), 2 predicted survivors (18, 19) |
| Result | **21 / 21 killed**; canary live; 0 broken |
| Per-case | **23 / 24** (the `tasks.md` record) |
| Named / whole | **24 / 24**; **2970 / 2970** |
