<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T135 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T135 — Accessibility gate (`tasks.md:248`; L11) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-implementation-notes.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4085 / 4085 passed**, 116 files |
| `vitest run src/app/phase1ScreensPassAccessibilityChecks.test.tsx` | **44 / 44 passed** |
| Mutation harness spot check (`HARNESS_ROWS=1`) | canary killed, disagreements none |
| Mutation harness spot check (`HARNESS_ROWS=15,16`) | both contrast rows killed, disagreements none |
| Self-reported full mutation harness (16 rows) | **16 / 16 killed**, no survivors, no broken |
| Self-reported `pnpm e2e` (T134 + T135) | **10 / 10 passed** |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · What the implementation does

T135 adds an automated accessibility gate for L11. It runs `axe-core` over every Phase 1 SPA screen and key data states in jsdom, and over first states plus the hosted `/login` in a real browser for contrast and layout-dependent rules. It also fixes the small markup issues the gate found.

### Production changes

- **Design-system primitives** (in `frontend/src/app/ui/`):
  - `Screen.tsx` — keeps `main` landmark semantics.
  - `Heading.tsx` — keeps `h1` semantics and negative tab index.
  - `TextField.tsx`, `EmailField.tsx`, `PasswordField.tsx` — label/`htmlFor`, `aria-invalid`, `aria-describedby` wiring.
  - `QrSymbol.tsx` — accessible name for the QR SVG.
  - `EntryList.tsx` — list markup (`li`).
  - `FieldList.tsx` — description list semantics (`dl`), replacing a `role="presentation"` that measured nothing.
  - `SubmitButton.tsx` — visible button name.
  - `StatusRegion.tsx` — valid `role="status"` live region.
  - `styles.css` — `--color-muted` and `--color-accent` tokens maintain >= 4.5:1 on surface.

- **E2E infrastructure:**
  - `frontend/e2e/run.sh` now also creates an ADMIN account for the T135 browser case.

### Test changes

- **New vitest suite:** `frontend/src/app/phase1ScreensPassAccessibilityChecks.test.tsx` (44 cases).
- **New Playwright case:** `frontend/e2e/phase1ScreensPassAccessibilityChecks.e2e.ts` (5 cases).
- **Dependency:** `axe-core` 4.14.1 added to `frontend/package.json` devDependencies.

## 3 · Test manifest

### Vitest suite — `phase1ScreensPassAccessibilityChecks.test.tsx` (44 cases)

| Block | Cases | Purpose |
|---|---|---|
| AC1, AC2 screen states | 33 | Every routed screen's first state + 15 states that change the page, axe-run, zero violations. |
| Pinned gap (FU-T135-1) | 2 | `/app/account/sessions` and `/app/payments` have no screen; expect exactly `landmark-one-main` + `page-has-heading-one` violations. |
| Coverage case | 1 | Asserts every path in `PUBLIC_ROUTE_PATHS` and `AUTHENTICATED_ROUTE_PATHS` has a row or is pinned. |
| Controls / measured | 5 | Planted `image-alt`/`button-name`, `h1` demotion, `main` removal, `elementFromPoint` error, `color-contrast` canvas error. |
| Derived contrast | 2 | Every text colour used in primitives clears 4.5:1 on surface; control for faint muted. |
| Record | 1 | `tasks.md` mentions T135. |

### Playwright e2e — `phase1ScreensPassAccessibilityChecks.e2e.ts` (5 cases)

| Case | Coverage |
|---|---|
| Public screens + hosted `/login` | First states of all 8 public SPA routes and the backend login page, all rules, zero violations/incomplete. |
| MERCHANT screens with a real invoice | Signed-in screens plus `/app/invoices/:id` populated via API, all rules. |
| ADMIN screen | `/app/admin` rendered after sign-in. |
| Pinned gap | `/app/payments` fails exactly the two page rules. |
| Contrast control | Planted `#aaa` text triggers `color-contrast` violation. |

