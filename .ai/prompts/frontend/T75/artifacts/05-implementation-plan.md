<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T75 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T75 — Plaintext shown once (R24) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |

## 1 · Order

1. **`KeyText`** (D1): a `<p>` with `font-mono break-all`, `aria-describedby` only, and no role or label.
2. **`en.apiKeys`**: seven keys (D9), worded by T70's rules.
3. **`ApiKeysScreen`**: parse the 201 only (D2); three state values reset on create and dismiss (D3); `copyKey`
   from state, with the generation ref (D4); the created view in the order D5 sets; dismiss (D6); the
   unreadable view with an ungated dismiss (D7); copy outcomes in `StatusRegion` (D8).
4. **Every suite the whole run turns red**, updated from its own failure, never predicted.
5. **The named suite**, then the gates, then a commit before the harness.

## 2 · Cross-cutting suites, as the whole run reported them (6 failures in 4 files, then 4 in 4)

| Suite | Change |
|---|---|
| `apiKeyCreationRejectedWithoutMfaShowsFixedCopy` (T74) | D10: the `plaintextKey` source pin and the key-absent-from-**text** search are lifted. The attribute, storage, URL and console searches stay, and **gain a driver probe** (the key is on screen) that T74 could not have |
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | `ApiKeysScreen POST` → `reader` / `streams: true` |
| `screensRenderThroughDesignSystemPrimitivesOnly` | `KeyText` in the import, `PRIMITIVES`, the token table (`font-mono` owed), the ref harness (`P`); seven keys; counts 19 / 18 bearers / union 35 |
| `recoveryCodesNeverPersistedClientSide` (T69) | **A second clipboard caller, argued as the case demands**, with the API-key write pinned as tightly as T70's and its behaviour owned by T75 |
| `recoveryCodesRequireAcknowledgement` (T70) | Its pin on T69's caller assertion follows the new two-file shape |
| `homeRoute…`, `unauthenticatedRoutes…`, `registrationAccepts…` | Census witnesses 18 → 19, 34 → 35 |

T28 and L2's vocabulary tables did **not** fire: no new string names two-factor, a role or a credential field.
