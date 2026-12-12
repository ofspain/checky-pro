<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T78 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | `prefixForDisplay` (module scope, pure) beside `keyFrom`; the one `key.prefix` render goes through it | D1, D3 |
| 2 | Suite: hoist T77's `createAndShow` and `button` out of AC7 to module scope, bodies unchanged; `arrive()` records the router in `lastRouter` for AC6 | — |
| 3 | Suite: a `T78` `describe`, a fixture pin plus AC1-AC6, every needle the secret half (D2) | AC1-AC6 |

No census row changes: no new primitive, catalogue word, client call or module-scope mutable.
