# infra · T02 · Phase 2 — Task Implementation Brief

**Task** — T2, Layout, config and CI gates.

**Purpose** — Give every later task one schema-validated config file per environment, a renderer that feeds CDK,
Ansible and Flux from it, the §6 layout, and CI that runs every §8 static check from day one.

**Scope** — In: §6 directories (READMEs naming the filling task), `config/schema.json`, `prod.yaml`,
`rehearsal.yaml`, `tools/render.py` + tests, `.github/workflows/infra.yml` with each §8 static check wired and a
negative fixture per check. Out: any stack, role, manifest or Cloudflare setting (T05–T23); live checks; the
`kind` reconcile's content (wired, empty until T17).

**Business Rules** — R35 (one file, schema, no duplication); R39 (tag values from config).

**Locked Decisions** — L16, L18; design §6, §8; agents.md (pins in config, no secrets, measure).

**Dependencies** — Python 3 (jsonschema, PyYAML), pinned CI tools; S1/S2 drill records for measured values.

**Inputs** — design §4b–§4e values; S1/S2 pins and limits; owner values Q6/Q7/Q9/Q10 (absent).

**Outputs** — the layout; schema + two env files; renderer writing `ansible/group_vars/<env>.yml`,
`cdk/cdk.context.<env>.json` and `gitops/clusters/<env>/generated/`; `infra.yml`.

**State Changes** — None (repository only).

**Files to Create** — as Outputs, plus `tools/tests/`, `policy/` stub rule set with one rule, negative fixtures
under `tools/tests/fixtures/` and `policy/tests/`.

**Files to Modify** — none (`ci.yml` untouched; `infra.yml` is separate and path-filtered on `infra/platform/**`).

**Files NOT to Modify** — `spec/**`, `infra/deploy/**` (and never read `infra/deploy/secrets/`), `infra/local/**`,
`services/**`, `infra/platform/spikes/**`, `infra/platform/drills/**`.

**Acceptance Criteria** — AC1–AC6 (extraction).

**Required Tests** — renderer/schema pytest (valid, missing key, extra key, wrong type, null owner value refused
by a target that needs it, drift detected); one failing fixture per CI check proving it can fail.

**Constraints** — Every tool and action pinned (actions by commit SHA). No secret values anywhere: secrets are SSM
parameter names. No value typed twice: rendered files carry a "generated — do not edit" header and are checked by
`render --check`. Measured values cite their drill record in a YAML comment. Owner values not yet given stay
`null` (OQ-T02-1), never guessed. The CI job must not need AWS credentials.

**Open Questions** — OQ-T02-1 (null for owner values; recommend a), OQ-T02-2 (commit rendered files; recommend a).
No blockers.
