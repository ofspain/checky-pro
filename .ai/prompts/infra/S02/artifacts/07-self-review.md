# infra · S02 · Phase 7 — Self Review

| Check | Finding |
|---|---|
| Could a check pass with the property absent? | Yes, twice, both caught: AC1's degraded write passed in run 4 only because a statement timeout cancelled the sync wait (now fails on that WARNING); AC7 passed in run 6 over an empty set (now needs ≥ 2,900 acknowledged and consumed) |
| Verdicts not taken from the run's own line | AC2 runs 5 (macOS `date %N` crashed the analysis) and run 7's two AC6 FAILs (captured INFO lines) were recomputed from the saved files; both causes are fixed in `run.sh`, but the corrected script has not been rerun end to end |
| AC7 kill effective? | confirmed by the consumer's coordinator move; the producer was not shown to lose its own leader — recorded as a limit; measured in run 8 with a one-partition topic |
| Scope | only `infra/platform/**` and the S02 artifacts; `services/**` untouched (the producer fix lived in a deleted worktree) |
| Secrets | Postgres passwords random per run, in-cluster only; LocalStack's `test/test` is not a credential |
| Local stack | stopped only with the owner's approval, restarted after each run; `bin/smoke` passes |
| Recited facts | Strimzi "1.2.0 newest" in phase 0 was stale (1.4.0, 2026-12-14); corrected before the run |
