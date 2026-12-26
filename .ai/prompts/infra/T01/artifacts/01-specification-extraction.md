# infra · T01 · Phase 1 — Specification Extraction

## Business Rules

- **R38** — budget alerts at 80/100% of USD 300; the table is what that ceiling is judged against.
- **R51** — a storage growth model per bucket and volume exists (T01) and is re-measured monthly; Object Lock objects
  move to Glacier Instant Retrieval after 90 days; the forecast includes storage.

## Locked Decisions

- **L1** — self-managed upstream Kubernetes; amends `ARCHITECTURE.md` §8 and `infra/README.md`; **T01 rewrites
  both to point here.** L3 targets (30 min, 5 min, USD 300). L5 (no NAT, S3 gateway endpoint, no interface
  endpoints). L9 (Cloudflare Tunnel → NGF, amended by S1). L7 (CNPG, Strimzi). L13 (SSM, not Secrets Manager).
- design §4d banner: "not for budget decisions until T01 re-measures it".
- agents.md: measure before writing; say which source.

## Files involved

- Modify: `spec/infra/design.md` §4d (the table; remove the PRELIMINARY banner only if every row is measured),
  `ARCHITECTURE.md` §3.1, §5, §8, `infra/README.md`.
- Create: `docs/adr/0005-production-on-self-managed-kubernetes.md`, `infra/platform/tools/prices.py` (reads the
  offer files), `infra/platform/drills/2026-12-26-t01-prices.md` (its output), the growth-model section (in the
  drill record or design §4d).

## Dependencies

- The public bulk offer files (no credentials). Python 3 standard library (streaming JSON is not in it; the 448 MB
  file is parsed by a bounded approach — see the brief).

## Acceptance Criteria

- **AC1 (§4d)** every cost row is either measured from an offer file (SKU and rate cited) or explicitly marked as
  an estimate with the reason (e.g. data-transfer volume is a guess; its rate is measured).
- **AC2 (L1)** ADR-0005 records the decision, the rejected options (EKS, k3s, ECS, single instance) with measured
  reasons, and links the spec.
- **AC3 (L1)** `ARCHITECTURE.md` §3.1, §5, §8 describe the production platform and point to `spec/infra/`; nothing
  in them contradicts the spec. `infra/README.md` likewise, keeping its database-layout section.
- **AC4 (R51)** the growth model's structure and today's measured sizes recorded; its monthly re-measure assigned.
- **AC5** the total re-checked against USD 300 with the headroom stated.

## Tests required

- The price script's output is reproducible (rerun gives the same numbers on the same offer version, which the
  record names).

## Open Questions

- **OQ-T01-1:** `ARCHITECTURE.md` §2's topology diagram contradicts the spec too (EKS, MSK, CloudFront) and T01 does
  not list it. Recommendation **(a)**: update the diagram in T01 — same contradiction, same file; (b) leave it.
