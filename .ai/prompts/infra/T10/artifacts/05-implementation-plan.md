# infra · T10 · Phase 5 — Implementation Plan

1. **Config:** `budget.account_wide_budget` (prod true, rehearsal false), the schema, `app.REQUIRED`.
2. **naming:** `trail_name`, `trail_arn`.
3. **data.py:** the `cloudtrail` bucket's two trail statements, by `trail_arn`.
4. **ops.py:** the topic and its policy, the six alarms, the budget (gated by config), the trail, the output.
5. **The guard:** Topic and Trail are GUARDED; TopicPolicy, Alarm and Budget are UNGUARDED.
6. **Tests:**
   - `test_t10_ops.py`.
   - T05: the shell tests move to a bare stack. The reference tests are made order-robust.
   - The T08 and T09 outputs and allow filters.
   - T02's unguarded example.
7. **Exports, README, the checks, mutation rows.**
