# infra · T10 · Phase 9 — Review Resolution

Each finding was checked against the source or AWS's documentation. Fixes: commit c9048fd8.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Medium | True | **Accept** | Both trail statements also require `aws:SourceAccount`. A fixture without it is found; E1 killed |
| IR02 | Medium | True that 100% fires only above; the fix does not exist | **Reject, document** | CloudFormation's `AWS::Budgets::Budget Notification`: "*Allowed values*: `GREATER_THAN \| LESS_THAN \| EQUAL_TO`". There is no "at or above". Spend landing on exactly USD 300.00 is not a realistic case, and the 100% forecast alert comes first. Comment in `ops.py`; README |
| IR03 | Low | True | **Accept** | `data.trail_glacier_ir_after_days: 90` (schema 30–3650, Glacier IR's 30-day minimum). The trail bucket has one Glacier IR rule, never expired (the audit record). E2 killed |
| IR04 | Low | True, intended | **Accept (documented)** | The alarms' names are CloudFormation-generated, so the six ARNs cannot be named before deploy. Alarm payloads are AWS's own; another alarm can add only noise. Comment in `ops.py` |
| IR05 | Low | True | **Accept** | The checker requires `AWSCloudTrailAclCheck` on the bucket ARN. A `*` fixture is found; E3 killed |
| IR06 | Info | Partly true | **Accept** | Budgets' page does introduce a KMS key-policy statement, but my fetch did not return its text. So "not documented" was wrong; "not measured" is accurate. The acknowledgement now cites D03 alone: alerts carry no secret |
| IR07 | Info | True | **Accept (documented)** | README: a system failure raises both alarms |

**Suites:** 131 cdk tests and 135 tool tests pass (9 skipped). Both environments synthesize with no warnings.
check_literals is 0.
