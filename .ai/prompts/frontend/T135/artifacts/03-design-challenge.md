<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T135 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T135 — Accessibility gate (`tasks.md:248`; L11) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md`, `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

## 1 · The central design problem: adding an automated accessibility gate without duplicating existing focus/keyboard tests

T135 is a release gate for L11. The repository already has many small tests for catalogue strings, live regions, focus, and keyboard events, but no automated accessibility checker. The challenge is to introduce `axe-core`, run it over every Phase 1 screen and its meaningful states, handle jsdom's incomplete rules correctly, and leave colour contrast to a real browser without creating a second suite that repeats existing keyboard work.

---

## 2 · Findings

### 2.1 · OQ-T135-1 must be locked to option (a): both vitest and Playwright

**Issue:** Option (b) misses contrast; option (c) cannot be run by Kimi and misses data states until the chain is back. Option (a) gives fast, stateful checks in `pnpm test` and contrast coverage in `pnpm e2e`.

**Severity:** High — tooling and coverage decision.

**Evidence:**
- OQ-T135-1 options: (a) both, (b) vitest only, (c) Playwright only. (a) proposed.
- 00 §3: axe in jsdom found planted `image-alt` and `button-name` violations in ~10 ms per screen, but three rules were incomplete: `color-contrast`, `landmark-one-main`, `page-has-heading-one`.
- 00 §3: axe in Playwright on the local stack found 0 violations and 0 incomplete on 29 first-state visits.

**Recommended brief amendment:**
> Lock option (a). Add `axe-core` as a `frontend` dev dependency.
> - **vitest suite:** `frontend/src/features/accessibility/phase1ScreensPassAccessibilityChecks.test.tsx` renders each SPA screen (and key states) in jsdom and runs axe. Disable the three jsdom-incomplete rules (`color-contrast`, `landmark-one-main`, `page-has-heading-one`) with a named reason.
> - **Playwright case:** in `frontend/e2e/`, add a small spec that visits each screen's first state and the hosted `/login` with the real layout and runs axe with all rules enabled, including contrast.

---

### 2.2 · OQ-T135-2 must be locked to option (a): cite existing focus/keyboard/live-region suites

**Issue:** Keyboard Tab order cannot be tested in jsdom and is already recorded as T174's gap. Re-testing focus and live regions here would duplicate dozens of existing tests.

**Severity:** Medium — scope.

**Evidence:**
- OQ-T135-2 options: (a) cite, (b) add Playwright Tab-through. (a) proposed.
- 00 §2: 96 test files mention catalogue, 44 live regions, 45 focus via `document.activeElement`, 18 keyboard events.

**Recommended brief amendment:**
> Lock option (a). AC6 lists the existing suites that cover focus, keyboard events, and live regions (e.g., sign-in focus tests, invoice list live-region tests, notification live-region tests). Do not add new Tab-order tests in T135; that remains T174/OQ-T174-5.

---

### 2.3 · AC1: every SPA screen's first state must have zero axe violations

**Issue:** Need a systematic way to render each of the 18 routes and run axe.

**Severity:** High — core coverage.

**Evidence:**
- AC1: "Every Phase 1 screen (00 §1, and the hosted `/login`) has no axe violation at WCAG 2.2 A/AA in its first state."
- 00 §1: 18 SPA routes plus hosted `/login`.

**Recommended brief amendment:**
> In the vitest suite, create a helper `checkScreen(path, setupFn)` that:
> 1. Renders the route with `createMemoryRouter(appRoutes, { initialEntries: [path] })`.
> 2. Mocks `fetch` and any backend reads so the screen reaches its first rendered state (loading done where needed).
> 3. Waits for `settle()`.
> 4. Runs `axe(container, { rules: DISABLED_IN_JSDOM })` and asserts `violations.length === 0`.
>
> Cover all 18 SPA routes. The hosted `/login` is covered in the Playwright case (it is a backend page).

---

### 2.4 · AC2: cover the minimum data states that change the page

**Issue:** The brief asks which states AC2 needs at minimum. We should not test every possible state, but every state that renders different content from the first state.

**Severity:** High — coverage depth.

**Evidence:**
- AC2: "The same holds in each state that changes the page: an error, a confirmation, the MFA steps (QR, recovery codes), an invoice detail and a receipt with data, a non-empty notification list, the forms."
- 00 §3: States with data cannot be reached live today because anvil is down; vitest with fixtures can reach them.

**Recommended brief amendment:**
> Add the following **minimum** state tests in the vitest suite:
> - **Form error / confirmation states:** sign-in failure; register validation and `/register/sent`; reset request sent; reset form invalid/expired token; change-password form errors.
> - **MFA enrollment:** QR code shown and recovery codes shown.
> - **Lists with data:** invoices non-empty; invoice detail loaded; receipt loaded; API keys non-empty; admin roles loaded; notifications non-empty.
> - **Empty / failure states:** invoice detail not-found; receipt not-found; invoices list load failed.
>
> For each, mock the backend response so the screen reaches the target state, then run axe and assert zero violations.

---

### 2.5 · AC3: colour contrast is checked in a real browser

