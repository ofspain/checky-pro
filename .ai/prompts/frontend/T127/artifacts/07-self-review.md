<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self-review and mutation). -->

# frontend · T127 · Phase 7 — Self-review and mutation

**INCOMPLETE. Handed to Phase 8 at the owner's instruction, with no mutation result.**

## 1 · What happened

The first harness run was cut off when the machine crashed. After the restart:
- `NotificationsScreen.tsx` still held **row 4's mutant**. It was the only change in the tree, it was never committed,
  and it has been restored with `git checkout`.
- The run's output was lost. Rows 1-3 come before row 4, but **no result for any row survives, so none is claimed**.

**Probable cause, read from the code and not reproduced:** row 4 reopened the stream whenever a list read landed.
After any drop, T125 re-reads the list on each reopened 200, so the two fed each other without end.

**Row 4 is now bounded** by `if (!dropped)`: only a list read before any drop reopens the stream. All six anchors match
once. **The new row 4 has not been run.**

## 2 · State

| Check | Result |
|---|---|
| Named suite | 4/4, before the crash |
| Whole suite | 3896/3896 over 109 files, before the crash |
| Harness rows 1-6 | **not measured** |
| Per-case audit | **not done** |
| `tasks.md` record mutated by hand | **not done** |

Production is unchanged by T127, so the committed code is what those suite runs measured.

## 3 · For Phase 8

- **Run the harness with nothing else heavy open, and watch memory.** Each row runs the whole suite. If a row does not
  finish, stop it and check `git status` for a live mutant before doing anything else.
- Try row 4 alone first, against the named suite only.
- Expected, not measured: rows 2 and 6 fail AC1, rows 3 and 4 fail AC2, row 5 fails AC3.
