# infra · T01 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T01 — Re-measure and record |
| **Reviewed** | `.ai/prompts/infra/T01/artifacts/10-test-generation.md`, `infra/platform/tools/tests/test_prices_and_cost_model.py`, `infra/platform/tools/prices.py`, `infra/platform/tools/cost_model.py` |
| **Date** | 2026-12-27 |

Review of the T01 test suite against the frozen acceptance criteria. No code changes proposed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: rate card reproducible, one row per rate | `MeasureTest`, `RateCardTest` | Good |
| AC2: cost model arithmetic, ceiling blocker | `CostModelTest` | Good |
| AC6: latest version resolution (both layouts) | `LatestVersionTest` | Good |
| R04: retry on transient network errors | `RetryTest` | Good |
| R05 / R35: platform quantities from config, no duplication | `test_platform_quantities_come_from_config`, `test_a_quantity_typed_in_both_places_is_refused` | Good |
| R02: S3 reads / Glacier IR retrieval priced | `test_glacier_reads_are_priced_only_once_objects_are_there` | Good |
| R09: JSON output for T10 | `test_json_output_carries_lines_totals_and_forecast` | Good |
| R51: Glacier IR transition after 90 days | `test_locked_objects_move_to_glacier_ir_only_after_90_days` | Good |
| D03: Savings Plan rate used correctly | `test_savings_plan_replaces_only_the_compute_rate` | Good |
| D15: ceiling exceeded is a blocker | `test_a_total_over_the_ceiling_is_a_blocker_not_a_smaller_table` | Good |

---

## Gaps

### T1-T01 — The cross-AZ rate assumption has no test (Medium)

- **Why it matters**: `cost_model.py:86` still uses `2 * max(dt.regional.gb, dt.xaz_out.gb + dt.xaz_in.gb)`. The Phase 8 review flagged that this may double-count cross-AZ charges. There is no test documenting or guarding this assumption.
- **Suggested test**: Add a test that asserts the effective cross-AZ rate used by the model and, if possible, a comment or input flag capturing the "both sides charged" assumption. When the first AWS bill arrives, turn the assumption into a measured value with a regression test.
- **Evidence**: `infra/platform/tools/cost_model.py:85-86`; `infra/platform/drills/2026-12-26-t01-prates.md:56-59`.

### T1-T02 — Duplicate detection is only exercised for `nodes` (Low)

- **Why it matters**: `merge()` refuses any key present in both the inputs file and config-derived quantities. The only test uses `nodes`; other derived keys (`gp3_gb`, `postgres_standbys`, `base_backups_retained`, `backup_retention_days`, `etcd_snapshots_retained`) are not covered.
- **Suggested test**: Parameterize the duplicate test over every config-derived key, or at least over `gp3_gb` and `etcd_snapshots_retained`.
- **Evidence**: `infra/platform/tools/cost_model.py:42-50`; `infra/platform/tools/tests/test_prices_and_cost_model.py:135-140`.

### T1-T03 — No test that `cost_model` reads `config/prod.yaml` by default (Low)

- **Why it matters**: The default `--config` path is hard-coded to `config/prod.yaml`. A refactor could break the default path, and only tests that pass `--config` explicitly would still pass.
- **Suggested test**: Add a test invoking `cost_model.main(["--rates", RATES, "--inputs", INPUTS])` (no `--config`) and asserting it succeeds.
- **Evidence**: `infra/platform/tools/cost_model.py:25`, `172-179`; `infra/platform/tools/tests/test_prices_and_cost_model.py:196-198`.

### T1-T04 — No test that the design.md table matches the model output (Low)

- **Why it matters**: `spec/infra/design.md` §4d is hand-maintained. If the model output changes, the spec table can drift.
- **Suggested test**: Add a doc-drift test that runs the model with `--json` and checks that the totals and key line items match the design.md table (or add a CI check that regenerates the table snippet).
- **Evidence**: `spec/infra/design.md:253-267`; `infra/platform/tools/cost_model.py:160-169`.

### T1-T05 — No negative test for a malformed CSV (Low)

- **Why it matters**: `prices.py` parses multi-GB CSVs. A truncated or corrupt file could produce misleading results.
- **Suggested test**: Add a fixture with fewer than 5 preamble lines or a mismatched header and assert `measure()` fails cleanly.
- **Evidence**: `infra/platform/tools/prices.py:119-127`.

### T1-T06 — The Glacier-reads test is fragile to input changes (Low)

- **Why it matters**: `test_glacier_reads_are_priced_only_once_objects_are_there` hard-codes `50000 * 4e-07` and `1 * 0.03 + 1000 * 1e-05`. If `s3_gets` or `gir_retrieval_gb` change, the test must be updated.
- **Suggested test**: Compute the expected value from the loaded inputs rather than magic numbers, so the test validates the formula, not the current assumptions.
- **Evidence**: `infra/platform/tools/tests/test_prices_and_cost_model.py:142-146`; `infra/platform/drills/2026-12-26-t01-cost-inputs.json`.

### T1-T07 — No test for `--json` combined with ceiling blocker (Low)

- **Why it matters**: T10 may consume JSON output and still need the exit-2 behavior.
- **Suggested test**: Assert that `cost_model.main(["--json", ...])` returns 2 and the JSON is still emitted when the ceiling is exceeded.
- **Evidence**: `infra/platform/tools/cost_model.py:188-196`.

### T1-T08 — No test that retry sleeps use exponential backoff (Low)

- **Why it matters**: The retry test checks the success and failure paths but only asserts sleeps `[2, 4]`.
- **Suggested test**: Assert the full backoff sequence for the configured number of attempts.
- **Evidence**: `infra/platform/tools/tests/test_prices_and_cost_model.py:60-77`.

---

## Open Questions

None of the gaps violate a LOCKED decision or `agents.md`. The highest-value addition is a regression test for the cross-AZ rate assumption (T1-T01), because it is the largest remaining unmeasured cost assumption.
