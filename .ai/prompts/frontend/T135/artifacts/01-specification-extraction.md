<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T135 · Phase 1 — Specification Extraction

**The spec does not define "the accessibility checks".** L11 lists five properties; only WCAG AA has an automated checker.
I read it as: the automated WCAG 2.x A/AA rules, plus the L11 properties a test can observe that those rules cannot.

## Acceptance criteria (proposed)

- **AC1** every Phase 1 screen (00 §1, and the hosted `/login`) has **no axe violation** at WCAG 2.2 A/AA in its first state.
- **AC2** the same holds in each **state that changes the page**: an error, a confirmation, the MFA steps (QR, recovery
  codes), an invoice detail and a receipt with data, a non-empty notification list, the forms.
- **AC3** **colour contrast** is checked where layout exists, in a browser.
- **AC4** an "incomplete" result is not a pass: each one is either resolved or named as excused.
- **AC5** the check is not vacuous: a planted violation fails it.
- **AC6** the keyboard, focus and live-region parts of L11 are either measured here or cited where they already are.
- **AC7** the record: `phase1ScreensPassAccessibilityChecks` in `tasks.md`.
