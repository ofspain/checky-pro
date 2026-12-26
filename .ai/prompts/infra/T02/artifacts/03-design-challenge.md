# infra · T02 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T02 — Layout, config and CI gates |
| **Target** | `.ai/prompts/infra/T02/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-26 |

Adversarial review of the T02 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T2-D01 — A single config file must serve three different consumers without becoming a grab bag (Medium)

- **Evidence**: TIB outputs renderer writing `ansible/group_vars/<env>.yml`, `cdk/cdk.context.<env>.json` and `gitops/clusters/<env>/generated/`. `spec/infra/design.md:86-88` (L16) says one file is read by CDK, Ansible and a generator; R35 forbids duplication.
- **Issue**: CDK likes nested objects, Ansible likes flat vars, Flux likes Helm values / ConfigMap data. Without a documented canonical shape and explicit mapping, the renderer will either duplicate translation logic or produce lossy output.
- **Recommended brief amendment**: Define the canonical config shape (e.g., top-level `cluster`, `network`, `storage`, `edge`, `data`, `versions`, `tags`, `owner_values`) and the exact rules the renderer uses to flatten to Ansible and to nest into CDK context. Add an AC that the renderer test asserts these mappings for a sample value from every section.
- **Confidence**: High.

### T2-D02 — AC3's "no value typed twice" check is underspecified and hard to enforce (High)

- **Evidence**: Phase 1 AC3 says a CI check fails if a config value is typed as a literal in a rendered-target directory. TIB required tests include drift detection. `spec/infra/design.md:86-88` (L16) says nothing is typed twice.
- **Issue**: Values are transformed in rendered files (`8Gi` → `8192`, booleans to strings, digests stay exact). A naïve grep will miss transformed duplicates and false-positive on common strings. Generated files will contain config values by design, so the check must scan source directories, not outputs.
- **Recommended brief amendment**: Scope the check to source directories (`cdk/`, `ansible/`, `gitops/`, `cloudflare/`, `tools/` except renderer). Have the renderer emit a `config-literals.json` registry of canonical forms for each leaf value. The CI check compares source files against that registry. Start with versions/digests and R26 limits, and document that generated files are exempt.
- **Confidence**: High.

### T2-D03 — Static checks on an empty skeleton may fail or pass vacuously (Medium)

- **Evidence**: `spec/infra/package.md:132-141` lists CDK pytest, cdk-nag, replacement guard, ansible-lint, Molecule, kubeconform, kube-linter, conftest, kind reconcile, `nginx -t` and Cloudflare plan. TIB scope is an empty skeleton.
- **Issue**: `cdk synth` with no stacks produces nothing for cdk-nag to evaluate; `kubeconform` on an empty directory may error; `ansible-lint` on empty roles may fail; a kind reconcile with no manifests proves nothing.
- **Recommended brief amendment**: Define empty-state behavior for each job: CDK synthesizes a minimal `Platform` stack (tags only) so cdk-nag and assertion tests have a target; kubeconform/conftest run on `policy/tests/negative-fixture.yaml`; ansible-lint runs on a stub playbook/inventory; kind creates a cluster and exits success; nginx/Cloudflare run negative fixtures. Each job must still demonstrate it can fail.
- **Confidence**: High.

### T2-D04 — CI tool and GitHub Action version pins are required but have no home (Medium)

- **Evidence**: TIB constraint: "Every tool and action pinned (actions by commit SHA)". Phase 0 unknowns note no tool versions are pinned anywhere. Current `.github/workflows/ci.yml` uses `@v4`.
- **Issue**: Pins will be scattered across `infra.yml` and hard to audit. The untouched `ci.yml` will remain unpinned, so the repo will have two standards.
- **Recommended brief amendment**: Create `infra/platform/tools/ci-versions.env` (or `.github/versions.env`) listing action SHAs and tool versions (kubeconform, kube-linter, conftest, ansible-lint, cdk-nag, kind). `infra.yml` reads it. Add a CI check that every `uses:` in `.github/workflows/infra.yml` matches a SHA in that file. Note the `ci.yml` inconsistency as a follow-up.
- **Confidence**: Medium.

### T2-D05 — Per-target required-key mapping for null owner values is not designed (Medium)

- **Evidence**: OQ-T02-1 recommends `null` for Q6/Q7/Q9/Q10. Phase 1 AC2/AC5 require the renderer to refuse a target that needs a null value. `spec/infra/tasks.md` maps those values to T08/T10/T18/T22/T23/T27.
- **Issue**: The renderer needs to know which config keys each target requires. Hard-coding that map in `render.py` couples later tasks to the renderer and makes it easy to miss a required key when a target is added.
- **Recommended brief amendment**: Put the per-target required-key lists in the config file itself, e.g. under `_render_targets.cdk.required`, `_render_targets.ansible.required`, etc. The renderer validates only the target it is rendering. This keeps the mapping in one place and makes missing owner values fail loudly where they matter.
- **Confidence**: Medium.

### T2-D06 — YAML source-citation comments may be lost by the renderer (Low)

- **Evidence**: TIB constraint: "Measured values cite their drill record in a YAML comment." Phase 1 AC5 requires S1/S2 measured values in `prod.yaml` with source cited.
- **Issue**: If `render.py` uses plain PyYAML and ever round-trips the config file, comments disappear. Even read-only loading does not preserve them for re-emission.
- **Recommended brief amendment**: Prohibit the renderer from rewriting the config file; use `ruamel.yaml` if any round-trip is needed. Additionally, store source metadata in a `_meta.source` field or schema description so it is machine-readable. The drill record should also cite sources.
- **Confidence**: Medium.

### T2-D07 — Committing rendered files creates diff noise and merge-conflict risk (Medium)

- **Evidence**: OQ-T02-2 recommends committing rendered files with `render --check`.
- **Issue**: Generated files in git produce large diffs on every config change and can cause merge conflicts if two branches edit the same config. Developers may also edit rendered files directly by mistake.
- **Recommended brief amendment**: Add a "generated — do not edit" header to every rendered file. Run `render --check` in CI and optionally as a pre-commit hook. Document the workflow: edit config, run `render`, commit both. Consider splitting generated files into a separate directory pattern so reviewers can filter diffs.
- **Confidence**: Medium.

### T2-D08 — Schema evolution for later tasks is not addressed (Medium)

- **Evidence**: T02 creates the schema before T05–T27 add resources. R35 says every configurable value comes from config.
- **Issue**: If the schema is strict (`additionalProperties: false` everywhere), every new task must update schema and config. If it is permissive, typos and unknown keys slip through.
- **Recommended brief amendment**: Allow new top-level sections only by schema change (strict top-level), but allow nested objects to grow with explicit `additionalProperties: false` at each level. Add a CI check that every config key read by the renderer or templates is declared in the schema. Document the schema-change process in `config/README.md`.
- **Confidence**: Medium.

### T2-D09 — The kind reconcile job needs a Kubernetes version pinned to the production target (Medium)

- **Evidence**: `spec/infra/design.md:5-10` (L1) says pin the Kubernetes minor in config. Phase 0 unknowns note the kind reconcile is wired empty. `spec/infra/package.md:139` lists kind reconcile as a CI gate.
- **Issue**: If CI uses the default kind node image, manifests may later be applied to a different Kubernetes minor than production, masking version-specific incompatibilities.
- **Recommended brief amendment**: Add `versions.kubernetes` and `versions.kind` to the config. The kind job uses `kindest/node:v<versions.kubernetes>`. Record the node image digest in the drill record. Compatibility with L9–L14 is checked elsewhere (T05/T17).
- **Confidence**: Medium.

### T2-D10 — The schema can prevent secret fields but not accidental secret values (Medium)

- **Evidence**: Phase 1 AC6 says the schema has no field for a secret value; secrets are SSM parameter names. `spec/infra/agents.md` forbids committing secrets.
- **Issue**: A value that looks like a token or private key can still be typed into a string field (e.g., `cloudflare_api_token: <value>`). JSON Schema cannot reliably detect high-entropy values without pattern matching.
- **Recommended brief amendment**: Add naming and validation conventions: SSM fields must be named `*_ssm_parameter` and match `^/[a-z0-9/-]+$`. Add a CI secret-scan step that rejects high-entropy strings, known AWS keys (`AKIA...`), PEM blocks, JWTs and personal email addresses in the config file.
- **Confidence**: Medium.

### T2-D11 — CDK context files will be produced before the CDK app exists (Low)

- **Evidence**: TIB outputs include `cdk/cdk.context.<env>.json`; T05 creates the CDK app.
- **Issue**: Without a stub app, the context files are unvalidated and may use keys that the later app does not expect, leading to rework.
- **Recommended brief amendment**: Include a minimal `cdk/app.py` stub in T02 that reads the context, validates expected keys and synthesizes an empty stack. This proves the renderer → context → CDK wiring works on day one.
- **Confidence**: Low.

### T2-D12 — Path filter for the new `infra.yml` should include the workflow itself (Low)

- **Evidence**: TIB says `infra.yml` is path-filtered on `infra/platform/**`. Current `.github/workflows/ci.yml:31` uses `infra: ['infra/**']`.
- **Issue**: Changes to `.github/workflows/infra.yml` are under `.github`, not `infra/platform/**`, so the workflow may not run on its own PR unless triggered manually.
- **Recommended brief amendment**: Set the path filter to `infra/platform/**` and `.github/workflows/infra.yml`. Document that `infra/README.md` and `ARCHITECTURE.md` are static docs not gated by `infra.yml`.
- **Confidence**: Low.

### T2-D13 — The negative-fixture strategy for kube-linter/conftest needs a real manifest (Low)

- **Evidence**: `spec/infra/package.md:138` lists kube-linter and conftest. TIB outputs include `policy/tests/` and negative fixtures.
- **Issue**: On an empty skeleton these tools have nothing to evaluate; a negative fixture is needed to prove the gate can fail.
- **Recommended brief amendment**: Create `policy/tests/fixtures/bad-deployment.yaml` that violates a rule (no limits, no probes, `runAsNonRoot` false). The CI job runs the check against the fixture and asserts it fails. Update the fixture as more rules are added.
- **Confidence**: Low.

### T2-D14 — Molecule on empty roles is undefined (Low)

- **Evidence**: TIB scope excludes role content, but `spec/infra/package.md:137` expects Molecule scenarios per role.
- **Issue**: Running Molecule on a directory with only a README may fail or produce no useful signal.
- **Recommended brief amendment**: Wire Molecule to run only for roles that contain a `molecule/` directory. T02 creates a single `ansible/molecule/default` stub that imports no roles (or a dummy `verify.yml`). Add an ansible-lint negative fixture for the wiring check. Document that each role gains its own scenario when it is filled (T12–T16).
- **Confidence**: Low.

### T2-D15 — The renderer should treat environment-specific overrides explicitly (Low)

- **Evidence**: `spec/infra/design.md:94-96` (L18) says `rehearsal.yaml` has the same shape, Spot allowed. TIB creates `prod.yaml` and `rehearsal.yaml`.
- **Issue**: Without a clear override model, rehearsal may silently inherit production values that should differ (e.g., retention, alert destinations).
- **Recommended brief amendment**: Add an `environment` field and environment-specific flags (`spot_allowed`, `instance_lifecycle`). Use the same schema for both files; the renderer can ignore inapplicable values, and schema conditionals can enforce required differences.
- **Confidence**: Low.

---

## Open Questions

None of the findings conflict with a LOCKED decision or `agents.md`. The main design tension is between a strict single-source-of-truth config and the practical need to let later tasks extend it. The brief should be explicit about: (1) the canonical config shape and renderer mapping, (2) how AC3 scans source files for duplicate literals, and (3) how each static check behaves when its layer is still empty.

---

## Sources

- `.ai/prompts/infra/T02/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T02/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T02/artifacts/02-task-implementation-brief.md`
- `spec/infra/design.md`
- `spec/infra/requirements.md`
- `spec/infra/agents.md`
- `spec/infra/package.md`
- `spec/infra/tasks.md`
- `.github/workflows/ci.yml`
