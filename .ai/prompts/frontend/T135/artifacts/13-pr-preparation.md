<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T135 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T135): every Phase 1 screen passes axe's WCAG A/AA checks, in jsdom and in a browser (L11)
```

## Commit message

```
Test only. axe-core runs over every routed screen in 33 states in pnpm test,
and over every first state and the hosted login page, with contrast, in pnpm
e2e. Nothing failed. Two declared paths with no screen are pinned as a gap, and
the muted text colour, which no unit case checked, now is.
```

## Files

- **New:** `src/app/phase1ScreensPassAccessibilityChecks.test.tsx` (44), `e2e/phase1ScreensPassAccessibilityChecks.e2e.ts` (5).
- **Changed:** `e2e/run.sh` (an ADMIN), `package.json` (`axe-core` 4.14.1, MPL-2.0, dev only), `pnpm-lock.yaml`.
- **No production code changed.**

## Verification

| | |
|---|---|
| Harness | **16/16 KILLED** (canary and 15) |
| `pnpm e2e` | **10/10** |
| Whole unit suite | **4085/4085**; `tsc` 0; `oxlint` 0 |
