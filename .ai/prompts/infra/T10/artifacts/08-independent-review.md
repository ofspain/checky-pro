# infra · T10 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T10 — Ops stack |
| **Date** | 2026-12-28 |
| **Runbook** | `.ai/prompts/infra/T10/artifacts/07-self-review.md` |

## Checks performed

- Read the implementation brief, self-review, `stacks/ops.py`, `stacks/data.py`, `stacks/naming.py`, `tools/replacement_guard.py`, `app.py`, `tools/render.py`, config/schema, and `cdk/tests/test_t10_ops.py`.
- Ran `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests` → **265 passed, 10 skipped, 421 subtests passed**.
- Ran `python3 infra/platform/tools/render.py --check && python3 infra/platform/tools/check_literals.py` → **OK**.
- No production or test code was changed during the review.

## Findings

### T10-IR01 — CloudTrail bucket policy should add `aws:SourceAccount` (Medium)

- **Evidence**: `stacks/data.py:trail_statements` conditions the `AWSCloudTrailAclCheck` and `AWSCloudTrailWrite` statements on `StringEquals: {aws:SourceArn: naming.trail_arn(ctx)}` only.
- **Issue**: AWS's confused-deputy prevention guidance recommends both `aws:SourceArn` **and** `aws:SourceAccount` for service principals that write to S3. The trail ARN already embeds the account id, but a second condition makes the policy robust against ARN-spoofing mistakes.
- **Recommendation**: Add `"aws:SourceAccount": cdk.Aws.ACCOUNT_ID` to both CloudTrail statement conditions and add a breach test for its absence in `test_t10_ops.py`.
- **Confidence**: Medium.

### T10-IR02 — The budget's 100% alert uses `GREATER_THAN`, so exactly 100% spend does not notify (Medium)

- **Evidence**: `stacks/ops.py:81` sets `comparison_operator="GREATER_THAN"` for all notifications, including the 100% threshold; `test_t10_ops.py:131` asserts this value; `README.md:229` says "at 80% and 100%".
- **Issue**: With `GREATER_THAN` and threshold 100, a bill that reaches exactly USD 300 never triggers the 100% notification; only spend *above* the budget does. This conflicts with the plain reading of R38/"at 100%".
- **Recommendation**: Confirm whether "at 100%" means `>=100%` or strictly `>100%`. If the former, change the comparison operator to `GREATER_THAN_OR_EQUAL_TO_THRESHOLD` and update the test. If the latter, document the choice in the README so the operator is not mistaken for a bug.
- **Confidence**: Medium.

### T10-IR03 — The CloudTrail log bucket has no lifecycle (Low)

- **Evidence**: `stacks/data.py` applies a lifecycle rule only when `locked` is true. The `cloudtrail` bucket is not locked, so management-event logs accumulate forever.
- **Issue**: Storage cost grows without bound and no retention policy is defined. R51 says the budget forecast includes storage, but it does not define how long logs are kept.
- **Recommendation**: Decide a retention period (e.g., transition to Glacier after 90 days and expire after 365/2555 days, aligned with compliance needs) and add a lifecycle rule to the `cloudtrail` bucket.
- **Confidence**: Low.

### T10-IR04 — The alert topic policy is wider than the six platform alarms (Low)

- **Evidence**: `stacks/ops.py:52-53` allows `cloudwatch.amazonaws.com` to publish from any alarm ARN in the account (`alarm:*`).
- **Issue**: Any IAM principal that can create a CloudWatch alarm in this account can publish to the alert topic. Alarm messages are AWS-defined and not secret, so the practical risk is noise, not data leakage, but the policy is broader than the brief's "only ... this account's CloudWatch alarms" implies.
- **Recommendation**: Either narrow the `ArnLike` pattern to the six platform alarm ARNs if the tokenized names can be expressed, or add a brief note that the wildcard is accepted because alarm payloads are controlled by AWS.
- **Confidence**: Low.

### T10-IR05 — The bucket-policy breach checker does not verify `AWSCloudTrailAclCheck` resource (Low)

- **Evidence**: `test_t10_ops.py:trail_bucket_violations` checks the principal and `aws:SourceArn` for every Allow, and checks the `AWSCloudTrailWrite` resource, but never asserts that `AWSCloudTrailAclCheck` targets the bucket ARN.
- **Issue**: A regression that pointed the ACL check at the wrong ARN (or to `*`) would not be caught by the current tests.
- **Recommendation**: Add a check that `AWSCloudTrailAclCheck["Resource"]` equals the cloudtrail bucket ARN and add a corresponding breach test.
- **Confidence**: Low.

### T10-IR06 — The `AwsSolutions-SNS2` acknowledgement reason is imprecise (Info)

- **Evidence**: `stacks/ops.py:40-41` says the topic is unencrypted because "Budgets' KMS permissions for an encrypted topic are not documented". AWS does document the required KMS grants for CloudWatch and Budgets to publish to an encrypted SNS topic.
- **Issue**: The reason is misleading. The real decision is D03: alerts carry no secret, so the topic is not encrypted.
- **Recommendation**: Update the acknowledgement reason to cite D03 only.
- **Confidence**: Low.

### T10-IR07 — The `StatusCheckFailed` composite overlaps with the system alarm (Info)

- **Evidence**: `STATUS_CHECKS = ("StatusCheckFailed_System", "StatusCheckFailed")` and the README says the composite "includes the instance and attached-EBS checks".
- **Issue**: A system status failure will raise both `StatusCheckFailed_System` and `StatusCheckFailed`, producing two SNS notifications for one failure. This is intentional per D04 (the system alarm pages only if automatic recovery fails), but the double-notification should be expected during task-11 live checks.
- **Recommendation**: Document in the README/FU-T10-1 notes that a single node failure may deliver two messages until the system check recovers.
- **Confidence**: Low.

## Disposition summary

| ID | Severity | Disposition | Owner |
|---|---|---|---|
| IR01 | Medium | Fix or accept with note | Implementation |
| IR02 | Medium | Decide semantics; fix or document | Product / implementation |
| IR03 | Low | Fix when retention is decided | Implementation |
| IR04 | Low | Accept or narrow | Implementation |
| IR05 | Low | Add test coverage | Tests |
| IR06 | Low | Fix reason text | Implementation |
| IR07 | Info | Document for task 11 | README |

## Self-review coverage

- **SR1** (no subscribers until Q7) is handled by omitting subscriptions and by bold README warnings.
- **SR2** (`s3:x-amz-acl` on BucketOwnerEnforced) is accepted with a task-11 live check.
- **SR3** (unencrypted topic) is acknowledged and consistent with D03.
- **SR4** (account-wide budget from prod) is implemented via `budget.account_wide_budget`.
- **SR5** (stopped-node alarm stays in last state) is accepted because in-cluster Alertmanager covers it.
- **SR6** (no CloudWatch Logs/KMS on trail) is consistent with SSE-S3 bucket and log-file validation.
- **SR7** (no live check) is listed in the README task-11 checklist.

## Sources

- `.ai/prompts/infra/T10/artifacts/02-task-implementation-brief.md`
- `.ai/prompts/infra/T10/artifacts/07-self-review.md`
- `infra/platform/cdk/stacks/ops.py`
- `infra/platform/cdk/stacks/data.py`
- `infra/platform/cdk/stacks/naming.py`
- `infra/platform/cdk/tests/test_t10_ops.py`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/cdk/app.py`
- `infra/platform/cdk/README.md`
- `infra/platform/config/schema.json`
- `infra/platform/config/{prod,rehearsal}.yaml`
