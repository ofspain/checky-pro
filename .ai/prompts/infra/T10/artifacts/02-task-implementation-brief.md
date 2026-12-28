# infra · T10 · Phase 2 — Task Implementation Brief

**Task:** T10, Ops stack.

**Purpose:** the platform tells a human when money, a node or the account's control plane does something
unexpected, and keeps a tamper-evident record of who changed what.

**Scope:**
- **In:**
  - One budget with four notifications.
  - Status-check alarms for the three nodes.
  - The alert route: an SNS topic to the ops address and the chat webhook.
  - The CloudTrail trail.
  - The trail's statements in the data stack's bucket policy.
  - The tests.
- **Out:**
  - The in-cluster alerts (task 23; Alertmanager uses the same Q7 route).
  - GuardDuty and Security Hub (ADR-0005).
  - Deploying (task 11).

**Business Rules:** R38; R51; R39; R35; OQ-T01-2.

**Locked Decisions:** L6; L18; agents.md (no personal email; secrets in SSM).

**Dependencies:**
- `deps["cluster"].instances` and `deps["security"].keys`.
- The `cloudtrail` bucket's name through `naming.bucket_name`.

**Inputs:** `budget`, `owner.alert_email`, `owner.alert_webhook_ssm_parameter` (Q7).

**Outputs:** the topic ARN, for task 23's Alertmanager if it publishes through SNS.

**State Changes:** none until task 11.

**Files to Create:** `cdk/tests/test_t10_ops.py`.

**Files to Modify:**
- `stacks/ops.py`, `stacks/data.py` (only the cloudtrail bucket's trail statements), `stacks/naming.py`.
- Render or schema, if a value moves.
- `app.REQUIRED`, `replacement_guard.py`, `exports.*.json`, `cdk/README.md`.

**Files NOT to Modify:** `spec/`, the other stacks, the services, `infra/deploy/secrets/`.

**Acceptance Criteria:** AC1–AC5 (phase 1).

**Required Tests:** as phase 1, both environments, and mutation rows.

**Constraints:**
- No address, URL or account in code.
- The webhook URL never in the repository.
- Never the owner's personal address.

**Open Questions:**
- **OQ-T10-1:** the owner's Q7 values; the build stops until they are given.
- **OQ-T10-2 to OQ-T10-6:** for phase 3.
