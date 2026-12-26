# infra · T02 · Phase 6 — Implementation Notes

## Result

Every CI job's steps were run locally with the pinned tools (containers by digest, a scratchpad venv with the pinned
Python packages); GitHub Actions itself has not run them yet (first run on push).

| Job | Positive | Negative (must fail, for the stated reason) |
|---|---|---|
| config | `render --check`, `check_literals` 0, pins 0, 49 tool tests | unpinned workflow fixture: 5 findings |
| cdk | 6 tests; `cdk synth` prod + rehearsal with cdk-nag | an unencrypted, non-SSL bucket fails synth (`ValidationFailed`) |
| ansible | ansible-lint production profile passes; Molecule default: converge, idempotence, verify | bad playbook (exit 2, `no-changed-when`); a scenario fails **at idempotence** |
| kubernetes | kubeconform strict (v1.37.0 schemas), kube-linter, conftest (6 rego unit tests) on the good fixture | `notAField` refused; `unset-memory-requirements`; `has no memory limit` |
| kind | v1.37.0 cluster from the config's digest; both generated ConfigMaps pass a server dry run | invalid replicas rejected by the API server |
| nginx | `nginx -t` passes the L11-shaped stream config | `directive invalid value` |
| secrets | gitleaks: no leaks in `infra/platform/` | a canary generated at run time: `aws-access-token`, `private-key`, `email-address` |

Mutation rows (13, on a scratchpad copy, `python3 -B`, clean control before and after): 13/13 killed. Three rows
were invalid on the first try: two anchors I typed from memory matched nothing, and one row changed nothing. All
three were rerun with anchors taken from the file, and the harness now asserts exactly one match and a real change.

## Measured on the way

- Kubernetes 1.38.0 has no patch release yet, so L1 gives **1.37.4**. kind v0.33.0 ships only v1.37.0 for this
  minor, so CI runs the production **minor** (a test fails if they diverge).
- The kind node image digest `a1ed56…` is the multi-arch index (amd64 inside), not a per-architecture manifest.
- **cdk-nag 3.1.0 is not an Aspect any more**: `Aspects.of(app).add(AwsSolutionsChecks())` fails with
  `aspect.visit is not a function`. v3 uses `Validations.of(app).add_plugins(AwsSolutionsChecks(app))`, and any
  finding fails synth. Acknowledgement is `Validations.of(c).acknowledge(id, reason)`.
- `constructs` resolved to 10.8.1 (I had typed 10.4.4 from memory; corrected before use).
- kube-linter's defaults found two real gaps in my "good" fixture (no ServiceAccount, no anti-affinity); the
  fixture was fixed, not the linter.
- gitleaks flagged a public image digest in S1's drill output as an API key. The allowlist covers exactly
  `sha256:<64 hex>`. The canary script builds its PEM header at run time so it is not itself a finding.
- The runner's preinstalled `kubectl` is unpinned. The kind job uses the node's own `kubectl` (pinned by the node
  digest; v1.37.0, kustomize v5.8.1).
- macOS has no `/bin/true` (`/usr/bin/true`): the idempotence fixture first failed at converge, for the wrong
  reason. It now runs `true` from PATH and fails at idempotence.

## Deviations from the frozen brief

1. **No Cloudflare plan job yet.** `cf.py` is T18's; a job with nothing to plan could only pass vacuously.
   T18 adds it, with its negative fixture.
2. **The replacement guard is tested on real `cdk diff --template` output, not wired to a deployed stack.**
   `cdk diff --template <committed deployed template>` needs no credentials. T05 commits the deployed templates
   at each deploy, and the job then runs it on every stack.
3. **D05, other form:** `x-required-by` names the tasks. Enforcement happens when a value is emitted: a target that
   emits a null owner value refuses to render. Refusing now, for targets that do not read the value yet, would
   fail every render.
4. **kubeconform uses `<minor>.0` schemas** (the schema repository publishes v1.37.0; the patch does not change
   the API).

## For the owner (non-blocking)

- **OQ-T02-3:** R26 says the gateway's per-route limits come "from config (design §4c)", but §4c lists routes and
  no numbers. The only limit specified is R25's Cloudflare rule (10 a minute on `POST /api/v1/verifications`). So
  `edge.gateway_limits` is empty and T19 must have values. (a) T19's brief proposes them from measured local
  traffic, and you freeze them there. (b) Give them now. Recommendation **(a)**.
- Follow-up **FU-T02-1:** `ci.yml` (services) still uses tag-pinned actions (`@v4`); `infra.yml` is SHA-pinned.
