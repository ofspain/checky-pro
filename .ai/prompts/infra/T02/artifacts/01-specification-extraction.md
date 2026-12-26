# infra · T02 · Phase 1 — Specification Extraction

## Business Rules

- **R35** — every configurable value (instance type, volume sizes, replica counts, resource requests, retention,
  rate limits, alert thresholds, versions) comes from `infra/platform/config/<env>.yaml`, schema-validated; no
  value duplicated across layers.
- **R39** — every AWS resource tagged `project`, `environment`, `owner-stack` (the tag values come from config).

## Locked Decisions

- **L16** — one file per environment, validated by a JSON Schema in CI, read by CDK, Ansible (as vars) and a
  generator that writes Flux ConfigMap/values overlays; nothing typed twice.
- **L18** — production always on; `rehearsal.yaml` has the same shape (Spot allowed).
- design §6 — the directory map; §8 — the static checks (CDK pytest + cdk-nag + replacement guard; ansible-lint +
  Molecule; kubeconform strict + kube-linter + conftest; kind reconcile; `nginx -t`; Cloudflare plan).
- agents.md — pin versions in the config file; no secret in the repo; measure before writing.

## Files involved

- Create: the §6 directories (with a README each saying which task fills it), `config/schema.json`,
  `config/prod.yaml`, `config/rehearsal.yaml`, `tools/render.py` (+ tests), `.github/workflows/infra.yml`.
- Modify: none outside `infra/platform/` and `.github/workflows/`.

## Acceptance Criteria

- **AC1** both env files validate against the schema; a file with a missing, extra or wrongly typed key fails.
- **AC2** the renderer writes, from one env file, the Ansible vars, the CDK context and the Flux values overlay;
  `render --check` fails CI when a committed rendered file differs from a fresh render (drift).
- **AC3** no value appears in two places: a CI check fails if a value that exists in config is typed as a
  literal in a rendered-target directory (scoped: versions/digests and the R26 limits to start).
- **AC4** `infra.yml` runs every §8 static check on the empty skeleton and is green; each check is shown to fail
  on a seeded bad input (one negative fixture per check).
- **AC5** the S1/S2 measured values are in `prod.yaml` with their source cited; owner values still to be given
  are represented explicitly, not guessed.
- **AC6** no secret in config: the schema has no field for a secret value (secrets are SSM parameter **names**).

## Tests required

- pytest for the renderer and schema (positive + negative fixtures); each CI check's negative fixture.

## Open Questions

- **OQ-T02-1** Owner values not yet given (Q6/Q7/Q9/Q10): (a) the schema allows `null` for exactly those keys,
  and the renderer refuses to render a target that needs a null value (T08/T10/T18/T22/T23/T27 then fail loudly);
  (b) placeholder strings. Recommendation **(a)** — a placeholder can ship.
- **OQ-T02-2** Rendered files: (a) committed, with `render --check` in CI; (b) rendered only at deploy time.
  Recommendation **(a)** — reviewers see the effect of a config change in the diff, and Flux reads Git.
