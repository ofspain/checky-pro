# infra · T02 · Phase 0 — Repository Understanding

## What exists (measured 2026-12-26)

- `infra/platform/` holds only `spikes/` (s1-gateway, s2-data) and `drills/`. None of design §6's other directories
  exist (`config/`, `cdk/`, `ansible/`, `gitops/`, `cloudflare/`, `policy/`, `runbooks/`, `tools/`).
- `.github/workflows/` has one file, `ci.yml`: a `dorny/paths-filter` job whose filter already defines
  `infra: ['infra/**']`, but **no job consumes that output** — nothing checks infra today.
- `infra/deploy/` (the demo stack, CDK + Ansible) and `infra/local/` (Docker stack) are separate and out of
  scope (agents.md: `infra/deploy/secrets/` is never read).

## Values already measured (to seed the config, not to retype)

- S1 (`drills/2026-12-26-s1-gateway.md`): NGF 2.9.2 controller and data-plane digests; rate/burst/body/timeout
  values from R26; data-plane copies 2.
- S2 (`drills/2026-12-26-s2-data.md`, `spikes/s2-data/versions.env`): CNPG 1.31.0, Barman Cloud plugin v0.16.0,
  cert-manager v1.22.0, Strimzi 1.4.0, Kafka 4.3.2 (image digest), PostgreSQL 18 image digest; `archive_timeout`
  60 s; CNPG operator limits 1 CPU / 512 Mi.
- Owner (design §4b): eu-west-1, three m7g.large, 30 min / 5 min / USD 300, full-loss 2 h. Still to be given:
  Q6 hostnames + email domain, Q7 alert address + webhook, Q9 RPC providers, Q10 peak.

## Patterns

- Spring config stays flat `application.properties`; services receive values as env vars (L16).
- The spikes keep pins in a flat `versions.env`; T02 replaces that with the schema-validated YAML.

## Unknowns

- Whether CI can run a `kind` cluster within GitHub's runner limits for the "Flux tree applied" check — §8 lists
  it, but on an empty skeleton there is no tree yet; T02 wires the job, T17 gives it content.
- Which tool versions CI uses (kubeconform, kube-linter, conftest, ansible-lint, cdk-nag): none pinned anywhere yet.
