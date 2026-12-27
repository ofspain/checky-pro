# infra · T02 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T02 — Layout, config and CI gates |
| **Reviewed** | `infra/platform/config/{schema.json,prod.yaml,rehearsal.yaml}`, `infra/platform/tools/{render.py,check_literals.py,check_workflow_pins.py,gitleaks.toml}`, `.github/workflows/infra.yml`, `infra/platform/cdk/{app.py,tests/test_app.py}`, `infra/platform/policy/kubernetes.rego`, `infra/platform/tools/tests/test_t02_tools.py` |
| **Date** | 2026-12-27 |

Fresh adversarial review of the completed T02 implementation. No code changes proposed.

---

## Findings

### T2-R01 — JSON Schema `format: email` is not enforced by the renderer (Medium)

- **Issue**: `owner.alert_email` declares `"format": "email"`, but `render.py` creates a `Draft202012Validator` without a `FormatChecker`. jsonschema does not validate `format` by default, so a value like `"not-an-email"` would pass schema validation.
- **Evidence**: `infra/platform/config/schema.json:511-522`; `infra/platform/tools/render.py:53`.
- **Impact**: An invalid alert email could be committed and only fail later when AWS Budgets or SES tries to use it.
- **Recommendation**: Either enable `FormatChecker` in `render.py` or replace the `format` assertion with a `pattern` regex. Add a renderer test that an invalid email is refused.
- **Confidence**: High.

### T2-R02 — Owner values required by a target may be forgotten in `TARGETS` (Medium)

- **Issue**: The schema records which tasks need each owner value (`x-required-by`), but `render.py` only refuses nulls for paths explicitly listed in `TARGETS`. When T08/T10/T18/T22/T23 add an owner value to a target, they must remember to add the path to `TARGETS`; otherwise the null passes silently.
- **Evidence**: `infra/platform/config/schema.json:484-564`; `infra/platform/tools/render.py:34-39`.
- **Impact**: A task could render with a null owner value because the renderer never emitted it, leading to a missing value rather than a loud failure.
- **Recommendation**: Add a test that every owner key with `x-required-by` appears in at least one target's `TARGETS` list, or derive `TARGETS` for owner values automatically from `x-required-by`.
- **Confidence**: Medium.

### T2-R03 — Flux ConfigMap values are JSON-encoded strings, which is error-prone for consumers (Medium)

- **Issue**: `render.py` encodes every non-string value as JSON in the ConfigMap data. Consumers of `platform-values` must know which keys are plain strings and which are JSON-encoded lists/objects. A consumer that treats `"[80, 100]"` as a literal string will misconfigure the platform.
- **Evidence**: `infra/platform/tools/render.py:141-142`; self-review SR4.
- **Impact**: Subtle bugs in T17/T19/T22 when ConfigMap values are consumed by Helm or kustomize.
- **Recommendation**: Document the encoding convention clearly in `config/README.md` and in the ConfigMap header, and provide a small helper (e.g., a documented `from_platform_values` pattern) for parsing JSON-encoded keys.
- **Confidence**: Medium.

### T2-R04 — `render.py` mutates the loaded config when deriving gateway limits (Low)

- **Issue**: `subset()` returns the original nested dict objects, not deep copies. The Flux target then assigns `flux["edge"]["gateway_limits"] = derive(cfg)`, which mutates the shared `cfg["edge"]` object. Each env reloads the config, so the practical impact today is limited, but it is a latent cross-target pollution bug.
- **Evidence**: `infra/platform/tools/render.py:83-92`, `108-112`, `137-138`.
- **Impact**: If future code reuses the loaded config across targets, derived values could leak into CDK or Ansible output.
- **Recommendation**: Deep-copy values in `subset()` or before mutation. Add a test that rendering Flux does not change the CDK context produced for the same env.
- **Confidence**: Medium.

### T2-R05 — `check_literals.py` only guards versions and digests, not other config values (Low)

- **Issue**: `LITERAL_PATHS = ["versions"]` means only version strings and digests are checked for duplication. Other config values such as `m7g.large`, `eu-west-1`, `themistra` or volume sizes could be re-typed in source files without detection.
- **Evidence**: `infra/platform/tools/render.py:41-42`; `infra/platform/tools/check_literals.py:19-22`.
- **Impact**: R35 says "no value typed twice", but the check only covers a subset. A developer could hard-code the instance type or region in a manifest.
- **Recommendation**: Expand `LITERAL_PATHS` over time (e.g., `nodes.instance_type`, `aws.region`, `tags.project`) and document why each path is included. Keep the scope narrow at T02 to avoid false positives, but add a TODO or follow-up for T05/T17.
- **Confidence**: Low.

### T2-R06 — Policy does not enforce CPU requests, despite R30 requiring them (Low)

- **Issue**: `policy/kubernetes.rego` checks memory limits/requests, probes and `runAsNonRoot`, but does not check that containers declare CPU requests. R30 requires both CPU and memory requests for every workload.
- **Evidence**: `infra/platform/policy/kubernetes.rego:13-36`; `spec/infra/requirements.md:106-107` (R30).
- **Impact**: A workload manifest could pass all T02 gates while missing CPU requests.
- **Recommendation**: Add a rule denying containers without `resources.requests.cpu`. Keep PDB and topology-spread rules deferred to T22 as already noted.
- **Confidence**: Medium.

### T2-R07 — Policy allows a container to run as root via `runAsUser: 0` (Low)

