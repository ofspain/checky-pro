<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T135 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| A browser screen "passes" because a refused role was sent home, which has a heading too | **it could.** `expectClean` waited only for a visible `h1`. **Added:** each signed-in screen must still be at its own path when axe runs, and the admin heading must read "Administration" |
| The browser detail passes in its not-found state, which has the same heading | **it could.** **Added:** the detail must show the invoice's reference |
| A vitest state passes because the screen showed something else | no: every row has a REACHED check first, each from measured output (06 §4); 33 of 33 are reached by a regular harness row |
| A leftover mount from an earlier case is what axe judges | no: each case unmounts and removes its container, and axe runs on the whole document, so a leftover would add, not hide |
| The coverage case passes on an empty route list | no: it asserts the 20 paths are read |

## 2 · Hand check of the addition

| Planted | Result |
|---|---|
| The MERCHANT case signed in as a plain USER | **fails** at "/app/invoices was still the screen checked"; before this phase it would have checked Home and passed |

Restored. `/app/api-keys` passed for the plain USER, so that screen is open to every signed-in role; no assertion depended
on it.

## 3 · Totals

| | |
|---|---|
| Named suite | **44/44** (unchanged) |
| `pnpm e2e` | **10/10** |
| Whole unit suite | **4085/4085** |
