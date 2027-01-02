# infra · T22 · Phase 13 — PR Preparation

Phase 12 is **PASS**.

**Title:** `infra(T22): the workloads: each service's Deployment, migration Job ordered before it, secrets from SSM, default-deny flows; frontend and landing`

**Commit message:**

```
infra(T22): the workloads, with migrations ordered before each rollout

Each service gets a Deployment sized from config (memory = limit, -Xmx only),
a Service, a ServiceAccount with its role, ExternalSecrets from SSM, a PDB,
host and zone spread, and the CiliumNetworkPolicies of design 4c. Its Flyway
migrations run as a Job in a layer of their own, which the service's layer
waits for, so a failed migration holds the rollout while the old copies serve.
Auth's after-migrate grants auth_app the tables but not Flyway's history.
crypto ships suspended until the owner's providers and token allowlist.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `gitops/apps/{auth,crypto,payment,notification}/`: the workload, the network policies, the secrets, the
  `migrate/` layer and `after-migrate.sql`;
- `gitops/apps/web/`;
- `gitops/clusters/*/` (the layers);
- `config/*.yaml` (`apps:`);
- `tools/images-pin.py`, `tools/platform-passwords.py`;
- `tools/kind-base-layer.sh` (the `apps` stage);
- `tools/tests/test_t22_apps.py`, plus the extensions to `test_t17_outputs`, `cdk/tests/test_t08_data` and
  `test_platform_passwords`;
- `spec/infra/design.md` §4c, `package.md` 0.3.10.

**Summary:**
- Bindings are proved against each service's own properties.
- The `$$` in the migrations survives Flux, because substitution is off.
- The migrate policies live in the migrate layer (K1, the deadlock).
- Auth's egress to the breach check is added, and the spec amended.

**Testing performed:**
- CI run 21: all 12 jobs green, with the `apps` stage's B1–B6 lines as notices.
- tools 200 passed, 9 skipped; cdk 138;
- render `--check`, `check_literals`;
- kubeconform, kube-linter, conftest; shellcheck, actionlint; gitleaks.

**Owner items:**
- FU-T22-1: Q9, the RPC providers.
- FU-T22-2: the token allowlist and its signatures.
- The image digests (task 4's first main run).

**Specification references:** task 22; R18, R19, R21, R29, R30, R31, R32, R33, R35; L17; D01–D12; S1–S12;
IR01–IR06; K1–K5; TR01–TR07.

Branch: this work is on `spec/service-specs-and-ai-framework`, which merges to `main` as one PR; `main` stays
deployable because every apps layer waits for its digests.
