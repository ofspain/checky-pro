# infra · T02 · Phase 13 — PR Preparation

**Commit title:** `infra(T02): config schema, renderer and the infra CI gates`

**Commit message:**
```
Create infra/platform's layout, one schema-validated config file per environment, a renderer that writes
the CDK context, Ansible vars and a Flux ConfigMap from it, and .github/workflows/infra.yml running every
static check in spec/infra §8 with SHA-pinned actions and digest-pinned tools. Each check also runs on a
fixture that must fail for a stated reason.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `.github/workflows/infra.yml`
- `infra/platform/config/*`
- `infra/platform/tools/`: `render.py`, `check_literals.py`, `check_workflow_pins.py`, `replacement_guard.py`, `expect_fail.sh`, `make_secret_canary.py`, `gitleaks.toml`, `ci-versions.env`, `requirements-ci.txt`, plus its tests, fixtures and `generated/`
- `infra/platform/cdk/*`
- `infra/platform/ansible/*`
- `infra/platform/policy/*`
- `infra/platform/gitops/` READMEs and `generated/`
- READMEs for `cloudflare/` and `runbooks/`

**Summary:**
- Kubernetes 1.37.4; kind runs the same minor.
- Owner values stay null until given, and a target refuses to render a null or blank value.
- `render --check` catches drift.
- The literal check keeps versions, digests, the instance type and the region out of hand-written sources.

**Testing performed:**
- 45 T02 tool tests (plus subtests), 7 CDK tests and 10 rego tests.
- Every CI job's steps run locally with the pinned tools; the kind job twice, on throwaway clusters that were deleted afterwards.
- 19 mutation rows (13 in phase 6, 5 in phase 9, 1 in phase 11), all killed, with clean controls.
- actionlint and shellcheck clean; gitleaks clean.

**Specification references:**
- Task 2.
- R35, R39, R30 (per-workload part).
- L16, L18; design §6, §8.
- Frozen D01–D15, the phase-8 findings, and OQ-T02-1/-2/-3.

First GitHub run happens on the PR (the workflow triggers on pull requests and `main`); a red job there is a T02
defect to fix before merge.
