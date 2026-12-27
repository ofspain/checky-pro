# infra · T01 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T01 — Re-measure and record |
| **Reviewed** | `infra/platform/tools/prices.py`, `infra/platform/tools/cost_model.py`, `infra/platform/drills/2026-12-26-t01-*`, `docs/adr/0005-production-on-self-managed-kubernetes.md`, `spec/infra/design.md` §4d, `infra/README.md`, `ARCHITECTURE.md` §8 |
| **Date** | 2026-12-27 |

Fresh adversarial review of the completed T01 implementation. No code changes proposed.

---

## Findings

### T1-R01 — Cross-AZ transfer may be double-counted (Medium)

- **Issue**: `cost_model.py:52` computes the cross-AZ rate as `2 * max(dt.regional.gb, dt.xaz_out.gb + dt.xaz_in.gb)`. The measured file shows `dt.xaz_out` and `dt.xaz_in` at USD 0.00 and `dt.regional.gb` at USD 0.01, so the model uses USD 0.02 per GB. AWS normally charges only for outbound cross-AZ traffic; if inbound is free, the correct rate is USD 0.01.
- **Evidence**: `infra/platform/drills/2026-12-26-t01-rates.json:27-58`; `infra/platform/tools/cost_model.py:52`; `infra/platform/drills/2026-12-26-t01-prices.md:56-59`.
- **Impact**: At 134 GB/month, the model may overstate cost by ~USD 1.34 (about 2% of the USD 60 headroom). This is small but should not be hidden.
- **Recommendation**: Document the "both sides charged" assumption explicitly in the drill record and in a comment in `cost_model.py`. After the first AWS bill, update the model to the measured rate.
- **Confidence**: Medium.

### T1-R02 — S3 GET requests and Glacier IR retrievals are not priced (Medium)

- **Issue**: The cost model includes S3 Standard and Glacier IR storage, PUT requests and lifecycle transitions, but omits GET requests (`s3.standard.get_request`, `s3.gir.get_request`) and Glacier IR retrieval (`s3.gir.retrieval_gb`). Serving receipts and observations will generate both.
- **Evidence**: `infra/platform/tools/cost_model.py:86-87`; `infra/platform/drills/2026-12-26-t01-rates.json:159-191`; `infra/platform/drills/2026-12-26-t01-cost-inputs.json:125-129`.
- **Impact**: Launch-month estimate is slightly low. At modest read volume this is pennies, but the omission makes the model incomplete for R51.
- **Recommendation**: Add `s3_gets` and `gir_retrieval_gb` inputs to `2026-12-26-t01-cost-inputs.json` and include them in `month_lines`. Estimate from expected receipt/observation read volume and document the basis.
- **Confidence**: Medium.

### T1-R03 — The `--latest` re-measure path has no automated test (Medium)

- **Issue**: `prices.py --latest` resolves today's offer versions from AWS's `region_index.json`. It is the path the monthly re-measure uses, yet the test suite only exercises the pinned path and a static CSV fixture.
- **Evidence**: `infra/platform/tools/prices.py:77-86`; `infra/platform/tools/tests/test_prices_and_cost_model.py:48-56`; self-review SR1.
- **Impact**: If AWS changes the layout of the EC2 or Savings Plans index, the monthly re-measure will break without warning.
- **Recommendation**: Add recorded `region_index.json` fixtures for both offer layouts and test that `latest_version()` returns the expected version string. Mark the test as non-network.
- **Confidence**: High.

### T1-R04 — `prices.py` has no retry on transient network failures (Medium)

- **Issue**: `fetch()` uses a single `urllib.request.urlopen(..., timeout=600)` call with no retry. The EC2 offer file is ~280 MB; a transient error aborts the whole run.
- **Evidence**: `infra/platform/tools/prices.py:89-96`.
- **Impact**: The monthly re-measure job may fail spuriously and require manual rerun.
- **Recommendation**: Add a small retry loop (e.g., 3 attempts with exponential backoff) for HTTP errors and timeouts. Document the retry behavior in the script's docstring.
- **Confidence**: Medium.

### T1-R05 — Spec quantities are still duplicated in the cost inputs file (Medium)

