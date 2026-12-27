# infra · T01 · Phase 10 — Test Manifest

Suite: `python3 -m pytest infra/platform/tools/tests/test_prices_and_cost_model.py`, 20 tests at phase 10 (27 after phase 11), all pass.
[L] items: none (T01 is measurement and documents); the measurements are in `drills/2026-12-26-t01-prices.md`.

| Test | Verifies |
|---|---|
| `LatestVersionTest.test_offer_layout`, `test_savings_plan_layout` | AC6, R03: today's version resolved from both real index layouts |
| `RetryTest.test_a_transient_error_is_retried_then_succeeds`, `test_gives_up_after_the_last_attempt` | R04 |
| `MeasureTest.test_one_matching_row_gives_its_rate_sku_and_version` | AC1: rate, SKU, offer, version per rate |
| `MeasureTest.test_a_filter_matching_nothing_fails`, `test_a_filter_matching_two_rows_fails` | AC1: exactly one row or no rate |
| `RateCardTest.test_the_committed_card_has_every_rate_from_the_pinned_versions` | AC1, AC6: the card is reproducible from the named versions |
| `CostModelTest.test_every_quantity_has_a_basis_and_a_reason` | AC2: every quantity labelled |
| `test_platform_quantities_come_from_config`, `test_a_quantity_typed_in_both_places_is_refused` | R35, R05 |
| `test_compute_is_nodes_times_hours_times_the_measured_rate`, `test_total_is_the_sum_of_lines` | AC2 arithmetic |
| `test_savings_plan_replaces_only_the_compute_rate` | AC1/D03 |
| `test_cross_az_by_hand` | D13 |
| `test_locked_objects_move_to_glacier_ir_only_after_90_days` | R51 |
| `test_glacier_reads_are_priced_only_once_objects_are_there` | R02 |
| `test_json_output_carries_lines_totals_and_forecast` | R09 |
| `test_a_total_over_the_ceiling_is_a_blocker_not_a_smaller_table` | AC2/D15, R38 |
| `test_the_committed_inputs_fit_the_ceiling` | AC5 |

**Each guard removed once (scratch copies, `python3 -B`, clean control before and after):** phase 6, four rows
(two-row match, Glacier move, blocker, replication count), all killed. Phase 9, four rows (Glacier reads, retry,
typed-twice), all killed (`R05-no-exact` belongs to T02).
