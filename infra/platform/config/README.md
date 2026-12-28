# Configuration

One file per environment, `prod.yaml` and `rehearsal.yaml`, validated by `schema.json` (spec/infra R35, L16).
Every configurable value of the platform lives here once; CDK, Ansible and Flux read rendered copies.

## Changing a value

An environment is a file whose name is in the schema's `environment.name` enum; any other `.yaml` here is refused.

1. Edit `<env>.yaml`, keeping the comment that names the value's source (a spec clause, a drill record, the owner).
2. Run `python3 infra/platform/tools/render.py`.
3. Commit the config and the generated files together. CI's `render --check` fails if they disagree.

Never edit a file under a `generated/` directory; it is overwritten.

## Rendered targets

| Target | File | Shape |
|---|---|---|
| CDK | `cdk/generated/context.<env>.json` | nested, as in the config |
| Ansible | `ansible/generated/<env>/group_vars/all.yml` | flat: `<section>_<key>_<subkey>` |
| Flux | `gitops/clusters/<env>/generated/platform-values.yaml` | ConfigMap `flux-system/platform-values`, same flat names, values as strings (for `postBuild.substituteFrom`) |
| Checker | `tools/generated/config-literals.<env>.json` | the version and digest strings `check_literals.py` refuses in hand-written sources |

Which config paths each target emits is `TARGETS` in `tools/render.py`. Derived values are computed there, never
typed: each gateway limit's per-copy rate is the intended rate divided by `edge.gateway_copies` (R26), rounded
down and at least 1, so the copies together never allow more than intended (11 a minute on two copies is 5 each).

In the Flux ConfigMap every value is a string: numbers and booleans as their JSON text (`'60'`, `'false'`), lists
and objects as JSON (`'[80, 100]'`). A consumer of a list or object key parses it; a plain substitution of
`${budget_alert_percentages}` gives the JSON text.

## Adding a key (schema change)

The schema is closed at every level (`additionalProperties: false`), so a typo or an unknown key fails.
1. Add the key to `schema.json` with its type and bounds (spec floors are schema minimums, e.g. R9's 30 days).
2. Add the value to every `<env>.yaml`.
3. If a layer reads it, add its path to `TARGETS` in `tools/render.py`; a test checks every target path is declared.

## Owner values not yet given

The keys under `owner` are `null` until the owner gives them (spec/infra design §4b: Q6, Q7, Q9, Q10). Each one
names the tasks that need it (`x-required-by`). When a task adds an owner key to a target, that target refuses to
render while the value is null, so the build fails loudly rather than shipping a placeholder.

## Secrets

No field holds a secret. A secret is stored in SSM Parameter Store, and config holds only the parameter's name, in
a key ending `_ssm_parameter` (pattern `^/[a-z0-9/_-]+$`). CI's secret scan (gitleaks, `tools/gitleaks.toml`) also
refuses keys, tokens, private keys and email addresses anywhere under `infra/platform/`.

## Environments

`rehearsal.yaml` has production's shape. It differs where L18 allows: its name, its tags, its VPC range and its
Object Lock mode (governance, 1 day). It runs on demand like production: `nodes.spot_allowed` is false in both,
because AWS refuses stop and termination protection on Spot (L18 amended 2026-12-28). During an upgrade rehearsal its versions may lead
production's.