- **Issue**: `2026-12-26-t01-cost-inputs.json` contains `nodes`, `gp3_gb`, retention days and other values that are now in `infra/platform/config/<env>.yaml` (T02). This violates R35's "no value typed twice" and creates a maintenance hazard.
- **Evidence**: `infra/platform/drills/2026-12-26-t01-cost-inputs.json:5-24`; `infra/platform/config/prod.yaml:17-55`.
- **Impact**: A change to node count or volume size in config must be manually mirrored in the cost inputs file; otherwise the monthly forecast drifts from the real platform.
- **Recommendation**: Have the next cost re-measure read spec quantities from `config/prod.yaml` and keep only usage estimates (`s3_puts`, `emails`, etc.) in the inputs file. Add a CI check that the two files agree on shared keys.
- **Confidence**: High.

### T1-R06 — `infra/README.md` still says "Postgres 13 or later" while the spec pins Postgres 18 (Low)

- **Issue**: The README's database-layout section predates the S2 choice of `ghcr.io/cloudnative-pg/postgresql:18-minimal-trixie`. It could mislead someone into thinking the version is unset.
- **Evidence**: `infra/README.md:22`; `infra/platform/config/prod.yaml:75-76`.
- **Recommendation**: Change the README to say "Postgres as pinned in `infra/platform/config/<env>.yaml`" and reference the S2 drill record.
- **Confidence**: Low.

### T1-R07 — `ARCHITECTURE.md` §8 drops CloudTrail/GuardDuty/Security Hub without recording the decision (Low)

- **Issue**: The superseded `ARCHITECTURE.md` §8 listed CloudTrail, GuardDuty and Security Hub. The rewritten §8 notes they "are not in the platform spec yet" but neither the ADR nor `design.md` explains why or when they would be added.
- **Evidence**: `ARCHITECTURE.md:265`; `docs/adr/0005-production-on-self-managed-kubernetes.md:37-54`.
- **Recommendation**: Add a note to ADR-0005 or design.md that these services are deferred because of the USD 300 ceiling and should be revisited after the Savings Plan is purchased or the budget grows.
- **Confidence**: Low.

### T1-R08 — The Fargate cost comparison in ADR-0005 uses optimistic task sizes (Low)

- **Issue**: The ADR's ECS-on-Fargate option sizes Java services at 0.5 vCPU/1 GB. The local stack's idle memory alone is 547–702 MiB, and production will run with explicit heap plus non-heap overhead. 1 GB per Java task is tight.
- **Evidence**: `docs/adr/0005-production-on-self-managed-kubernetes.md:33`; `spec/infra/package.md:42-43`.
- **Impact**: If challenged, the Fargate comparison could look understated. It does not affect the chosen option.
- **Recommendation**: Add a footnote that the Fargate sizing is a minimum; realistic Java tasks would need more memory, pushing the option further over the ceiling.
- **Confidence**: Low.

### T1-R09 — The cost model has no machine-readable output (Low)

- **Issue**: `cost_model.py` prints a Markdown table and a comma-separated forecast string. T10 will need the forecast for budget alerts and reporting.
- **Evidence**: `infra/platform/tools/cost_model.py:118-127`.
- **Recommendation**: Add a `--json` flag that emits the lines, total, savings-plan total, forecast and cross-AZ GB as JSON. T10 can then consume the file directly.
- **Confidence**: Low.

### T1-R10 — The design.md cost table merges S3 and KMS lines, hiding the measured detail (Low)

- **Issue**: `spec/infra/design.md:259-260` shows single rows for S3 and KMS, even though the model measures multiple sub-components (Standard storage, Glacier IR, requests, keys, symmetric and asymmetric requests).
- **Evidence**: `spec/infra/design.md:259-260`; `infra/platform/drills/2026-12-26-t01-prices.md:75-94`.
- **Impact**: A reader of the spec cannot see the breakdown without opening the drill record.
- **Recommendation**: Add a footnote or a small "see detail" link from the design.md table to the drill record's line-item table.
- **Confidence**: Low.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The main residual risk is that the model is only as good as its quantity assumptions, and several quantities (cross-AZ rate, S3 reads/retrievals, spec quantities duplicated in T01) need to converge with T02/T23/T27 before the monthly re-measure is fully automated.