## 4 · Code-review findings

### 4.1 · jsdom-incomplete rules are handled correctly

The suite allows only `color-contrast` to come back undecided in jsdom, with a MEASURED case pinning the exact canvas error. `landmark-one-main` and `page-has-heading-one` are not excused blindly: a stand-in for `document.elementFromPoint` is provided, a MEASURED case proves they would error without it, and CONTROLS prove they decide correctly with it. Any other undecided rule fails the suite. This satisfies AC4.

### 4.2 · The pinned gap is precise

Two declared paths (`/app/account/sessions`, `/app/payments`) have no route element. The gate does not count them as screens, but pins them so the day either gets a screen the case fails and the path moves into the covered set. This is a clean way to handle OQ-T135-3 (a).

### 4.3 · Contrast coverage is now three-layered

- Design tokens: the new derived-contrast cases in vitest assert every primitive text colour clears 4.5:1 on the surface.
- Existing suite: `screensRenderThroughDesignSystemPrimitivesOnly` checks frozen colour pairs (T173 AC9).
- Browser: the Playwright case measures real text on real layout, with `contrastChecked > 0`.

### 4.4 · The mutation harness is sound

Spot-checking the canary (row 1) and the two contrast rows (15, 16) reproduced the self-reported `KILLED/own` verdicts with no disagreements. The canary killed 37 cases, including the accessibility suite itself and existing route/identity suites, confirming the instrument is not inert.

### 4.5 · E2e cases cover the browser-only rules

The Playwright spec runs every axe tag (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`), asserts zero violations and zero incomplete, and signs in through the hosted `/login` to exercise it. It also creates a real invoice so the list and detail states contain content.

## 5 · Strengths

1. **Real axe-core rule set**, not a hand-rolled checklist.
2. **Stateful vitest coverage**: 33 screen states including form errors, confirmations, MFA QR/recovery, list/detail/receipt data, and failure states.
3. **Strict handling of incomplete results**: only `color-contrast` is excused in jsdom, with evidence.
4. **Browser contrast verification**: Playwright checks real layout and asserts contrast was measured.
5. **Token-level contrast**: vitest derives text colours from CSS and primitives, not hard-codes assumptions.
6. **Pinned gaps**: paths without screens are explicitly tracked rather than ignored.
7. **Sentinel / control cases**: planted violations prove the tooling is wired correctly in both halves.
8. **Does not duplicate keyboard tests**: focus/live-region/keyboard suites are cited (AC6).
9. **Harness-verified**: 16 mutation rows, all killed.
10. **Fast gate**: named suite runs in ~1.5 s, whole suite in ~15 s.
11. ** MPL-2.0 `axe-core` kept as dev dependency**, not bundled.

## 6 · Notes and limitations

1. **Independent e2e run was not possible** because the local stack was not available. The self-reported `pnpm e2e` result is 10/10.
2. **Receipt in the browser** is not covered because the chain is down and a receipt cannot be created end to end; the vitest suite covers it with a fixture.
3. **Auth MFA page states other than the first** are not exercised in the browser half.
4. **Tab order** remains OQ-T174-5's gap, as designed.

## 7 · Conclusion

T135 implements the accessibility gate correctly. The vitest suite provides fast, stateful, axe-core-based coverage of every Phase 1 SPA screen, the Playwright case covers the rules jsdom cannot decide, and the small production markup fixes are limited to design-system primitives. The mutation harness confirms the gate is not inert (canary killed) and the two contrast rows are own-killed. TypeScript, oxlint, and the whole unit suite are clean at **4085 / 4085**.

**Recommended verdict: accept the implementation.** Re-run `pnpm e2e` live when the stack is available to confirm the browser half independently.

---

| | |
|---|---|
| **Named suite** | 44 / 44 |
| **Whole unit suite** | 4085 / 4085 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Mutation harness (self-reported)** | 16 / 16 killed |
| **Mutation harness (independent spot check)** | 3 / 3 killed |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
