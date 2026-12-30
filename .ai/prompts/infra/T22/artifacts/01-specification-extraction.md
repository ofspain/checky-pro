# infra · T22 · Phase 1 — Specification Extraction

## Business rules

- **R29:** each service's Flyway migration runs as a Job before its new Deployment rolls out; a failed migration
  stops the rollout with the old copies serving. [K][L]
- **R30:** every workload has CPU and memory requests, memory limit = request, liveness and readiness probes on
  the actuator groups, a PDB, and a topology spread across zones. [S]
- **R31:** auth, crypto, payment ×2 on different nodes; notification ×1 (FU-INFRA-1); frontend ×2. [S][L]
- **R32:** rolling updates one at a time (readiness, `preStop` delay, graceful shutdown); zero 5xx under T27's
  load. [L]
- **R33:** auth starts only with configured JWT keys; two copies' tokens are accepted by the other copy and every
  resource server. [L]
- **Also:** R16 (each workload's own role), R18 (§4c flows only), R19 (restricted), R21 (no secret in git), R22
  (images by digest), R35 (config), L8, L13, L17 (§4e memory), L19 (only the listed service changes).

## Locked decisions

L8, L13, L14, L17, L19.

## Files

- **New:** `gitops/apps/<workload>/` for auth, crypto, payment, notification, frontend, landing; the apps layers.
- **Modified:** config, schema, render; `tools/inventory.py` (outputs); possibly CDK outputs; the kind script; CI.

## Dependencies

- T20's `pg-<svc>-{owner,app}` and T21's `kafka-<svc>` / `kafka-ca` Secrets in each namespace;
- the IAM roles (T9, `roles_<svc>`);
- the ECR registry (`EcrRegistry` output);
- the KMS keys and buckets (T7, T8).

## Acceptance criteria

- **AC1** (R29): per service, a migration Job as `<svc>_owner` ordered before the Deployment; a failed Job leaves
  the old Deployment serving.
- **AC2** (R30, R31): Deployments with replicas, requests = limits for memory, probes on
  `/actuator/health/{liveness,readiness}`, a PDB, zone spread, and different nodes.
- **AC3** (R32): `maxUnavailable` 0 / `maxSurge` 1, a `preStop` delay, `terminationGracePeriodSeconds` above the
  shutdown phase.
- **AC4** (R33, L19): auth with `JWT_REQUIRE_CONFIGURED=true` and keys from SSM.
- **AC5** (R16, L8): each ServiceAccount names its role.
- **AC6** (R18): a CNP per workload exactly as §4c, including the `toFQDNs` lists.
- **AC7** (R19, R21, R22, R35): restricted; secrets from SSM only; images by digest; values from config.
- **AC8:** frontend ×2 and landing (same image, the landing config) on 8080.

## Tests required

- **kind:** R29 ordering and failure, a service Ready with its real Secrets, probes, and a refused flow.
- **Static:** env coverage against the code, §4c flows, R30 fields, digests.
- **Lint.**

## Open questions

- **OQ1:** how manifests depending on owner values (Q6, Q9) and on the not-yet-existing digests render, without
  breaking `platform-values` for the layers below.
- **OQ2:** where the migration SQL comes from (the images are distroless).
- **OQ3:** auth's `auth_app` has no grants (§0.2). Either an infra-side grant step, or auth migrates as
  `auth_owner` and runs as it.
- **OQ4:** generating the JWT keys and the OAuth client secrets into SSM.
- **OQ5:** the missing outputs (the MFA KEK, the attestation key, the receipt and observation buckets).
- **OQ6:** the kind memory budget.
