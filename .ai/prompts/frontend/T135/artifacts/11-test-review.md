<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T135 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T135 — Accessibility gate (`tasks.md:248`; L11) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4085 / 4085 passed**, 116 files |
| `vitest run src/app/phase1ScreensPassAccessibilityChecks.test.tsx` | **44 / 44 passed** |
| Self-reported full mutation harness | **16 / 16 killed** |
| Self-reported `pnpm e2e` (T134 + T135) | **10 / 10 passed** |
| `pnpm e2e` in this review | **not run**: local stack was not available at `localhost:5173` |

## 2 · Test suite summary

- **Vitest:** `frontend/src/app/phase1ScreensPassAccessibilityChecks.test.tsx` — **44 cases**.
- **Playwright:** `frontend/e2e/phase1ScreensPassAccessibilityChecks.e2e.ts` — **5 cases**.
- **Total unit suite:** 4085 / 4085, 116 files.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Every Phase 1 screen has no axe violation in first state | 18 SPA first-state rows + 5 e2e first-state cases + hosted `/login` in e2e | Strong. Real route table in vitest; real browser for public/admin/MERCHANT first states. |
| AC2 | Same for states that change the page | 15 additional state rows in vitest | Strong. Form errors/confirmations, MFA QR/recovery, list/detail/receipt/notifications/API keys/admin loaded and failure states. |
| AC3 | Colour contrast checked in a browser | Playwright `expectClean` asserts `contrastChecked > 0` and zero violations/undecided | Strong. Contrast measured over real text on real layout. |
| AC4 | Incomplete results not a pass | Vitest allows only `color-contrast` undecided with a measured case; any other undecided fails; Playwright asserts zero undecided | Strong. Three-layer evidence for jsdom vs browser rules. |
| AC5 | Planted violations fail | Vitest controls for `image-alt`, `button-name`, `page-has-heading-one`, `landmark-one-main`; e2e control for `color-contrast` | Strong. Both halves instrumented. |
| AC6 | Keyboard/focus/live-region measured or cited | Header comment cites existing suites; no new keyboard tests added | Strong. Avoids duplication; Tab order left to OQ-T174-5. |
| AC7 | `tasks.md` record | 1 vitest case | Strong. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Browser screen "passes" because a refused role was sent home, which also has a heading | Added `expect(new URL(page.url()).pathname).toBe(path)` after each signed-in screen check; added `main h1` "Administration" assertion for admin. |
| Browser detail passes in not-found state with same heading | Added assertion that the invoice reference (`t135`) is visible on the detail and list. |
| Vitest state passes because the screen showed something else | Every row has a `REACHED` check first, derived from measured output; 33 of 33 states are reached by a regular harness row. |
| Leftover mount from earlier case is what axe judges | Each case unmounts and removes container; axe runs on whole document, so a leftover would add violations, not hide them. |
| Coverage case passes on empty route list | Asserts 20 paths are read from `PUBLIC_ROUTE_PATHS` and `AUTHENTICATED_ROUTE_PATHS`. |

## 5 · Quality observations

### Strengths

1. **Two-environment gate**: fast jsdom suite for stateful coverage, browser suite for layout/contrast.
2. **Strict incomplete handling**: `color-contrast` excused only with measured jsdom cause; `landmark-one-main` and `page-has-heading-one` made to decide and controlled.
3. **Vacuity closed in Phase 10**: e2e now asserts the actual path after each signed-in navigation and the loaded invoice reference on the detail.
4. **Real data in browser**: MERCHANT e2e creates an invoice via API so list and detail have content.
5. **Hosted `/login` covered**: e2e signs in through the real auth page and runs axe on it.
6. **Pinned gaps tracked**: `/app/account/sessions` and `/app/payments` are explicitly handled.
7. **Sentinels in both halves**: prove the tooling reports violations.
8. **Mutation-verified**: 16 harness rows, all killed; independent spot-check of canary and contrast rows succeeded.
9. **Fast**: named suite ~1.5 s; whole suite ~11 s.
10. **No duplication**: cites existing focus/keyboard/live-region suites.
11. **License clean**: `axe-core` MPL-2.0 as dev dependency, not bundled.

### Minor notes

1. Independent `pnpm e2e` could not be run because the local stack was down.
2. Receipt end-to-end is not covered in the browser because the chain is down; vitest covers it with a fixture.
3. Auth MFA page states beyond the first are not exercised in the browser half.

## 6 · Conclusion

T135's tests form a rigorous accessibility gate. The Phase 10 additions close the remaining browser vacuities around role-refusal redirects and the not-found/detail heading ambiguity. The vitest suite is stateful and harness-verified; the Playwright suite covers the rules jsdom cannot decide. The frontend unit suite remains at **4085 / 4085**, and TypeScript and oxlint are clean.

**Recommended verdict: approve the tests for T135.** Re-run `pnpm e2e` live when the stack is available to confirm the browser half independently.

---

| | |
|---|---|
| **Named suite** | 44 / 44 |
| **Whole unit suite** | 4085 / 4085 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Mutation harness** | 16 / 16 killed |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
