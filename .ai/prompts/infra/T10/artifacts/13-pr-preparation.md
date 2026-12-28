# infra · T10 · Phase 13 — PR Preparation

**Commit title:** `infra(T10): ops stack — R38 budget, status-check alarms, alert topic, CloudTrail trail`

**Commit message:**
```
The R38 budget is USD 300 a month, with alerts at 80% and 100%, actual and forecast. It is in prod only, and it
counts the whole account.

Six status-check alarms (system and all checks, per node) and the budget publish to a named alert topic. Only
Budgets and this account's alarms may publish, and only over TLS. The topic has no subscribers until Q7 (the
owner, FU-T10-1).

A multi-region management trail with log-file validation writes to the data stack's retained cloudtrail bucket.
That bucket allows exactly this trail and account, and moves logs to Glacier IR after 90 days, never expiring.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/stacks/ops.py`, `cdk/stacks/data.py`, `cdk/stacks/naming.py`, `cdk/app.py`
- `cdk/exports.*.json`, `cdk/generated/context.*.json`
- `cdk/tests/test_t10_ops.py`; T05, T08 and T09 test adjustments
- `config/{prod,rehearsal}.yaml`, `config/schema.json`, `tools/render.py`, the generated values
- `tools/replacement_guard.py`, `tools/tests/test_t02_tools.py`
- `cdk/README.md`

**Testing performed:**
- cdk tests: 131 passed. Tool tests: 135 passed, 9 skipped.
- CLI synth of both environments: exit 0, no warnings.
- Render `--check` and check_literals are clean.
- 23 mutation rows (manual, scratch copy), all killed.

**Specification references:** task 10; R38; R39; R51; L6; L18; OQ-T01-2; Q7; frozen D01–D11; phase-8 IR01–IR07;
phase-11 T01–T05.

**Follow-ups:**
- **FU-T10-1 (owner, Q7):** the email subscription, confirmed by hand, and the chat route (Chatbot or a relay
  Lambda reading the URL from SSM).
- **Task 11 [L]:** the first log file and `validate-logs`; an IAM change in the trail; a stopped node's alarm
  history; the account's BPA and an existing GitHub provider (T08); everything in T09's list.
- **Task 23:** Alertmanager uses the same route.
