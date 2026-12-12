<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T76 · Phase 2 — Task Implementation Brief

## Task

**T76 — Key not redisplayed.** *"After the user dismisses the key, it cannot be displayed again."* (`tasks.md:145`, R24)

## Purpose

T75 shows the key once and clears it on dismiss. T76 proves "once" holds **after** dismiss, on every path
the SPA controls. T75 measured that render-level cases **cannot** see a key retained in state (TR-T75-33
survived), so T76's central job is an instrument that can.

## Scope

**In:** the post-dismiss guarantee on the same mount, across a later create of every outcome, across
navigation and remount, in history, storage, Cache Storage and the console. **Out:** the OS clipboard
(OQ-T76-1); the key list (T77); revocation (T78-T79); the worker policy itself (already pinned by
`serviceWorkerNeverCachesApiResponses`, cited).

## Business Rules

R24 (once; never again after dismiss); R29, L3, L16, agents.md:82 (no storage, no log).

## Locked Decisions

L3, L11, L16, L17/R57.

## Dependencies

`ApiKeysScreen` (T74-T75); `appRoutes`; `createMemoryRouter`; React 19's fiber tree (test-only, OQ-T76-2).

## Inputs

A 201 with a distinctive key, then dismiss, then each later action in AC2-AC4.

## Outputs

None new. The screen's existing views.

## State Changes

None expected. **A production change is made only if a measured path redisplays the key.**

## Files to Create

`frontend/src/features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx`.

## Files to Modify

None planned. `ApiKeysScreen.tsx` only if AC1-AC5 find a path. Census witnesses only from their own failure.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, T74's and T75's suites.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | After dismiss: key absent from text and attributes, **and from every hook's `memoizedState` in the mounted fiber tree** (proposed instrument). The instrument is **sentinel-probed**: before dismiss it **finds** the key in state |
| **AC2** | After dismiss, a second create answered **403, 500, transport failure, invalid name (local), or an unreadable 201** shows that outcome and never the first key (counted: 0) |
| **AC3** | After dismiss: navigate to `/app/home` and back, `router.navigate(-1)` / `(1)`, and a fresh mount of `/app/api-keys` each show the empty form and no key |
| **AC4** | Create, copy, acknowledge and dismiss leave the router's history length, location and `state` exactly as they were before the create |
| **AC5** | After dismiss: key in no `localStorage`, `sessionStorage`, `caches` (if present), or console output captured across the whole flow |
| **AC6** | TR-T75-33's mutant (dismiss keeps `createdKey`) is **killed** by AC1 in this task's harness |

## Required Tests

`apiKeyNotRedisplayedAfterDismiss`; harness (40th copy) with a canary, TR-T75-33's mutant as a required kill,
and a per-case audit.

## Constraints

- **Instrument honesty:** the fiber walk reads React internals (`__reactContainer$…`, `memoizedState`, `next`).
  It must **fail loudly** if the shape changes (find the key **before** dismiss, or the case fails) rather than
  pass by finding nothing.
- **Vacuity:** every "no key" assertion follows a driver probe that the key **was** shown.
- **Focus:** drivers focus, then click (T75).

## Open Questions

No blockers. OQ-T76-1 (clipboard, out of scope). OQ-T76-2 (fiber instrument; Phase 3 to challenge, with the
alternative of a source pin on `dismiss()` clearing `createdKey`).
