# infra · T08 · Phase 1 — Specification Extraction

## Business Rules

- **R11:** every bucket and ECR repository is `RETAIN`. [S]
- **R12:** receipts and observations use Object Lock in Q5's mode and retention:
  - production: compliance, 7 years;
  - rehearsal: governance, 1 day.

  No role holds `s3:BypassGovernanceRetention`, `s3:PutBucketObjectLockConfiguration` or a delete permission on
  them. [S]
- **R13:** every bucket is encrypted at rest. [S][L]
- **R16 (bucket half):** only payment's role writes the receipt bucket; only crypto's role writes the observation
  bucket. [S][L]
- **R48:** bucket names are exactly `naming.bucket_name` (the endpoint policy depends on it).
- **L19 / T4:** image push from `repo:ofspain/checky-pro:ref:refs/heads/main` only, to the five `themistra/*`
  repositories only.
- **R39:** tags (inherited).

## Locked Decisions

- **L6:** stateful resources live in security and data only, `RETAIN`, with termination protection.
- **L8:** the OIDC-discovery bucket allows public read of the discovery document and JWKS only.
- **L12:** the backups bucket holds the Postgres WAL and base backups (30 days).
- **Q5** (design §4b), as above.
- **Q6:** the email domain, *still to be given*.
- **OQ-T04-1 (a):** the OIDC provider and push role are in task 8.
- **v0.3.5:** the CloudTrail bucket is in the data stack.
- **agents.md:** never use the account owner's email; no secrets in code.

## Files involved

- Extend: `stacks/data.py`, `stacks/naming.py` if needed, `config/{schema.json,prod.yaml,rehearsal.yaml}`,
  `tools/render.py`, `cdk/app.py` `REQUIRED`, `replacement_guard.py` if new types appear, `cdk/README.md`.
- New: `cdk/tests/test_t08_data.py`.

## Dependencies

- T07's `SecurityStack.keys["platform"]`; T06/T07 `naming.py`.
- T04's workload list and repository prefix (`tools/images_targets.py`).
- `images.yml`, which reads `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY`.
- Cosign v3.1.7's signature storage.

## Acceptance Criteria

- **AC1:** seven buckets named by `naming.bucket_name`.
  - All have Block Public Access, except the OIDC-discovery bucket, which allows public read of its two objects
    only.
  - All are encrypted: SSE-KMS with the platform key, except OIDC-discovery (SSE-S3).
  - All are TLS-only, versioned where needed, and `Retain`.
- **AC2 (R12):** receipts and observations have Object Lock with the per-environment mode and days from config. No
  statement grants a bypass, lock-configuration or delete action on them.
- **AC3 (R16):** a bucket policy lets only payment's role (receipts) and crypto's role (observations) write.
- **AC4:** five ECR repositories, `themistra/<workload>`, `Retain`, with a lifecycle rule keeping the configured
  number of images, and scan on push if free.
- **AC5:** the GitHub OIDC provider and the push role.
  - The trust is `repo:ofspain/checky-pro:ref:refs/heads/main` exactly.
  - The audience is `sts.amazonaws.com`.
  - The permissions: `ecr:GetAuthorizationToken`, plus push and read on the five repositories only.
- **AC6:** the SES identity with DKIM for Q6's domain. **It is blocked until Q6 is given.**
- **AC7:** cdk-nag clean, or reasoned acknowledgements; every type classified; the exports for the cluster stack
  recorded.

## Tests required

- R12 and R16 policy tests, each with fixtures that must fail (a second writer; a delete; a bypass).
- Encryption and public-access tests per bucket; the OIDC trust's exact `sub`; the push role's resource scope.
- Both environments.

## Open Questions

- **OQ-T08-1 (owner):** Q6's email domain. Without it the SES identity cannot be built. Give it now, or build T8
  without SES and add the identity as a follow-up when Q6 is given?
- **OQ-T08-2:** how cosign v3 stores signatures and attestations in ECR, and so what the lifecycle rule and tag
  mutability must allow.
- **OQ-T08-3:** the exact R12/R16 bucket-policy statements: which principals are denied what, and how
  administration stays possible without granting deletes.
- **OQ-T08-4:** whether a GitHub OIDC provider already exists in the account (to be checked read-only before
  deploy).
