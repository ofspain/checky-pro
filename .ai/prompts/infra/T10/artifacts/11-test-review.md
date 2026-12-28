# infra · T10 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T10 — Ops stack |
| **Date** | 2026-12-28 |
| **Runbook** | `.ai/prompts/infra/T10/artifacts/10-test-generation.md` |

## Checks performed

- Read the test manifest, `cdk/tests/test_t10_ops.py`, `cdk/tests/test_t08_data.py`, `cdk/tests/test_t05_app.py`, and `cdk/tests/test_t05_guard.py`.
- Ran `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests` → **265 passed, 10 skipped, 424 subtests passed**.
- Ran `python3 infra/platform/tools/render.py --check && python3 infra/platform/tools/check_literals.py` → **OK**.
- Searched for an automated mutation-testing harness; none found in the repository.
- No production or test code was changed during the review.

## Findings

### T11-T01 — Two planned trail-bucket breach fixtures are missing (Medium)

- **Evidence**: The Phase 10 manifest lists the `TrailBucketTest` breach fixtures as: another trail, no owner ACL, the whole bucket, **no account**, the ACL check on `*`, a third allow. The actual `test_t10_ops.py::TrailBucketTest.test_the_check_finds_each_breach` implements only four fixtures: another trail, no owner ACL, the whole bucket, and a third allow.
- **Issue**: The missing fixtures cover the independent-review findings IR01 (`aws:SourceAccount` missing from the CloudTrail statements) and IR05 (`AWSCloudTrailAclCheck` resource not validated). Without them, the tests do not guard against regressions on those two points.
- **Recommendation**: If IR01 and IR05 are accepted, add the two fixtures and extend `trail_bucket_violations` to check them. If they are rejected, update the test manifest to remove the planned fixtures so the manifest matches the code.
- **Confidence**: High.

### T11-T02 — Manifest claims 10 tests in `test_t10_ops.py`, the file has 9 (Info)

- **Evidence**: The manifest says `cdk/tests/test_t10_ops.py` (10 tests). Counting test methods: `TopicTest` 2, `AlarmsTest` 1, `BudgetTest` 2, `TrailTest` 1, `TrailBucketTest` 2, `OutputsTest` 1 = 9.
- **Issue**: The discrepancy is small but makes the manifest an unreliable map of the suite.
- **Recommendation**: Update the manifest to "9 tests" or add the missing test (e.g., a `TopicTest` for `DisplayName`, or one of the missing breach fixtures from T11-T01).
- **Confidence**: High.

### T11-T03 — No automated mutation-testing harness backs the "23 rows, all killed" claim (Info)

- **Evidence**: The manifest states "Mutation rows: 23, all killed". A search for `mutation`, `mutmut`, or `mutate` in `infra/platform` returns no results.
- **Issue**: The claim cannot be reproduced or enforced by CI. It may have been a manual fault-injection exercise, but the repository does not preserve the script or the evidence.
- **Recommendation**: Either commit the mutation script and a log of the killed rows, or rephrase the manifest entry as a manual fault-injection checklist.
- **Confidence**: Medium.

### T11-T04 — The budget's `GREATER_THAN` semantics are asserted but not questioned (Low)

- **Evidence**: `BudgetTest.test_prod_has_the_r38_budget_to_the_topic` asserts `ComparisonOperator: "GREATER_THAN"` for the 100% threshold. R38 and the README say "at 80% and 100%".
- **Issue**: The test does not verify whether "at 100%" is intended to mean strictly greater than 100% or greater than or equal to 100%. This leaves IR02 unresolved at the test level.
- **Recommendation**: Add a comment in the test linking to the IR02 decision, or add a test that documents the chosen semantics (e.g., a config/schema test that rejects `GREATER_THAN_OR_EQUAL_TO_THRESHOLD` if that is the frozen decision).
- **Confidence**: Low.

### T11-T05 — `CostFilters` absence is checked by substring, not by structure (Low)

- **Evidence**: `BudgetTest.test_rehearsal_has_none_because_prod_s_budget_counts_the_whole_account` asserts `self.assertNotIn("CostFilters", str(harness.template("prod", "ops")))`.
- **Issue**: A `CostFilters` key appearing anywhere in the template string (including in metadata or a description) would make the test fail, while a properly namespaced `CostFilters` under another resource would not be detected as a budget cost filter.
- **Recommendation**: Parse the `AWS::Budgets::Budget` resource and assert `"CostFilters" not in b["Properties"]`.
- **Confidence**: Low.

## Covered items (no findings)

| Item | How it is tested |
|---|---|
| OQ-T10-1 (owner) | `TopicTest.test_one_named_topic_with_no_subscribers_yet` verifies no subscriptions in any stack |
| D03 (topic unencrypted, TLS-only publishers) | `TopicTest.test_only_budgets_and_this_account_s_alarms_may_publish_and_only_over_tls` |
| D04 (six status-check alarms) | `AlarmsTest.test_two_status_check_alarms_per_node_to_the_topic` |
| R38 (budget and four notifications) | `BudgetTest.test_prod_has_the_r38_budget_to_the_topic` |
| Account-wide budget only in prod | `BudgetTest.test_rehearsal_has_none_because_prod_s_budget_counts_the_whole_account` |
| OQ-T01-2 / D05 (multi-region trail with validation) | `TrailTest.test_one_multi_region_management_trail_with_validation_into_the_data_stack_s_bucket` |
| D06 (trail bucket statements) | `TrailBucketTest.test_the_bucket_allows_exactly_the_one_trail` |
| D06 fault injection | `TrailBucketTest.test_the_check_finds_each_breach` (4 of 6 planned fixtures) |
| D10 (plain topic output) | `OutputsTest.test_the_topic_arn_is_a_plain_output` |
| IR03 (cloudtrail lifecycle) | `ObjectLockTest.test_locked_objects_move_to_glacier_ir_after_the_config_days_and_nothing_else_has_a_lifecycle` |
| D07 (replacement-guard classifications) | `ClassifiedTest` |
| Cross-stack exports | `ExportsTest` |
| No shell stacks after T10 | `ShellTest.test_no_platform_stack_is_a_shell_any_more` |
| T05 order-robust reference test | `StacksTest.test_an_implicit_reference_outside_the_order_fails_synth` updated for T10 |
| CLI synth with cdk-nag | `EntryPointTest.test_synthesizes_each_environment` and full pytest run |

## Disposition summary

| ID | Severity | Disposition | Owner |
|---|---|---|---|
| T11-T01 | Medium | Add missing fixtures or update manifest | Tests / implementation |
| T11-T02 | Info | Update manifest count | Test manifest |
| T11-T03 | Info | Add harness or rephrase claim | Test manifest |
| T11-T04 | Low | Document IR02 decision in tests | Tests |
| T11-T05 | Low | Strengthen assertion | Tests |

## Sources

- `.ai/prompts/infra/T10/artifacts/10-test-generation.md`
- `infra/platform/cdk/tests/test_t10_ops.py`
- `infra/platform/cdk/tests/test_t08_data.py`
- `infra/platform/cdk/tests/test_t05_app.py`
- `infra/platform/cdk/tests/test_t05_guard.py`
- `infra/platform/cdk/stacks/ops.py`
- `infra/platform/cdk/stacks/data.py`
- `infra/platform/tools/tests/test_t02_tools.py`
