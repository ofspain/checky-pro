<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T76 · Phase 1 — Specification Extraction

## 1 · Business rules

| ID | Rule | Source |
|---|---|---|
| **R24** | The key is shown **exactly once**; after dismissal it **cannot be displayed again** | `requirements.md:81-82`, `tasks.md:145` |
| contract | `plaintextKey` is *"never retrievable again"*: the server cannot redisplay it, so only the client could | `auth.yaml:375-376` |
| R29 / L3 / L16 / agents.md:82 | No API key in any storage or log | `requirements.md:101-103` |

## 2 · Locked decisions

L3 (credentials in memory only), L16 (no storage carve-out for keys), L11 (focus after dismiss), L17/R57
(the worker never caches API responses; already pinned elsewhere, cited not re-proved).

## 3 · Files

| File | Status |
|---|---|
| `features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | **new**, the named suite |
| `features/api-keys/ApiKeysScreen.tsx` | **read**; changed only if a measured path redisplays the key |

## 4 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | After dismiss, the key is in **no rendered text or attribute**, and **in no React state held by the mounted tree** (the instrument T75 lacked) | R24 |
| AC2 | No action after dismiss brings it back on the same mount: a second create that is **refused, fails, is invalid, or returns an unreadable 201** shows its own outcome and never the earlier key | R24 |
| AC3 | Leaving and returning (another route, then back; browser back/forward; a remount) shows the empty form and no key | R24 |
| AC4 | Create and dismiss add **no history entry** and put nothing in the URL or `history.state`, so history has nothing to restore | R24, L3 |
| AC5 | After dismiss, the key is in no `localStorage`, `sessionStorage`, Cache Storage or console output | R29, L16, agents.md:82 |
| AC6 | T75's EQUIV TR-T75-33 is **killed** by this suite; the worker policy is cited, not re-proved | R24 |

## 5 · Tests required

`apiKeyNotRedisplayedAfterDismiss` (AC1-AC6), plus the harness with TR-T75-33's mutant as an expected kill.

## 6 · Open questions

| # | |
|---|---|
| OQ-T76-1 | The **clipboard** keeps the key after Copy, and the SPA cannot clear it without writing to it (which needs a user gesture and would overwrite the visitor's own clipboard). Out of SPA scope; recorded, not blocking |
| OQ-T76-2 | Whether reading React's fiber hooks is an acceptable test instrument (it is internal API). Phase 2 proposes; Phase 3 challenges |
