<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T75 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/05-implementation-plan.md` |

## 1 · What changed

| File | Change |
|---|---|
| `app/ui/KeyText.tsx`, `index.ts` | **new primitive**, the nineteenth |
| `features/api-keys/ApiKeysScreen.tsx` | reads the 201; key / copy outcome / acknowledgement state; generation ref; created and unreadable views; dismiss |
| `i18n/catalogue.ts` | seven `apiKeys` keys |
| `features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | **new**: 17 cases, fixtures + AC1-AC7 |
| 7 cross-cutting suites | Phase 5 §2 |

## 2 · What the work found

1. **T69's clipboard census said a second caller *"needs a new argument - not a row added here."*** That
   is followed literally: the argument (R24 names the action, plus the measured confusable alphabet) is in the
   case, and the API-key write is pinned by its own three assertions, not by a widened regex.
2. **T74's AC6 got stronger, not weaker, from the lift.** It could only search a page that never held
   the key. It now first proves the key **is** on the page, so its attribute, storage, URL and console
   searches are no longer searches over an absence.
3. **The suite passed 17/17 on its first run.** (This line first said 18: the whole-suite delta was 18, and one of those is not this file's. Corrected in Phase 7 by counting `it(`.) That says nothing about whether its cases can fail, which is
   Phase 7's job: the stale-clipboard case in particular must be shown to die without the generation ref.

## 3 · Gates

| | |
|---|---|
| Named suite | **17 / 17** |
| Whole suite | **2715 / 2715**, 60 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
