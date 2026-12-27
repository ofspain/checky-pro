# infra · T01 · Phase 13 — PR Preparation

**Commit title:** `infra(T01): measure the cost table, record ADR-0005, align the architecture docs`

**Commit message:**
```
Measure every rate behind spec/infra §4d from AWS's public price-list files and replace the preliminary
table with a reproducible rate card and cost model. Record the self-managed Kubernetes decision as ADR-0005
and rewrite ARCHITECTURE.md (§2, §3.1, §5, §8, §10) and infra/README.md to match spec/infra.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `infra/platform/tools/prices.py`
- `infra/platform/tools/cost_model.py`
- `infra/platform/tools/tests/test_prices_and_cost_model.py`
- fixtures: `awskms-sample.csv`, `truncated-offer.csv`, `region-index-*.json`
- `infra/platform/drills/2026-12-26-t01-{prices.md,rates.json,cost-inputs.json}`
- `docs/adr/0005-production-on-self-managed-kubernetes.md`
- `ARCHITECTURE.md`, `infra/README.md`
- `spec/infra/design.md` §4d, plus `tasks.md` T10 and `package.md` v0.3.3 (OQ-T01-2)

**Summary:**
- USD 239.70 a month on demand and 191.52 with a 1-year Compute Savings Plan, against the USD 300 ceiling (headroom 60.30).
- Every rate is measured with its offer version and SKU. Quantities are labelled config, spec, measured or estimate.
- A total over the ceiling exits 2 for the owner.
- EKS would cost 312.70.

**Testing performed:**
- 27 tests (plus subtests).
- 13 mutation rows (4 in phase 6, 3 in phase 9, 6 in phase 11), all killed, with clean controls.
- The model run against the pinned rate card.

**Specification references:**
- Task 1.
- R38, R51, R35.
- L1, as cited in the header.
- Frozen D01–D15, the phase-8 findings, and OQ-T01-1/-2.

Merge: this branch (`spec/service-specs-and-ai-framework`) carries the whole infra pipeline; it merges into `main`
by PR, as the other services did. `main` stays deployable: nothing here is deployed.
