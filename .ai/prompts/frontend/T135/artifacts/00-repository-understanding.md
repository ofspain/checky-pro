<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T135 · Phase 0 — Repository Understanding

**T135, the accessibility gate** (`tasks.md:248`): "Every Phase 1 screen passes the accessibility checks." Verifies
`phase1ScreensPassAccessibilityChecks`; cites **L11** (`design.md:47`): WCAG AA, keyboard operation, managed focus across
redirect and MFA steps, live regions for async results, catalogue-only strings.

## 1 · The screens

`routes.tsx` routes **18** screens. Public (9): sign-in, callback, signed-out, register, register/sent, verify,
resend-verification, reset/request, reset. Signed in (9): home, account, account/mfa, api-keys, admin, invoices,
invoices/:id, receipts/:id, notifications. The journey also passes through auth's hosted `/login` (T134 D1). The index and
`*` routes only redirect.

## 2 · What already exists

- **No automated accessibility checker** in the repository. oxlint runs no jsx-a11y rule.
- Pieces of L11 are tested one at a time: catalogue strings (96 test files mention the catalogue), live regions (44), focus
  through `document.activeElement` (45), keyboard events (18). jsdom has no Tab order; T174 recorded that as OQ-T174-5.

## 3 · Measured: axe-core 4.14.1 (MPL-2.0), in a scratch worktree, 2026-12-22

**In a real browser** (Playwright image, local stack, tags wcag2a/aa, wcag21a/aa, wcag22aa, best-practice):

| | Result |
|---|---|
| 29 page visits: all 18 screens' first state, the hosted `/login`, as a visitor, a MERCHANT and an ADMIN | **0 violations, 0 incomplete** |
| Sentinel: an `<img>` without alt, an empty `<button>`, `#aaa` text on white, planted on two screens | **all 3 reported**; the page is styled (`h1` is `rgb(21, 22, 26)`) and `color-contrast` passes over real nodes |

So a clean result means something. But it covers **first states only**:
- invoice detail and receipt with an unknown id show their not-found state;
- a MERCHANT is redirected from `/app/admin`, and an ADMIN from the invoice routes, to home.

The states with data cannot be reached live today. A receipt needs a payment, and anvil is down.

**In jsdom** (vitest, the real route table): it runs in about 10 ms a screen and reports the planted `image-alt` and
`button-name`. Three rules come back **incomplete**: `color-contrast` (jsdom does no layout), `landmark-one-main` and
`page-has-heading-one` (cause not measured).
