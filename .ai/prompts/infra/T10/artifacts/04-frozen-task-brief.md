# infra · T10 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-28).
- **OQ-T10-1 (the owner, 2026-12-28): "Build without Q7".** T10 builds the budget, the alarms, the alert topic and
  the trail now. The topic has no subscribers until Q7's address and webhook are given (**FU-T10-1**), and a test
  asserts there are none.
- Every other decision is frozen on its recommended disposition. The Phase 2 TIB stands, except as amended below.

## Measured before freezing (AWS documentation)

- **CloudTrail's bucket policy:**
  - `AWSCloudTrailAclCheck` gives `s3:GetBucketAcl` on the bucket.
  - `AWSCloudTrailWrite` gives `s3:PutObject` on `AWSLogs/<account>/*`, with `s3:x-amz-acl =
    bucket-owner-full-control`.
  - Both are allowed to `cloudtrail.amazonaws.com`, with `aws:SourceArn` the trail's ARN ("As a security best
    practice").
  - The page does not mention ACLs-disabled buckets. Under BucketOwnerEnforced, S3 accepts that one ACL value.
    Task 11 [L]: the first log file lands.
- **Global service events:** "CloudTrail delivers global service events only to single-Region trails in US East (N.
  Virginia). For multi-Region trails, `IncludeGlobalServiceEvents` must be `true`". A single-region trail in
  eu-west-1 would miss IAM and STS.
- **Pricing:**
  - CloudTrail: "First copy of management events delivered at $0", with no single- or multi-region distinction.
  - Budgets: "You can monitor and receive notifications on your budgets free of charge."
  - CloudWatch alarms: USD 0.10 per alarm metric, with a free tier of 10 alarm metrics. T01's input ignores the free
    tier, which is conservative.
- **Status-check metrics:** `StatusCheckFailed` (all checks), `_Instance`, `_System`, `_AttachedEBS`. Each is 0 or
  1, every minute, at no charge.
- **SNS encryption:**
  - CloudWatch needs `kms:GenerateDataKey*` and `kms:Decrypt` on the topic's key.
  - The KMS statement for Budgets is not on its page ("The SNS topic won't work without additional permissions").
  - The Budgets topic policy allows `budgets.amazonaws.com` `SNS:Publish`, with `aws:SourceAccount` and
    `ArnLike aws:SourceArn arn:aws:budgets::<account>:*`.

## Decisions on the design challenge

| ID | Decision | Frozen |
|---|---|---|
| D01 Q7 blocks | **Owner: build without Q7** | Not an empty shell: everything but the subscriptions. `NoSubscribersYetTest`. The README tells task 11 that an empty topic pages nobody |
| D02 webhook relay | **Deferred to FU-T10-1** | Chosen once the service is known: AWS Chatbot for Slack, or a relay Lambda reading the URL from SSM |
| D03 topic encryption | **Unencrypted (SNS2 acknowledged)** | Budgets' KMS path is unmeasured, and alerts carry no secret (the webhook URL stays in SSM). The topic denies non-TLS publishing (`enforce_ssl`, SNS3) |
| D04 alarms | **Accept, amended** | Per node, keeping T01's six: `StatusCheckFailed_System` (automatic recovery should act; this pages if it does not) and `StatusCheckFailed`, which covers the instance and attached-EBS checks (L2's impaired volume). `Maximum >= 1` over 2 of 2 one-minute periods; missing data `missing`; alarm and OK actions to the topic |
| D05 trail | **Accept, multi-region** | `naming.trail_name` = `<project>-<env>-management`; multi-region with global events (measured: a single-region trail here would miss IAM); log-file validation; management events only (the default event selector) |
| D06 bucket policy | **Accept** | `data.py` adds AWS's two statements to the `cloudtrail` bucket, by `naming.trail_arn`, so the data stack never references ops. Tests: exact statements, plus fixtures for a wrong trail and a missing ACL condition. TLS is T8's existing deny |
| D07 classification | **Accept** | **GUARDED:** `AWS::SNS::Topic` (named; a new topic drops subscriptions and changes the ARN Alertmanager uses) and `AWS::CloudTrail::Trail` (a replacement leaves a gap in the record and collides by name). **UNGUARDED:** `AWS::SNS::TopicPolicy`, `AWS::CloudWatch::Alarm`, `AWS::Budgets::Budget` |
| D08 confirmation | **Accept ([L] at FU-T10-1)** | The email subscription is confirmed before the route counts as live |
| D09 cost | **Measured** | Budgets is free. The six alarms stay in §4d at USD 0.60, with the free tier not applied |
| D10 output | **Accept** | `AlertTopicArn` is a plain output |
| D11 exports | **Accept** | The first cluster exports (instance ids). `write_exports.py` is rerun |

## Further frozen detail

- **Budget:**
  - One `AWS::Budgets::Budget`: COST, MONTHLY, `budget.monthly_usd` USD, named `<project>-<env>-monthly`.
  - Four notifications: ACTUAL and FORECASTED × each of `budget.alert_percentages`, `GREATER_THAN`, PERCENTAGE,
    subscriber the topic.
  - It is created only where `budget.account_wide_budget` is true. That is prod. Rehearsal shares the account,
    and prod's unfiltered budget already counts its spend.
- **Topic policy:**
  - Allow `budgets.amazonaws.com` (measured conditions).
  - Allow `cloudwatch.amazonaws.com` `sns:Publish`, with `aws:SourceAccount` and `ArnLike aws:SourceArn
    arn:<partition>:cloudwatch:<region>:<account>:alarm:*`.
  - The TLS deny.
- **Outputs:** `AlertTopicArn`.

## Acceptance criteria (amended)

- **AC3:** the topic exists, with publishers allowed. Its subscribers are FU-T10-1.
- **AC1:** the budget exists in prod only, per the config key.
