# infra · T10 · Phase 10 — Test Manifest

**Suites:**
- `cdk/tests/test_t10_ops.py` (9 tests; corrected from 10, Kimi T10-T02).
- T08's lifecycle test, extended to the trail bucket.
- T05's ShellTest, now on a bare stack, plus `test_no_platform_stack_is_a_shell_any_more`.
- T05's reference tests, now order-robust.
- Inherited: ClassifiedTest and ExportsTest.

| Test | Verifies |
|---|---|
| `TopicTest.test_one_named_topic_with_no_subscribers_yet` | OQ-T10-1 (owner), D03: named, unencrypted, no subscription in any stack |
| `TopicTest.test_only_budgets_and_this_account_s_alarms_may_publish_and_only_over_tls` | the three exact topic-policy statements |
| `AlarmsTest` | D04: six alarms, every node × both metrics, each property exact, alarm and OK to the topic |
| `BudgetTest` (2) | R38 (its numbers typed in the test): prod's budget and its four notifications; none in rehearsal; no cost filter |
| `TrailTest` | OQ-T01-2, D05: multi-region, global events, validation, logging, the data stack's bucket by name |
| `TrailBucketTest` (2) | D06, IR01, IR05: exactly the two statements, checked against the real trail's name. Fixtures: another trail, no owner ACL, the whole bucket, no account, the ACL check on `*`, a third allow |
| `OutputsTest` | D10 |
| T08 `ObjectLockTest` | IR03: the trail bucket's lifecycle |
| T05 `ClassifiedTest` | D07 |
| CLI synth of both environments, with cdk-nag | AC5 |

**Mutation rows:** 23, all killed:
- O1–O15, D1–D4 and C1 (phase 6);
- E1–E3 (phase 9).

**Task 11 [L]:**
- The first log file and `validate-logs`.
- An IAM change in the trail.
- A stopped node's alarm history.

**At FU-T10-1:** the subscriptions, confirmed by hand.
