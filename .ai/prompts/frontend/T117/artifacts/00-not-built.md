<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding): task not built. -->

# frontend · T117 · NOT BUILT

**T117 — Wallet monitoring setup** (`tasks.md:218`, `walletMonitoringSetupShowsState`, R38) **is not built.** That was decided by the spec, not skipped.

| Source | Says |
|---|---|
| `spec/frontend/tasks.md:180` | "117–118: **not built** (R38 dropped, `requirements.md` note of 2026-10-21)." |
| `spec/frontend/requirements.md:116` | "R38 (wallet registration) is **dropped from the MVP**. No backend exposes merchant wallet monitoring; payments are watched per invoice." |

**Consequences:**
- No phase of the pipeline runs for this task.
- No `walletMonitoringSetupShowsState` suite exists.
- No production code is written for it.

If R38 returns (a backend exposes wallet monitoring), this task is reopened from Phase 0 against that contract.

Recorded 2026-12-20, when the pipeline reached it after T116.
