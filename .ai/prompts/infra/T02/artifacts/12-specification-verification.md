# infra · T02 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 CDK REQUIRED vs TARGETS | **Rejected: already tested** | `cdk/tests/test_app.py:54` `ContextCoverageTest` (added in phase 9) |
| T02 owner keys covered by a target | **Rejected** | same as phase-8 R02: no target reads an owner value yet, so the test would fail by design |
| T03 ConfigMap round trip | **Accepted** | every value parses back to its config value. The test adds a boolean and a list to the target, because today's Flux paths hold neither, and without them the `str()` mutant survived (measured) |
| T04 kind dry run in pytest | **Rejected** | the kind job is that test, through `expect_fail.sh` with a reason; I ran it twice locally on a v1.37.0 cluster. A pytest needing Docker and kind is a slower copy of it |
| T05 no Molecule scenarios | **Rejected (factual)** | `ansible/molecule/default/` exists, so the loop is never empty |
| T06 stale literal registry | **Rejected: already tested** | the registry is a rendered file; `DriftTest.test_the_committed_files_match_a_fresh_render` fails if it is stale |
| T07 path filter names `ci-versions.env` | **Rejected** | phase-8 R08: the glob covers it |
| T08 digest allowlist test | **Rejected: covered in CI** | the clean scan runs over `drills/2026-12-26-s1-gateway/images.txt`, which holds 20 digests |
| T09 Ansible var names | **Accepted** | every rendered var matches `^[a-z_][a-z0-9_]*$`; a bad key is refused |
| T10 CDK context is valid JSON | **Rejected: already tested** | `RenderTest.test_one_value_per_section…` loads it with `json.loads` |

## Traceability

| Requirement | Implemented? | Evidence | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| Task: create `infra/platform/` (design §6) | Yes | READMEs in config, cdk, ansible (+roles), gitops (+infrastructure, apps), cloudflare, policy, runbooks, tools | layout read in review | — | — |
| Task: `config/schema.json`, `prod.yaml`, `rehearsal.yaml` | Yes | `config/schema.json:17` (owner), `:591` (prod forbids Spot); `config/prod.yaml:9, 61, 78` | `SchemaTest` | owner values Q6/Q7/Q9/Q10 null by design | — |
| Task: config renderer | Yes | `tools/render.py:35` (TARGETS), `:51` (load), `:109` (refuse), `:189` (check) | `RenderTest`, `DriftTest` | — | — |
| Task: `infra.yml` running every §8 static check | Yes, except Cloudflare plan | `.github/workflows/infra.yml:22, 42, 60, 88, 125, 155, 167` | each job's must-fail fixture; all run locally | **not yet run on GitHub** (triggers on PRs and `main`) | Cloudflare plan in T18; replacement guard on real diff output until T05 |
| R35 one file, schema, no duplication | Yes | `tools/check_literals.py:56`; renderer | `LiteralsTest`, `DriftTest` | — | — |
| R39 tags | Yes (values) | `config/prod.yaml:9`; `cdk/stacks/platform_stub.py:12` | `StubTest.test_carries_the_r39_tags` | the aspect over every stack is T05's | — |
| L16 one renderer feeding CDK, Ansible, Flux | Yes | three targets | `RenderTest` | — | — |
| L18 rehearsal same shape, Spot allowed | Yes | schema conditionals | Spot tests | — | — |
| R30 (policy rules it can check per workload) | Partly, as scoped | `policy/kubernetes.rego` | 10 rego tests | PDB and topology spread are cross-resource (T22) | — |
| agents.md: pins, no secrets | Yes | `tools/check_workflow_pins.py:29`, `tools/gitleaks.toml`, `tools/ci-versions.env` | `WorkflowPinsTest`, canary | — | — |

## Principal-engineer answers

1. **Complete?** Yes, for task 2's statement and the frozen amendments. The Cloudflare check waits for T18's
   tool, and the guard waits for T05's deployed templates. Both deviations were stated in phase 6.
2. **Every acceptance criterion?** AC1–AC9 are met locally with the pinned tools.
3. **LOCKED decisions violated?** None.
4. **Remaining risks:** the workflow's first GitHub run (runner image differences); SR2/SR3 accepted residuals.

**PASS** — one schema-validated config per environment, rendered for every layer, and every §8 static check wired
with a fixture proving it can fail.