**Issue:** jsdom cannot compute layout or contrast. Playwright must cover it.

**Severity:** High — correct environment.

**Evidence:**
- 00 §3: `color-contrast` is incomplete in jsdom.
- AC3: "Colour contrast is checked where layout exists, in a browser."

**Recommended brief amendment:**
> In the Playwright case, visit each screen's first state (and the hosted `/login`) and run `axe-core` with all contrast rules enabled. Assert zero violations and zero incomplete results. This covers the layout-dependent rules that jsdom cannot evaluate.

---

### 2.6 · AC4: incomplete results are not a pass — name the excused jsdom rules

**Issue:** Three rules come back incomplete in jsdom. They must either be resolved or named as excused.

**Severity:** High — strictness.

**Evidence:**
- AC4: "An 'incomplete' result is not a pass: each one is either resolved or named as excused."
- 00 §3: Incomplete rules in jsdom: `color-contrast`, `landmark-one-main`, `page-has-heading-one`.

**Recommended brief amendment:**
> In the vitest suite, configure axe with:
> ```ts
> const DISABLED_IN_JSDOM = [
>   { id: 'color-contrast', reason: 'jsdom has no layout engine; covered in Playwright e2e' },
>   { id: 'landmark-one-main', reason: 'jsdom cannot determine the cause; covered in Playwright e2e' },
>   { id: 'page-has-heading-one', reason: 'jsdom cannot determine the cause; covered in Playwright e2e' },
> ];
> ```
> Assert that no other rule returns incomplete. The Playwright case runs these three rules against the real DOM and asserts they pass.

---

### 2.7 · AC5: planted violations must fail the check

**Issue:** A clean result is only meaningful if the test catches real violations.

**Severity:** High — validity.

**Evidence:**
- AC5: "The check is not vacuous: a planted violation fails it."
- 00 §3: Planted `<img>` without alt, empty `<button>`, and `#aaa` text on white were reported by axe.

**Recommended brief amendment:**
> Add sentinel tests:
> - In vitest: render a tiny component with `<img>` without `alt` and an empty `<button>`, run axe, and assert `image-alt` and `button-name` violations are reported.
> - In Playwright: render a page with low-contrast text (`#aaa` on white) and assert `color-contrast` violation is reported.
> These prove the tooling is wired correctly.

---

### 2.8 · AC6: cite existing L11 tests

**Issue:** L11 includes keyboard operation, managed focus, live regions, and catalogue-only strings. Many are already tested.

**Severity:** Medium — avoiding duplication.

**Evidence:**
- AC6: "The keyboard, focus and live-region parts of L11 are either measured here or cited where they already are."
- 00 §2: Existing coverage counts.

**Recommended brief amendment:**
> In the test file header or a dedicated AC6 comment, list the existing suites that cover:
> - Focus management on sign-in, callback, register, verify, reset, MFA, invoice screens.
> - Live regions for async results (invoices, notifications, account, etc.).
> - Keyboard events where tested.
> - Catalogue-only strings enforced by `lintRejectsHandWrittenBackendFetch` and catalogue-key tests.
>
> T135 does not re-test these; it cites them.

---

### 2.9 · AC7: record in `tasks.md`

**Issue:** Standard.

**Severity:** Low.

**Recommended brief amendment:**
> Add a test that reads `spec/frontend/tasks.md` and asserts it mentions `135. **Accessibility gate.** ... Verifies \`phase1ScreensPassAccessibilityChecks\``.

---

### 2.10 · Licence and dependency note

**Issue:** `axe-core` is MPL-2.0.

**Severity:** Low — compliance.

**Evidence:**
- Brief notes: "axe-core is MPL-2.0. It is a dev dependency and is not shipped in the bundle."

**Recommended brief amendment:**
> Add `axe-core` to `frontend/devDependencies`. It is MPL-2.0 and remains a dev dependency; it is not bundled into the SPA. Note this in the implementation notes for the owner.

---

## 3 · Open questions that remain open

| ID | Question | Why it is still open |
|---|---|---|
| OQ-T135-1 | Where do checks run? | Owner decision; option (a) is recommended. |
| OQ-T135-2 | Keyboard coverage? | Owner decision; option (a) is recommended. |

---

## 4 · Conclusion

T135 should add `axe-core` as a dev dependency and a two-part gate: a fast vitest suite over every Phase 1 SPA screen and its key data states, and a Playwright case over first states plus the hosted `/login` for contrast and the jsdom-incomplete rules. The main design work is locking both open questions to option (a), naming the three jsdom-incomplete rules as excused with a Playwright resolution, choosing a minimum set of data states, and citing existing focus/keyboard/live-region suites instead of duplicating them.

**Recommended verdict:** lock OQ-T135-1 and OQ-T135-2 to option (a), proceed with the vitest+Playwright split, and treat the three jsdom-incomplete rules as excused in unit tests and resolved in e2e. Findings 2.3–2.7 (screen coverage, data states, contrast, incomplete rules, sentinels) are the priority. Findings 2.8–2.10 are mechanical and should be folded in.
