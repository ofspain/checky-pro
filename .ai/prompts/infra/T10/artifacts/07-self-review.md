# infra · T10 · Phase 7 — Self Review

| ID | Risk | Severity | Disposition |
|---|---|---|---|
| SR1 | **Every alert pages nobody until FU-T10-1.** The topic has no subscribers (the owner's decision). | High (operational) | README, in bold: task 11 must not count the alert route as live. The owner's Q7 values unblock it |
| SR2 | **The trail's PutObject on an ACLs-disabled bucket is unmeasured.** CloudTrail sends `bucket-owner-full-control`, which BucketOwnerEnforced accepts; AWS's page does not discuss it. | Medium | Task 11 [L]: the first log file lands. If CloudTrail stops sending the header, the condition would refuse the writes, and CloudTrail reports the delivery error on the trail |
| SR3 | **Budgets' KMS path is undocumented**, so the topic is unencrypted. | Low | Alerts carry no secret. Revisit if AWS documents it |
| SR4 | **The budget covers the whole account, from prod.** If rehearsal ever moves to its own account, it has no budget. | Low | `account_wide_budget` is config; such an account sets it true |
| SR5 | **A stopped node** (an R40 drill) emits no status-check data, so its alarms stay in their last state (`missing`). | Low | The in-cluster NodeNotReady (task 23) pages on that case |
| SR6 | **The trail has no CloudWatch Logs delivery and no KMS of its own**, only the SSE-S3 bucket (T8 D13). | Low | Under the ceiling: Logs delivery would be a paid line. Log-file validation provides integrity |
| SR7 | **No live check yet.** | Medium | Task 11 [L] list in the README |
