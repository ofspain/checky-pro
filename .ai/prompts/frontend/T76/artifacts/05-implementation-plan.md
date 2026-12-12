<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T76 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T76 — Key not redisplayed (R24) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |

1. **The instrument first** (D1): `committedHookStrings`, reading `FiberRoot.current`, throwing by name on any
   missing link, with its own case proving it finds a string held only in hook state.
2. **A driver that sentinel-probes it**: `showThenDismiss` asserts the key is on screen **and** in committed state
   before pressing Done.
3. AC1-AC5 as frozen; the worker policy cited by importing `NETWORK_ONLY_PATH_PREFIXES` and pinning the worker
   suite's per-prefix case.
4. **No production change** unless a case fails on the current screen (D3).
5. Gates, then commit, then the harness, with **TR-T75-33's mutant a required kill** and a **second holder** (a
   `useRef` stash) that a source pin could not see.
