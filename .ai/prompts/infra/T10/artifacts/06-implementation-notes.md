# infra · T10 · Phase 6 — Implementation Notes

Commit `8daf4b52`.

## Measured while building

- **cdk-nag fired nothing** on the ops stack once SNS2 was acknowledged. With `enforce_ssl` off, SNS3 fails synth
  (row O1).
- **Both environments synthesize with exit 0 and no warnings.** cdk tests: 131 passed. Tool tests: 135 passed, 9
  skipped. Render `--check` and check_literals are clean.
- **The order check now reports a cycle.** The ops stack uses network through cluster, so a network → ops
  reference is a dependency cycle, reported by CDK before the order check. T05's test accepts either failure.
- **No platform stack is a shell any more.** T05's shell tests use a bare `PlatformStack`. A new
  `test_no_platform_stack_is_a_shell_any_more` asserts that every stack now holds resources.
- **The trail takes the bucket by name** (`naming.bucket_name`), so there is no data → ops export. The only new
  exports are the cluster's instance ids, used by the alarms.

## Mutation rows (scratch copy, clean controls before and after)

| Row | Guard removed | Killed by |
|---|---|---|
| O1 | TLS off on the topic | cdk-nag SNS3 fails synth |
| O2 | the all-checks metric changed to the instance check | `test_two_status_check_alarms_per_node_to_the_topic` |
| O3–O6 | 5 minutes / Average / no OK action / notBreaching | same |
| O7 | forecast notifications dropped | `test_prod_has_the_r38_budget_to_the_topic` (R38's table typed in the test) |
| O8 | amount doubled | same |
| O9/O10 | single-region / no validation | `TrailTest` |
| O11 | Budgets publish without its SourceArn | `test_only_budgets_and_this_account_s_alarms…` |
| O12 | anyone may publish | same |
| O13 | a budget in rehearsal too | `test_rehearsal_has_none…` |
| O14 | thresholds +1 | the budget test |
| O15 | a subscription added | `test_one_named_topic_with_no_subscribers_yet`, and ClassifiedTest |
| D1 | no bucket-owner ACL condition | `test_the_bucket_allows_exactly_the_one_trail` |
| D2 | the trail may write the whole bucket | same |
| D3 | another trail's ARN | same |
| D4 | ACL check without SourceArn | same; the fixture test |
| C1 | prod's `account_wide_budget` false | the budget test |

20 rows, all killed.
