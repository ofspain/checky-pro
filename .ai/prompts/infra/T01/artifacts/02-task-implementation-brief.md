# infra · T01 · Phase 2 — Task Implementation Brief

**Task** — T1, Re-measure and record.

**Purpose** — Replace the preliminary cost table with measured prices, record the platform decision as an ADR, and
make the architecture documents agree with `spec/infra/`.

**Scope** — In: prices for every §4d row from AWS's public bulk offer files; ADR-0005; `ARCHITECTURE.md` §3.1, §5,
§8 (and §2 if OQ-T01-1 is (a)); `infra/README.md`; the growth model's first version. Out: any AWS resource, any
credentials, the config file (T02), budgets (T10).

**Business Rules** — R38 (ceiling), R51 (growth model).

**Locked Decisions** — L1, L3, L5, L7, L9 (as amended), L13; agents.md "measure, say which source".

**Dependencies** — Public offer files (no account); Python 3.

**Inputs** — design §4d rows and their quantities (3 × m7g.large, 230 GB gp3, 3 public IPv4, ~250 GB inter-AZ,
~100 GB S3, 3 KMS keys, small ECR/SES/CloudWatch/SSM); region eu-west-1; Linux, on-demand, shared tenancy.

**Outputs** — `infra/platform/tools/prices.py`; `infra/platform/drills/2026-12-26-t01-prices.md` (offer versions,
SKUs, rates, the computed table, the growth model); the corrected §4d; ADR-0005; the rewritten sections.

**State Changes** — None (documents only).

**Files to Create** — `docs/adr/0005-production-on-self-managed-kubernetes.md`, `infra/platform/tools/prices.py`,
the drill record.

**Files to Modify** — `spec/infra/design.md` (§4d only), `ARCHITECTURE.md` (§3.1, §5, §8; §2 per OQ-T01-1),
`infra/README.md`.

**Files NOT to Modify** — any other spec section, `infra/deploy/**`, `infra/local/**`, `services/**`.

**Acceptance Criteria** — AC1–AC5 (extraction).

**Required Tests** — `prices.py` rerun reproduces the record's numbers for the named offer versions.

**Constraints** — The 448 MB EC2 file must not be held whole in memory: `prices.py` streams it and keeps only the
products matching the filters (instance type, EBS gp3, public IPv4, inter-AZ transfer). Downloads go to the
scratchpad, not the repo. No credentials. A row that cannot be measured stays marked as an estimate — the banner
is removed only if every rate is measured.

**Open Questions** — OQ-T01-1 (§2 diagram): recommendation (a).
