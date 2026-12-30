# infra · T22 · Phase 2 — Task Implementation Brief

## Task

T22, the workloads.

## Purpose

Run the six workloads in production with their migrations, identities, secrets and network flows (R29–R33).

## Scope

**In:** for auth, crypto, payment and notification, and for frontend and landing (namespace `web`):
- a ServiceAccount (its role);
- a ConfigMap from config;
- ExternalSecrets;
- a migration Job and its ordering;
- a Deployment (probes, resources, strategy, spread);
- a Service, a PDB and a CNP (§4c);
- the apps layers;
- the values the apps need, rendered;
- the missing CDK outputs;
- the secret generation;
- a kind `apps` stage.

**Out:**
- the gateway and its routes (T19: it creates namespace `gateway`);
- metrics scraping (task 23);
- R32's load test (T27);
- every service code change beyond L19.

## Business rules

- R29, R30, R31, R32 (structure only; the load test is [L]), R33.
- Also: R16, R18, R19, R21, R22, R35.

## Locked decisions

L8, L13, L14, L17, L19.

## Dependencies

T20 and T21's Secrets; `roles_<svc>`; `EcrRegistry`; the KMS keys and buckets; owner Q6 (hostnames, email) and Q9
(RPC providers); the CI image digests.

## Inputs

- the code's settings (00 §2);
- the migrations in `services/<svc>/src/main/resources/db/migration`;
- §4c flows and FQDNs;
- §4e memory.

## Outputs

- `gitops/apps/<workload>/`;
- the apps layers;
- `apps-values` (rendered);
- the generated migration ConfigMaps and Jobs;
- the outputs;
- the tool changes.

## State changes

- **SSM:** auth's JWT key and kid, and three OAuth client secrets (written once).
- **CDK:** four new outputs. No resource changes.

## Files to create

`gitops/apps/{auth,crypto,payment,notification,web}/`, the apps layers, `tools/images-pin.py`, and
`tools/tests/test_t22_*`.

## Files to modify

Config and schema, `render.py`, `inventory.py`, `cdk/stacks/{security,data}.py` with their tests,
`platform-passwords.py`, the kind script, CI, and the README.

## Files NOT to modify

`services/**` (L19); the T20 and T21 manifests, except to name the new consumers if needed.

## Acceptance criteria

AC1–AC8 as in 01.

## Required tests

**kind `apps` stage:**
- payment's and auth's migration Jobs complete before their Deployments;
- each becomes Ready on its real Secrets;
- auth with JWT keys, as `auth_app`;
- a broken migration leaves the old Deployment serving.

**Static:**
- each Deployment sets every setting the code requires without a usable default;
- the CNPs equal §4c;
- the R30 fields;
- digests.

**Lint.**

## Constraints

- No secret in git; images by digest; restricted (read-only root, `/tmp` emptyDir).
- Memory from §4e; the Java heap explicit (`-Xmx`).
- The apps cannot render or deploy before Q6, Q9 and the first CI push. The layers below must keep rendering.

## Open questions

OQ1–OQ6 (01). The recommendations are in phase 3.
