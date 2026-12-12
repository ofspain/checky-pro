<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T80 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12).

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Checked before freezing

| Question | Source | Answer |
|---|---|---|
| What does a 401 on the `DELETE` resolve with? | `api/sessionBoundary.ts:149-177` | The boundary renews once and **re-sends**; if renewal fails, the call **resolves with the original 401** and `onRenewalFailed` signs the tab out. So a 401 reaching the screen means "the boundary is handling it" |
| What does a 404 mean? | T79 Phase 0 §2, measured | **Not** "already revoked": a repeat `DELETE` on a revoked key is **204**. A 404 is a key that is not the caller's or does not exist |

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | `revokeOutcome`; `revoking` state mirroring the `inFlight` ref | ACCEPTED | — |
| 2 | Branch on status; 401 returns early | ACCEPTED | §0 |
| 3 | `confirmRevoke(key)` takes the metadata, not the UUID | ACCEPTED | It needs the name and prefix for the line |
| 4 | Outcome line in the **existing** `StatusRegion`, inside a `FocusHolder` focused by an effect | ACCEPTED | The region exists from first render, so the change is announced. A screen reader may read the line twice (announcement, then focus); recorded, preferred to losing focus |
| 5 | `aria-busy` Revoke that ignores presses while in flight | ACCEPTED | — |
| 6 | Clear the outcome when a new step opens | ACCEPTED | — |
| 7 | **`revokeNotFoundMessage`: "…was not found. It may have been revoked already."** | **REJECTED, contradicted by measurement** | §0: a revoked key's `DELETE` is 204. **'The API key "{{name}}" ({{prefix}}) could not be found.'** |
| 8 | **`revokeFailedMessage`: "Could not revoke …. Try again."** | **REJECTED** | (a) No retry advice, by the precedent T74 set for `failureMessage`. (b) **"Could not revoke" can be false**: after a transport failure or a 5xx the server may have revoked it. **'The API key "{{name}}" ({{prefix}}) may not have been revoked.'** |
| 9 | **Failure → no refresh** (my brief's AC4, accepted by Kimi) | **CHANGED** | With (b), the only way the visitor can learn the truth is the list. **Every outcome except 401 refreshes**; the failure line points at nothing the list could contradict |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | `confirmRevoke(key)`: T79's gate unchanged; mark in flight (ref **and** `revoking` state), close the step, focus that Revoke, send |
| **D2** | On settle: unmark; **401** → nothing (the boundary owns it); **204** → `revoked`; **404** → `notFound`; **any other status or a rejection** → `failed`; then, for all three, `loadKeys()` |
| **D3** | The line: one `Text` in a `FocusHolder` inside the existing `StatusRegion`; an effect focuses the holder whenever a new outcome is set |
| **D4** | Revoke for a key in `revoking`: `aria-busy="true"`, press does nothing |
| **D5** | Opening any step clears the outcome |
| **D6** | Catalogue: `revokedMessage` 'The API key "{{name}}" ({{prefix}}) was revoked.'; `revokeNotFoundMessage`; `revokeFailedMessage` (§1) |
| **D7** | Census: still `non-reader` / `streams: true` (the status is read, never the body); measured, not assumed |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | One `DELETE /api-keys/{keyUuid}` with the bearer per Confirm (T79 AC4 owns "nothing else sends") |
| **AC2** | 204 → `revokedMessage` with name and prefix in the live region; one `GET` after the `DELETE`; the key then shows its `revokedAt` and no Revoke |
| **AC3** | 404 → `revokeNotFoundMessage`, no server text; one `GET` after |
| **AC4** | 500, 403, an unexpected 200, a transport failure → `revokeFailedMessage`, no server text; one `GET` after; a key the refreshed list shows active keeps its Revoke |
| **AC5** | 401 the boundary cannot renew → no revoke line of any kind |
| **AC6** | In flight: `aria-busy="true"` on that Revoke, a press opens nothing; another key's step opens |
| **AC7** | After an outcome, focus is on the holder of the line; never `<body>`; a second outcome replaces the first line |
| **AC8** | Catalogue both ways; census row as measured; T79 cited |

## 4 · Files

**Create:** `apiKeyRevokeCallsDeleteAfterConfirm.test.tsx`. **Modify:** `ApiKeysScreen.tsx`, `catalogue.ts`,
census key set. **T79's suite:** its "focus after Confirm" case asserts focus on Revoke **while the request is in
flight**; T80 moves focus to the line **after** it settles, so that case must hold its `DELETE` (driver change,
criterion unchanged), measured when it fails.
