<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T79 · Phase 6 — Implementation

## 1 · Production

| File | What |
|---|---|
| `ApiKeysScreen.tsx` | D1-D6 as planned. Revoke stays visible while its confirmation is open (Kimi's "first Revoke visible again" in AC5 is therefore trivially true) |
| `catalogue.ts` | `revokeAction`, `revokeConfirmMessage`, `revokeCancelAction`, `revokeConfirmAction` |

## 2 · Other suites changed by the new behaviour

| Suite | Change | Why |
|---|---|---|
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | `DELETE` row, placed before `GET` | The census sorts by file, then method. **My first comment said "source order"; that was wrong (measured: `localeCompare` on method) and was corrected before commit** |
| `screensRenderThroughDesignSystemPrimitivesOnly` | catalogue key set +4 | census |
| `apiKeyCreationRejectedWithoutMfaShowsFixedCopy` | catalogue scan `'\)` → `'[,)]` | **An interpolated key (`t('apiKeys.revokeAction', {…})`) was invisible to it**, so it reported a rendered key as unused. A widening, not a weakening: every key it saw before it still sees |

## 3 · The named suite: 13 cases

| AC | Cases |
|---|---|
| AC1 | Revoke per active key named by name+prefix, one per entry, none on the revoked key · twins (same name) get different texts |
| AC2 | Revoke sends **no request of any kind** (all fetches recorded) · message inside that entry only, exactly once · focus on Cancel, Cancel described by the message, Confirm not focused |
| AC3 | Cancel: nothing sent, closed, focus back to that Revoke |
| AC4 | one `DELETE /api-keys/{twin}` with the bearer, none before Confirm · a second Confirm while in flight sends none; another key is not blocked; after settle the key can be confirmed again · source: one `.DELETE(` call site, inside `confirmRevoke`, which is called only from Confirm |
| AC5 | the confirmation moves; one message id on screen; focus on the new Cancel |
| AC6 | after Confirm, focus on that key's Revoke, not `<body>` |
| AC7 | the four keys rendered by literal `t()` · tasks 79 and 80 cited |

Every negative follows a positive (the mount load was sent; the confirmation opened). Drivers `focus()` then
`click()`. Expected words are filled by hand from the catalogue, not by the screen's i18n call.

## 4 · Recorded

- A Confirm on a key already in flight does nothing **visible**: no busy state. T80 owns the in-flight state.
- After Confirm the key still shows as active, with Revoke, until T80 adds the refresh.
- Keyboard: the controls are native buttons; the suite drives them with `focus()` + `click()`, not key events.

## 5 · Gates

`tsc` 0, `oxlint` 0, **2772 / 2772**, 63 files (output saved).
