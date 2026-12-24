<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T135 · Phase 6 — Implementation Notes

## 1 · Files

- `frontend/src/app/phase1ScreensPassAccessibilityChecks.test.tsx`, **44 cases**:
  - **33 screen states**: every routed screen's first state, plus 15 states that change the page;
  - **2 pinned gaps** (§3);
  - **a coverage case**: every path in `PUBLIC_ROUTE_PATHS` and `AUTHENTICATED_ROUTE_PATHS` (20) has a row;
  - **3 controls and 2 measured cases** (§2);
  - **derived text-colour contrast** on the surface, and its control (added in Phase 7, 07 §3);
  - **the record**.
- `frontend/e2e/phase1ScreensPassAccessibilityChecks.e2e.ts`, **5 cases**:
  - the public screens and the hosted `/login`;
  - a MERCHANT's screens, with an invoice created through the API so the list and the detail have content;
  - the ADMIN screen;
  - the pinned gap;
  - a contrast control.

  Every rule runs; zero violations, zero undecided, and contrast measured over real text on each screen.
- `frontend/e2e/run.sh` also makes an ADMIN. `axe-core` 4.14.1 in `package.json`.

## 2 · What jsdom cannot decide, measured

| Rule | axe's own error | Treatment |
|---|---|---|
| `color-contrast` | `Cannot read properties of null (reading 'canvas')`: jsdom has no canvas and no layout | **the one excused rule**; checked in the browser; a MEASURED case pins the error |
| `landmark-one-main`, `page-has-heading-one` | `document.elementFromPoint is not a function`, called by axe's `isModalOpen` | **given a stand-in that finds nothing** (the SPA has no modal). Both then decide: a CONTROL fails each with its element removed, and a MEASURED case pins the error without the stand-in |

Any other undecided rule fails the suite (AC4). This is what kills harness row 8 (07 §2).

## 3 · A finding: two declared paths have no screen (FU-T135-1, OQ-T135-3)

`/app/account/sessions` and `/app/payments` are in `design.md:140` and `AUTHENTICATED_ROUTE_PATHS`, but `routes.tsx` gives
them no element. A signed-in visitor gets the layout around an empty outlet, so axe reports `landmark-one-main` and
`page-has-heading-one`, in jsdom and in the browser alike. Five suites rely on the paths staying empty; for example,
`unauthenticatedRoutesRedirectToSignIn` reaches the gate through `account/sessions`.

**OQ-T135-3, frozen (a) on the default:**
- **(a)** T135 does not count them as screens. A case pins exactly those two violations on exactly those two paths, so it
  fails the day either gets a screen.
- (b) T135 gives them a placeholder screen. That changes the routes several suites pin.

## 4 · States the table names that the screens do not have

- **"register, refused by the server":** it does not exist. A 400 that is not a policy refusal acknowledges like a success,
  which is the enumeration rule. The register error states are instead:
  - the server's policy refusal, which keeps the form and shows its words;
  - the short-password hint, which appears on submit while the request is in flight (`RegisterScreen.tsx:33`: the request
    is sent anyway).
- **"callback, working":** it does not hold. With no exchange to wait on, it refuses the unknown state and returns to
  sign-in with a notice, so the row checks that state instead.

## 5 · Checks

| | |
|---|---|
| Named suite | **44/44**, 1.3 s |
| `pnpm e2e` (T134 and T135) | **10/10** |
| Whole unit suite | **4085/4085** (harness baseline); `tsc` 0; `oxlint` 0 |
