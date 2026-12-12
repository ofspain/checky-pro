<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T76 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Statement** | *"After the user dismisses the key, it cannot be displayed again. Verifies `apiKeyNotRedisplayedAfterDismiss`."* (`tasks.md:145`) |

## 1 · What exists (built by T74-T75, closed 2026-12-12)

| Thing | Where | Relevant fact |
|---|---|---|
| `ApiKeysScreen` | `features/api-keys/ApiKeysScreen.tsx` | The key lives in **one `useState`** (`createdKey`), set from the 201 (`:105-106`) and cleared by `dismiss()` (`:133-140`) **and** at the start of every create (`:86-90`). It renders only while `status === 'created' && createdKey !== ''` (`:143`) |
| Navigation | the screen | Create and dismiss **change no URL and push no history entry**. Nothing is put in `location.state` or `history.state` |
| Client caches | whole `src/` | **No TanStack Query client, no Zustand store** is instantiated anywhere outside tests. No module-scope variable holds a response |
| Service worker | `pwa/apiRequestPolicy.ts`, `serviceWorker.ts` | Every API path, `/api-keys` included, is **NetworkOnly**; pinned by `serviceWorkerNeverCachesApiResponses` |
| Server | `auth.yaml:375-376`, measured T75 §0 | The 201 carries `Cache-Control: no-store`; `plaintextKey` is never returned again, and `GET /api-keys` returns only metadata |
| T75's hand-over | T75 `07-self-review.md` §3, `12` §1 | **TR-T75-33 (EQUIV):** a dismiss that leaves the key in `createdKey` survives every render-level case, because `'idle'` hides it. *"T76 must find an instrument that sees retained state."* |

## 2 · Ways a key could be displayed again

| Path | Today |
|---|---|
| The same mounted screen returns to a view that renders `createdKey` | Cleared on dismiss; but a later state that reads it (for example an unreadable 201 falling back to the previous key) would redisplay it |
| Leaving and returning (link, back/forward, remount) | Fresh component state; nothing persisted |
| Browser history entries for the shown key | None are created |
| Storage, Cache Storage, URL, console | None (T75 AC5 while shown; NetworkOnly) |
| The OS clipboard after Copy | **Outside the SPA.** The application cannot read or clear it |

## 3 · Testing conventions

As T74/T75: Vitest + jsdom, `appRoutes` in a memory router, stubbed `fetch`, the `Request` shim, drivers that
**focus then click** (T75's finding), counts not presence, and a harness over `frontend/src` with a canary
and a per-case audit.

## 4 · Unknowns

| # | |
|---|---|
| U1 | **How to observe retained state.** Render assertions cannot (TR-T75-33). Candidates: walk React's fiber hooks for the key string; or a source pin on `dismiss()`. Phase 2 |
| U2 | Whether T76 needs any production change at all, or is a proof over T75's code |
