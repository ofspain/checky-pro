# infra · T10 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T10 — Ops stack |
| **Target** | `.ai/prompts/infra/T10/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-28 |

Adversarial review of the T10 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T10-D01 — OQ-T10-1: the owner's Q7 values block the entire task (High)

- **Evidence**: OQ-T10-1 lists `owner.alert_email` and `owner.alert_webhook_ssm_parameter` as still-to-be-given; the repository understanding notes `refuse_nulls` stops a render target that emits a null owner value; `config/{prod,rehearsal}.yaml` has both values as `null`.
- **Issue**: The alert route (AC3), the budget notifications (AC1) and the chat webhook cannot be rendered until Q7 is given. The brief says the build stops, but does not say whether T10 should be implemented as a shell or wait.
- **Recommended brief amendment**: State explicitly that T10 will synthesize only after the owner provides Q7, and that until then the ops stack remains the acknowledged empty shell. Add a `NoOpsYetTest` that asserts no SNS/Budgets/CloudTrail resources exist while `owner.alert_email` is null, mirroring T08's `NoSesYetTest`.
- **Confidence**: High.

### T10-D02 — OQ-T10-2: how the chat webhook is called is not decided (High)

- **Evidence**: OQ-T10-2 asks how the webhook is reached; the repository understanding notes SNS HTTPS subscriptions require endpoint confirmation, which Slack and Telegram cannot do.
- **Issue**: Without a delivery mechanism, the alert route cannot be built. A direct SNS `HTTPS` subscription will fail confirmation. AWS Chatbot works for Slack but not for generic webhooks and adds another service.
- **Recommended brief amendment**: Choose a formatter Lambda in the ops stack: it is subscribed to the SNS topic, reads the webhook URL from the SSM parameter named in config, and POSTs the SNS message. Document the expected payload shape (e.g., generic JSON or Slack-compatible) and add the Lambda execution role with `ssm:GetParameter` and `kms:Decrypt` through SSM on the platform key.
- **Confidence**: High.

### T10-D03 — OQ-T10-3: SNS topic encryption is not decided (High)

- **Evidence**: OQ-T10-3 asks how the topic is encrypted; the repository understanding notes CloudWatch and Budgets must be allowed to publish to an encrypted topic.
- **Issue**: If the topic is encrypted with the platform key, the key policy in `stacks/security.py` must grant `kms:GenerateDataKey*` and `kms:Decrypt` to `cloudwatch.amazonaws.com`, `budgets.amazonaws.com` and `sns.amazonaws.com` (via `kms:ViaService`). If it is unencrypted, alarm and budget messages are not encrypted at rest, which may be acceptable for operational alerts.
- **Recommended brief amendment**: Decide and document. If encrypted, specify the new platform-key statements and update `security.py` (the README already notes T10 may edit it). If unencrypted, add a cdk-nag acknowledgement with a reason that operational alerts contain no sensitive data and the webhook URL remains in SSM.
- **Confidence**: High.

### T10-D04 — OQ-T10-4: status-check alarm metrics and periods are not specified (Medium)

- **Evidence**: OQ-T10-4 asks which status-check metrics and periods; AC2 only says "status-check alarms delivered to the alert route"; the cost model mentions six status-check alarms.
- **Issue**: Without a decision, the implementation may create the wrong number of alarms (9 if system/instance/EBS per node) or wrong thresholds. The six-alarm hint suggests system + instance per node, but T9 already enables automatic recovery for system failures.
- **Recommended brief amendment**: Specify the metrics (`StatusCheckFailed_Instance` and `StatusCheckFailed_AttachedEBS` per node, skipping system because automatic recovery handles it), threshold (`>=1`), period (`60` s), evaluation periods (`1`), and statistic (`Maximum`). Update the cost model if the count differs from six.
- **Confidence**: Medium.

### T10-D05 — OQ-T10-5: the CloudTrail trail's name and region scope are not specified (Medium)

- **Evidence**: OQ-T10-5 asks for trail name and region scope; AC4 says a single-region trail of management events; the repository understanding says the trail's bucket policy must name the trail by a deterministic ARN via `naming.trail_name`.
- **Issue**: The brief does not define the trail name or whether global service events are included. Without a name helper, the data stack cannot write the bucket policy statements.
- **Recommended brief amendment**: Add `naming.trail_name(ctx)` returning `<project>-<env>-management`. Set `IsMultiRegionTrail: false` and `IncludeGlobalServiceEvents: true` (the default). Document that a single-region trail keeps costs down while still capturing global events.
- **Confidence**: Medium.

### T10-D06 — The exact CloudTrail bucket-policy statements are not specified (Medium)

- **Evidence**: AC4 says the bucket's policy allows only that trail by `aws:SourceArn`; T8 D13 handed the trail statements to T10; `stacks/data.py` currently has no CloudTrail statements on the `cloudtrail` bucket.
- **Issue**: The brief does not define the SIDs, actions, principals or conditions. AWS CloudTrail requires `s3:GetBucketAcl` and `s3:PutObject`, with `aws:SourceArn`, `aws:SourceAccount` and the `s3:x-amz-acl: bucket-owner-full-control` condition on PutObject.
- **Recommended brief amendment**: Add a "CloudTrail bucket policy" subsection with the two statements, modeled on the T7/T8 deny-only pattern, and fixture tests for each breach (wrong trail ARN, missing bucket-owner ACL, HTTPS off).
- **Confidence**: Medium.

### T10-D07 — Replacement-guard classifications for the new types are not specified (Low)

- **Evidence**: The repository understanding says SNS, Budgets, CloudWatch alarms and CloudTrail types are not classified yet; the brief lists `replacement_guard.py` as a file to modify.
- **Issue**: Without classifications, `ClassifiedTest` will fail synth.
- **Recommended brief amendment**: Decide:
  - `GUARDED`: `AWS::SNS::Topic` (re-creation changes the ARN used by Alertmanager and requires email re-confirmation).
  - `UNGUARDED`: `AWS::SNS::Subscription`, `AWS::CloudWatch::Alarm`, `AWS::Budgets::Budget`, `AWS::CloudTrail::Trail`, `AWS::Lambda::Function`, `AWS::Lambda::Permission`, `AWS::IAM::Policy`.
  - `AWS::IAM::Role` is already `GUARDED` for the Lambda execution role.
- **Confidence**: Low.

### T10-D08 — The email subscription confirmation workflow is not specified (Low)

- **Evidence**: AC3 requires the alert route to deliver to the ops address; SNS `email` subscriptions require manual confirmation.
- **Issue**: CloudFormation creates the subscription but AWS sends a confirmation email. Until confirmed, the subscription is inactive and alarms are not delivered.
- **Recommended brief amendment**: Document that task 11 includes confirming the email subscription before declaring the alert route live, and add a read-only check that the subscription is confirmed.
- **Confidence**: Low.

### T10-D09 — OQ-T10-6: Budgets pricing and the §4d cost line are not decided (Low)

- **Evidence**: OQ-T10-6 asks about Budgets pricing; the repository understanding notes design §4d leaves AWS Budgets out.
- **Issue**: AWS Budgets is not free for custom budgets (there is a per-budget charge). The cost model may understate the platform cost if Budgets is omitted.
- **Recommended brief amendment**: Either measure the cost and add a line to the cost model, or document that the launch budget is intentionally excluded because its cost is negligible compared with the platform's running cost.
- **Confidence**: Low.

### T10-D10 — The alert topic output and cross-stack export strategy are not specified (Info)

- **Evidence**: AC5 says the topic ARN is an output for task 23's Alertmanager; the brief does not say whether it is a plain output or a cross-stack export.
- **Issue**: If Alertmanager runs in the cluster, it can read the stack output directly during deploy. If task 23 needs to import it at synth time, it must be exported, which adds an ops-stack export.
- **Recommended brief amendment**: Use a plain `CfnOutput` (no `Export` name) because task 23 reads the ARN at deploy time, not at synth time. Reserve exports for values imported by other CDK stacks.
- **Confidence**: Low.

### T10-D11 — Cross-stack exports from the cluster stack will appear for the first time (Info)

- **Evidence**: The ops stack depends on `deps["cluster"].instances`; referencing instance IDs/ARNs will create exports from the cluster stack, which currently has none.
- **Issue**: `exports.<env>.json` will change; the two-step export-removal rule applies.
- **Recommended brief amendment**: Add a note that T10 is the first task to import from the cluster stack, so `write_exports.py` must be run and the new exports reviewed.
- **Confidence**: Low.

---

## Open Questions

- D01 is a hard blocker: Q7 must be given before T10 can render.
- D02 and D03 determine the alert route architecture and the security-key policy.
- D04–D06 determine the CloudWatch/CloudTrail parts of the implementation.
- D07–D09 are housekeeping decisions that should be made before coding to avoid ad-hoc choices.
- D10–D11 clarify output/export handling and cross-stack discipline.

## Sources

- `.ai/prompts/infra/T10/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T10/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T10/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/stacks/ops.py` (shell)
- `infra/platform/cdk/stacks/data.py`
- `infra/platform/cdk/stacks/naming.py`
- `infra/platform/cdk/stacks/security.py`
- `infra/platform/cdk/app.py`
- `infra/platform/tools/render.py`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/config/{prod,rehearsal}.yaml`
- `infra/platform/config/schema.json`
- `infra/platform/cdk/exports.{prod,rehearsal}.json`
- `infra/platform/cdk/README.md`
- `spec/infra` R35, R38, R39, R51, L6, L18, OQ-T01-2
