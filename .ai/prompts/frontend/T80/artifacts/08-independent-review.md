<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T80 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx` | **11 / 11 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2783 / 2783 passed**, 64 files (first run: 2 unrelated flakes in `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`; immediate rerun green) |
| `python3 -I .ai/prompts/frontend/T80/artifacts/07-mutation-harness.py` | **16 / 16 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The named suite and the green whole-suite rerun match the Phase 7 self-review.

## 2 · What was reviewed

- `frontend/src/features/api-keys/ApiKeysScreen.tsx` (production screen, `confirmRevoke` and rendering)
- `frontend/src/features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx` (named suite)
- `frontend/src/i18n/catalogue.ts` (new outcome keys)
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` (client census)
- `spec/frontend/tasks.md` (T79/T80 citation)

No production or test code was changed during this review.

## 3 · Mutation harness result

The independent harness run reproduced the Phase 7 result exactly:

| | |
|---|---|
| Regressions | **16 / 16 killed** |
| Canary | TR-T80-1 killed — instrument is live |
| Survivors | none |
| Broken | none |
| Disagreements | none |

Every regression was killed by this task's own suite (with TR-T80-14 and TR-T80-17 also caught by T79's suite). The expectation-vs-outcome table is fully aligned.

## 4 · Source review

### 4.1 The DELETE handler branches on status only

`confirmRevoke` reads `response.status` and nothing else:

- 204 → `revoked` outcome + `loadKeys()`
- 404 → `notFound` outcome + `loadKeys()`
- 401 → no outcome (session boundary handles sign-out)
- any other status or rejection → `failed` outcome + `loadKeys()`

The body is never parsed, satisfying the census `non-reader` / `streams: true` row.

### 4.2 Failure also refreshes

The implementation refreshes after every outcome except 401, including failure. The frozen brief explicitly overturned the Phase 2 "refresh only on 204" design because a failed request may still have revoked the key server-side; the list is the truth. This is tested by AC4.

### 4.3 Outcome state and focus management

- `revokeOutcome` holds `{ kind, name, prefix }`.
- The outcome is rendered inside the existing `StatusRegion` (already mounted, so changes are announced) and wrapped in `FocusHolder`.
- A `useEffect` focuses `outcomeRef.current` whenever a non-null outcome is set.
- The outcome is cleared when a new Revoke step opens, so stale lines do not accumulate.

### 4.4 In-flight state is mirrored

- `inFlight.current` (a Set) decides whether a second Confirm is ignored.
- `revoking` state (a Set) mirrors it so the UI can render `aria-busy`.
- The Revoke button's `onClick` is a no-op while its key is in flight, so pressing it opens nothing.
- Other keys remain fully interactive.

### 4.5 401 leaves no trace in this screen

When the DELETE returns 401, the session boundary attempts renewal; in the test environment renewal fails and the boundary signs the tab out, unmounting the screen before any outcome line renders. AC5 asserts the absence of both an outcome line and a refresh.

### 4.6 Census row is correct

`generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` records `DELETE /api-keys/{keyUuid}` as `non-reader` / `streams: true`, consistent with the other status-only DELETE in the application.

## 5 · Per-case audit

| AC | Coverage |
|---|---|
| AC1 | One DELETE sent for the confirmed key, with bearer |
| AC2 | 204 → `revokedMessage` in live region, one refresh, key shows `revokedAt` and no Revoke |
| AC3 | 404 → `revokeNotFoundMessage`, no server text, one refresh |
| AC4 | 500/403/unexpected 200/transport → `revokeFailedMessage`, one refresh, key still active |
| AC5 | 401 → no revoke line, no refresh, boundary signs out |
| AC6 | In-flight key's Revoke has `aria-busy="true"`, click opens nothing; other keys work |
| AC7 | Focus on `FocusHolder` after outcome; a later outcome replaces the earlier line |
| AC8 | Catalogue keys rendered through `t()`; census row present; T79 cited |

## 6 · Notable strengths

1. **Status-only branching.** The screen never parses the DELETE body, so a malformed problem document cannot crash the outcome.
2. **Failure refreshes.** The freeze-corrected behaviour avoids the bug where the screen reports failure but the key is actually revoked.
3. **Focus never drops to `<body>`.** The outcome holder receives focus after the Revoke button that held it may disappear.
4. **Per-key busy state.** Only the key in flight is busy; other keys can be revoked concurrently.
5. **The 401 case is bounded.** AC5 does not try to test the boundary's navigation directly; it asserts the absence of a revoke line and a refresh, which is what this screen controls.

## 7 · Limits and concerns

### 7.1 Whole-suite flake observed

The first independent whole-suite run had 2 failures in `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`. They were not reproduced on the immediate rerun. This matches the uncaptured flake recorded in T77/T78/T80 Phase 7.

### 7.2 AC5 depends on renewal failing quickly in jsdom

The self-review records this as a measured limit. The test waits 300 ms and settles; the boundary navigates before any outcome line can render.

### 7.3 No other concerns

No broken rows, no tsc errors, no lint errors, and no deviation from the frozen brief.

## 8 · Conclusion

T80's implementation matches the frozen brief. The DELETE outcome is handled cleanly, focus is managed, the list is refreshed appropriately, and the busy state is per-key. The suite covers every acceptance criterion. No production or test code changes are required.

**Recommended verdict: accept T80 as implemented.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **Whole suite** | 2783 / 2783 (rerun; first run had 2 unrelated flakes) |
| **Harness (independent run)** | 16 / 16 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