- **Issue**: The `run_as_non_root` helper passes if the pod-level `runAsNonRoot: true` is set and the container does not explicitly set `runAsNonRoot: false`. It does not reject a container that sets `runAsUser: 0`.
- **Evidence**: `infra/platform/policy/kubernetes.rego:38-43`.
- **Impact**: A manifest can pass the policy while running as UID 0, violating the Pod Security `restricted` profile.
- **Recommendation**: Add a rule denying containers with `securityContext.runAsUser == 0` (or requiring an explicit non-zero `runAsUser`).
- **Confidence**: Low.

### T2-R08 — `infra.yml` does not trigger on changes to `tools/ci-versions.env` (Low)

- **Issue**: The workflow path filter is `["infra/platform/**", ".github/workflows/infra.yml"]`. `tools/ci-versions.env` is under `infra/platform/`, so it is covered by the first glob. However, the comment in `infra.yml` says "Tool pins: infra/platform/tools/ci-versions.env" and the filter does not name it explicitly.
- **Evidence**: `.github/workflows/infra.yml:9-12`; `infra/platform/tools/ci-versions.env:1-3`.
- **Impact**: The glob does match the file, so this is a documentation/clarity issue rather than a bug.
- **Recommendation**: Add `infra/platform/tools/ci-versions.env` to the `paths` list explicitly so future readers see that pin changes run the full gate.
- **Confidence**: Low.

### T2-R09 — The kind job leaves the cluster behind on local reuse (Low)

- **Issue**: The `kind` job creates a cluster named `infra-ci` and does not delete it. GitHub-hosted runners are ephemeral, but on self-hosted runners or local debugging a second run will fail because the cluster already exists.
- **Evidence**: `.github/workflows/infra.yml:139-150`.
- **Impact**: Local reproduction of CI failures is harder; a stale cluster can mask errors.
- **Recommendation**: Add a final step `kind delete cluster --name infra-ci` (or use a trap) and document that the job is designed to be idempotent.
- **Confidence**: Low.

### T2-R10 — `render.py` permits empty strings for owner values (Low)

- **Issue**: `refuse_nulls()` only rejects `None`. An owner value set to `""` is not null and will render, but it is not useful and should fail as loudly as a null.
- **Evidence**: `infra/platform/tools/render.py:102-105`.
- **Impact**: A misconfigured config file could ship with an empty hostname or email.
- **Recommendation**: Treat empty strings as missing for owner values (or for all string values) in `refuse_nulls()`.
- **Confidence**: Low.

### T2-R11 — Gateway per-copy rate uses integer division, which can understate the aggregate limit (Low)

- **Issue**: `derive()` computes `max(1, lim["requests_per_minute"] // copies)`. With an odd intended rate and two copies, the sum of per-copy limits is less than the intended rate (e.g., 11 → 5 + 5 = 10). Cloudflare remains the strict edge limit, but NGF may be unnecessarily restrictive.
- **Evidence**: `infra/platform/tools/render.py:110-112`; `infra/platform/tools/tests/test_t02_tools.py:160-165`.
- **Impact**: Minor; Cloudflare is the user-facing limit. Could affect load testing if NGF is expected to match the intended rate per pod.
- **Recommendation**: Document the flooring behavior in `config/README.md` or round up the remainder so the aggregate matches the intended rate.
- **Confidence**: Low.

### T2-R12 — `render.py` treats any `.yaml` file in `config/` as an environment (Low)

- **Issue**: `envs()` lists every file ending in `.yaml`. If a non-environment file (e.g., a shared base or example) is added to `config/`, the renderer will try to validate it as an environment.
- **Evidence**: `infra/platform/tools/render.py:157-158`.
- **Impact**: Accidental addition of a file could break `render --check`.
- **Recommendation**: Restrict `envs()` to a known list (`prod`, `rehearsal`) or require a manifest file listing environments.
- **Confidence**: Low.

### T2-R13 — The gitleaks allowlist for `sha256:` digests is broad (Low)

- **Issue**: `gitleaks.toml` allowlists any match of `sha256:[0-9a-f]{64}`. By convention these are image digests, but a secret with exactly that shape would pass.
- **Evidence**: `infra/platform/tools/gitleaks.toml:13-16`; self-review SR3.
- **Impact**: Low; the shape is reserved for public content addresses in this repo. Acceptable with the documented convention.
- **Recommendation**: Add a comment in `gitleaks.toml` explaining the convention and the residual risk.
- **Confidence**: Low.

### T2-R14 — CDK stub stack does not validate that context keys are present before use (Low)

- **Issue**: `app.py` has a `REQUIRED` map that checks a fixed set of top-level keys, but it does not check the deeper paths that `render.py` emits (e.g., `data.postgres.volume_gb`). If the renderer stops emitting a path, the CDK app may fail later with a KeyError rather than a clear message.
- **Evidence**: `infra/platform/cdk/app.py:19-20`, `23-28`.
- **Impact**: A renderer change could produce a confusing failure in the CDK job.
- **Recommendation**: Keep the required-key list in sync with `render.py` `TARGETS["cdk"]` through a shared data file or a test that asserts `REQUIRED` covers all CDK target paths.
- **Confidence**: Low.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The implementation is solid for an empty skeleton. The main residual risks are (1) format validation and owner-value enforcement in the renderer, (2) the JSON-string ConfigMap convention for Flux consumers, and (3) expanding the policy to cover CPU requests before workloads are added in T22.
