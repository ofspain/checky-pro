# infra · T01 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

| Gap | Verdict | Change |
|---|---|---|
| T01 cross-AZ assumption untested | **Accepted** | `test_cross_az_is_billed_on_both_sides_at_the_regional_rate` pins 2 × regional until the bill replaces it |
| T02 typed-twice only for `nodes` | **Accepted** | every config-derived key, as subtests |
| T03 default `--config` | **Accepted** | `test_reads_config_prod_by_default` |
| T04 spec table drift | **Accepted** | the record's table must equal the model's output; design §4d's totals must equal the model's rounded totals |
| T05 malformed CSV | **Accepted** | truncated fixture (three preamble lines, nothing else) fails with "0 rows" |
| T06 magic numbers | **Accepted** | expected values computed from the loaded inputs and the card |
| T07 `--json` with the blocker | **Accepted** | exit 2, JSON still printed, BLOCKER on stderr |
| T08 full backoff | **Accepted** | 2, 4, 8 for four attempts |

Each new test was proven able to fail (scratch copy, `python3 -B`, clean control before and after): one side of
cross-AZ only, linear backoff, the default config pointed at rehearsal, no blocker, an input changed without the
record, and design §4d's total changed. All six rows were killed. The first run of these rows had a non-clean
control (the copy lacked `.github/`); I rebuilt the copy and reran every row.

## Traceability

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Task: prices for every §4d row from the AWS Price List | Yes | `infra/platform/tools/prices.py:130` (`measure`), `:91` (`latest_version`), `:81` (retries); `drills/2026-12-26-t01-rates.json` (23 rates, 10 offers) | `MeasureTest`, `RateCardTest`, `LatestVersionTest`, `RetryTest` | — | public bulk files, not the API endpoint (needs no credentials; same data) |
| Task: correct the §4d table | Yes | `spec/infra/design.md:244` | `test_the_spec_table_total_matches_the_model` | quantities partly estimated, labelled (T27) | — |
| Task: ADR "Production on self-managed Kubernetes" (L1) | Yes | `docs/adr/0005-production-on-self-managed-kubernetes.md:27` (options with measured EKS and Fargate rates) | n/a (document) | — | — |
| Task: rewrite `infra/README.md`, `ARCHITECTURE.md` §3.1, §5, §8 | Yes, plus §2 (OQ-T01-1 a) and §10 (D10) | `ARCHITECTURE.md:18, 73, 145, 250, 285`; `infra/README.md:3` | n/a | — | two §4 cells corrected (AC4) |
| R38 ceiling | Yes | `infra/platform/tools/cost_model.py:194` (blocker) | blocker tests (text and JSON) | — | — |
| R51 growth model, Glacier IR at 90 days, monthly re-measure | Yes | `cost_model.py:89`; record "Growth model (R51)" | Glacier and reads tests | the re-measure is a procedure (record), first run in T27 | — |
| R35 no value typed twice | Yes | `cost_model.py:42` (`merge`) | typed-twice subtests | — | — |
| agents.md: measure, cite the source | Yes | SKU and version per rate; WAL, scrape, image sizes measured | `RateCardTest` | — | — |

## Principal-engineer answers

1. **Complete?** Yes: every item of task 1, the frozen D01–D15 amendments, and the accepted phase-8 and
   phase-11 findings.
2. **Every acceptance criterion?** AC1–AC6 are met. AC2's quantities are honestly labelled *estimate* where they
   are not measured.
3. **LOCKED decisions violated?** None. L1 is recorded, and §4d changed only as the task allows.
4. **Remaining risks:**
   - The usage estimates move the total by a few dollars, not tens; T27 measures them.
   - The cross-AZ billing is set by the first bill.
   - CloudTrail's S3 storage is unpriced until T10.

**PASS** — prices measured and reproducible, total USD 239.70 inside the USD 300 ceiling, documents agree with the spec.
