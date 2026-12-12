<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T80 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T80 — Revoke calls DELETE (R26) |
| **Statement** | *"Confirmed revoke calls `DELETE /api-keys/{keyUuid}`. Verifies `apiKeyRevokeCallsDeleteAfterConfirm`."* (`tasks.md:149`) |

## 1 · What exists (T79, closed PASS, 6af0e28c)

| Thing | Fact |
|---|---|
| `confirmRevoke(keyUuid)` | The one `DELETE` site: per-key `inFlight` guard, closes the step, returns focus to that key's Revoke, sends `DELETE` with `parseAs: 'stream'`, unmarks on settle. **Reads nothing; no outcome; no refresh** |
| `loadKeys()` | T77: latest-wins list load, announced in the screen's existing `StatusRegion` |
| `StatusRegion` | Exists from first render (so changes to it ARE announced) |
| `FocusHolder` | `tabIndex={-1}` container built for exactly this: a pressed button that goes away (`RateLimitNotice`) |
| T79's recorded gaps | No busy state for a key in flight; after Confirm the key still reads active, with its Revoke, until a refresh |

## 2 · Measured live (T79 Phase 0 §2, 2026-12-12)

| `DELETE /api-keys/{uuid}` | Result |
|---|---|
| Owner | **204**, no body; then `GET` shows `revokedAt` set |
| Repeat | **204** |
| Another merchant's key / gone | **404** `application/problem+json`, type `…/api-key-not-found` (`ProblemTypes.java:33`). **Undocumented in `auth.yaml:393-406`** (OQ-T79-2) |
| No token | **401**, no body (the SPA's session boundary handles 401 already) |
| Malformed UUID | 500 (unreachable from the SPA) |

## 3 · Unknowns

| # | |
|---|---|
| U1 | What the screen shows on 204 (a status line? only the refreshed list?) |
| U2 | What a **404** means to the visitor: the key is not theirs or no longer exists. Refresh, and say what? |
| U3 | 5xx / transport: the key is **still active**; say so, keep Revoke |
| U4 | **Where focus goes after a 204**: the refresh removes the Revoke that held focus |
| U5 | A busy state while in flight (T79's gap) |
| U6 | A revoke and a list load racing (the refresh after a revoke vs a dismiss-triggered load) |
