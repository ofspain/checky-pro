# infra · T01 · Phase 5 — Implementation Plan

Traces to the frozen brief (04): AC1–AC6, Kimi D01–D15 as amended.

## Files to create

| File | Purpose | AC |
|---|---|---|
| `infra/platform/tools/prices.py` | stream each eu-west-1 bulk CSV, match each rate to exactly one row, write the rate card | AC1, AC6 (D02, D03, D12) |
| `infra/platform/tools/cost_model.py` | named quantities with basis × rates → monthly lines, Savings Plan total, 12-month forecast; exit 2 above the ceiling | AC2, AC6 (D01, D04–D08, D13, D15) |
| `infra/platform/tools/tests/test_prices_and_cost_model.py` + `fixtures/awskms-sample.csv` | stdlib unittest (pytest is not installed; pytest collects these too) | AC6 |
| `infra/platform/drills/2026-12-26-t01-rates.json` | the rate card (output) | AC1 |
| `infra/platform/drills/2026-12-26-t01-cost-inputs.json` | quantities with basis and reason | AC2 |
| `infra/platform/drills/2026-12-26-t01-prices.md` | the record: card, findings, table, growth model, monthly re-measure | AC1, AC2, AC5 |
| `docs/adr/0005-production-on-self-managed-kubernetes.md` | D09 structure | AC3 |

## Files to modify

`spec/infra/design.md` §4d only (AC5); `ARCHITECTURE.md` §2, §3.1, §5, §8, §10 (AC4, D10, OQ-T01-1 a);
`infra/README.md` (AC4).

## Public functions

- `prices.measure(path, filters) -> dict[id, rate]` — raises `SystemExit` on 0 or >1 matches.
- `prices.main(argv)`; `prices.latest_version(offer)`; `prices.fetch(offer, version, cache)`.
- `cost_model.cross_az_gb(inputs)`, `cost_model.month_lines(rates, inputs, month)`, `cost_model.model(...)`,
  `cost_model.render(model)`, `cost_model.main(argv)`.

## Tests

Match exactly one / zero / two rows; committed card equals the pinned versions and covers every rate id; every
quantity has a basis and reason; compute line by hand; total = sum of lines; Savings Plan changes only compute;
cross-AZ by hand; Glacier IR only after 90 days; over-ceiling exits 2 with BLOCKER; committed inputs fit.

## Execution order

1. Locate every offer file and row by hand (resolve versions, confirm one row each). 2. `prices.py`, run against
the downloads. 3. Measure the quantities that can be measured locally (scrape sizes, image sizes, WAL compression,
log volume). 4. `cost_model.py` + inputs. 5. Tests, then a mutation check on copies. 6. Record. 7. ADR (EKS and
Fargate rates from their offer files). 8. ARCHITECTURE.md, README, §4d. 9. Secret/email scan.
