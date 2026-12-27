# infra · T02 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T02 — Layout, config and CI gates |
| **Reviewed** | `.ai/prompts/infra/T02/artifacts/10-test-generation.md`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/policy/kubernetes_test.rego`, `infra/platform/cdk/tests/test_app.py`, `.github/workflows/infra.yml` |
| **Date** | 2026-12-27 |

Review of the T02 test suite against the frozen acceptance criteria. No code changes proposed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: schema validation (missing/extra/wrong type) | `SchemaTest` | Good |
| AC1: Spot rules per environment | `test_production_may_not_use_spot`, `test_rehearsal_may_use_spot` | Good |
| AC2: renderer output shapes and drift | `RenderTest`, `DriftTest` | Good |
| AC3: no duplicate literals in sources | `LiteralsTest` | Good |
| AC6: no secrets in config, email format, blank owner strings | `SchemaTest` | Good |
| AC7: must-fail fixtures (CI) + `ExpectFailTest` | CI fixtures, `ExpectFailTest` | Good |
| AC8: workflow pins | `WorkflowPinsTest` | Good |
| AC9: CDK wiring and cdk-nag can fail | `StubTest`, `NagCanFailTest` | Good |
| D01/D07: renderer mapping, derived gateway rates | `RenderTest` | Good |
| D02: literal check handles comments and generated files | `LiteralsTest` | Good |
| D04: action/image pin enforcement | `WorkflowPinsTest` | Good |
| D08: schema closed to unknown env files | `test_a_yaml_file_that_is_not_a_known_environment_is_refused` | Good |
| D11: CDK stub reads rendered context | `StubTest` | Good |
| R06/R07: CPU request and UID-0 policy | `kubernetes_test.rego` | Good |

---

## Gaps

### T2-T01 — No test that CDK `REQUIRED` keys cover the rendered CDK target paths (Low)

- **Why it matters**: `app.py` validates a fixed set of top-level keys, while `render.py` decides which deeper paths are emitted. If `TARGETS["cdk"]` changes and `app.py` is not updated, the CDK job could fail with a less clear error.
- **Suggested test**: Add a test (in `cdk/tests/test_app.py` or `tools/tests/test_t02_tools.py`) that every path in `render.TARGETS["cdk"]` is either present in `app.REQUIRED` or explicitly noted as optional.
- **Evidence**: `infra/platform/cdk/app.py:19-20`, `23-28`; `infra/platform/tools/render.py:35-37`.

### T2-T02 — No test that `x-required-by` owner values are covered by a target (Low)

- **Why it matters**: The schema records which tasks need each owner value, but a null owner value is only refused if a target actually emits it. A task could add an owner key to its target and forget to update `TARGETS`.
- **Suggested test**: For each owner key in the schema, assert that at least one target in `render.TARGETS` references it, or document the mechanism that will ensure this in T08/T10/T18/T22/T23.
- **Evidence**: `infra/platform/config/schema.json:484-564`; `infra/platform/tools/render.py:34-39`.

### T2-T03 — No pytest for the Flux ConfigMap consumer convention (Low)

- **Why it matters**: The renderer encodes non-string values as JSON strings. A consumer could misread a key. There is a header comment and `config/README.md`, but no test proves the encoding round-trips correctly.
- **Suggested test**: Add a test that renders a config with sample list/object values, then parses every ConfigMap value back to its original type.
- **Evidence**: `infra/platform/tools/render.py:148-158`; `infra/platform/config/README.md:16-21`.

### T2-T04 — No test that the kind job's server-side dry-run rejects the invalid fixture (Low)

- **Why it matters**: This is covered only by a CI must-fail fixture. If the fixture or the `kind` job step changes, the failure reason may drift.
- **Suggested test**: Where possible, add a pytest that uses `kind` locally to apply the invalid fixture and asserts the API server rejects it. Mark it as optional/skipped if kind is unavailable.
- **Evidence**: `.github/workflows/infra.yml:148-150`; `infra/platform/tools/tests/fixtures/k8s/invalid-schema.yaml`.

### T2-T05 — No test for the Molecule "no scenarios" case (Low)

- **Why it matters**: The ansible job finds all `molecule/*/molecule.yml` files and loops. Currently there are no real role scenarios, so the loop is empty. A regression could cause the job to fail when no scenarios exist.
- **Suggested test**: Add a small unit test or CI check that the scenario-finding command returns success (even if empty) and the loop handles it.
- **Evidence**: `.github/workflows/infra.yml:75-82`; `infra/platform/ansible/playbooks/ping.yml`.

### T2-T06 — No test that `check_literals.py` scans the real source tree for newly added literals (Low)

- **Why it matters**: `test_the_real_tree_is_clean` runs against the current tree. If a future PR adds a new `LITERAL_EXACT` path but forgets to regenerate the literal registry, the test will still pass until someone runs `render.py` and commits the new registry.
- **Suggested test**: Add a test that runs `render.py`, then `check_literals.py`, and fails if any new literal is found in source files. This is essentially what CI does, but having it in pytest makes it local.
- **Evidence**: `infra/platform/tools/tests/test_t02_tools.py:260-261`; `infra/platform/tools/render.py:43-44`.

### T2-T07 — No test that the workflow path filters include `tools/ci-versions.env` (Low)

- **Why it matters**: The `.github/workflows/infra.yml` paths filter does include `infra/platform/**`, which covers the file, but the dependency is implicit.
- **Suggested test**: Add a test parsing `infra.yml` and asserting that `tools/ci-versions.env` (or `infra/platform/tools/ci-versions.env`) is in the `paths` list.
- **Evidence**: `.github/workflows/infra.yml:9-12`.

### T2-T08 — No test for the `gitleaks.toml` allowlist risk (Low)

- **Why it matters**: The gitleaks allowlist permits any `sha256:[0-9a-f]{64}` string. A secret in that exact shape would pass.
- **Suggested test**: Add a unit test (or extend the canary) that demonstrates a random 64-hex string after `sha256:` is not flagged, and document the convention.
- **Evidence**: `infra/platform/tools/gitleaks.toml:13-16`.

### T2-T09 — No test that generated Ansible vars can be loaded by Ansible (Low)

- **Why it matters**: The renderer flattens nested keys to variable names. A key that produces an invalid Ansible variable name would only be caught at runtime.
- **Suggested test**: Add a test that loads the generated `group_vars/all.yml` with PyYAML and asserts every top-level key is a valid Ansible identifier.
- **Evidence**: `infra/platform/tools/render.py:123-127`, `139-143`.

### T2-T10 — No test that the CDK context file is syntactically valid JSON (Low)

- **Why it matters**: The renderer writes JSON with `json.dumps`. A subtle bug (e.g., non-ASCII characters) could produce invalid JSON.
- **Suggested test**: Add a test that loads every generated `context.<env>.json` with `json.load`.
- **Evidence**: `infra/platform/tools/render.py:135-137`; `infra/platform/cdk/tests/test_app.py:26-30`.

---

## Open Questions

None of the gaps violate a LOCKED decision or `agents.md`. The implementation is strong for an empty skeleton. The most important additions are tests that keep the CDK `REQUIRED` map and the renderer `TARGETS` map in sync as the platform grows.
