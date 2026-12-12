<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T79 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T79): revoking an API key asks for confirmation first (R26)
```

## Commit message

```
Each active key in the list gets a Revoke button named by the key's name
and prefix (two keys may share a name). Revoke sends nothing: it opens a
confirmation inside that key's entry saying integrations using it stop
working at once, with Cancel (focused, and described by the message) and
Revoke. Cancel sends nothing; Confirm sends one DELETE for that key. Both
return focus to the key's Revoke. One confirmation at a time; a key
already being revoked is not sent twice, and the guard is per key.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | confirmation state, handlers, Revoke and the inline step |
| `frontend/src/i18n/catalogue.ts` | four `apiKeys` keys |
| `frontend/src/features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx` | **new**, 13 cases |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | catalogue scan sees interpolated keys |
| client and primitives censuses | `DELETE` row; key set |

## Testing performed

| | |
|---|---|
| Named suite | **13 / 13** |
| Whole suite | **2772 / 2772**, 63 files |
| `tsc` / `oxlint` | 0 / 0 |
| Harness | 19 regressions, **19 / 19 killed, all own**, canary live |

## Open, carried

OQ-T79-2 (undocumented 404) and the post-Confirm refresh, focus and busy state → **T80**. OQ-T79-3, OQ-T78-2,
`design.md:131`, OQ-T74-4, OQ-T74-5, OQ-T75-3, OQ-T76-1, OQ-T76-3.

## Next

**T80 — Revoke calls DELETE** (`tasks.md:149`, `apiKeyRevokeCallsDeleteAfterConfirm`).
