# infra · T07 · Phase 1 — Specification Extraction

## Business Rules

- **R16:** only crypto's workload role can call `kms:Sign` on the attestation key, and only auth's role can call
  `kms:GenerateDataKey`/`kms:Decrypt` on the MFA key-encryption key. [S][L] (The bucket halves of R16 are task 8's.)
- **R11:** KMS keys are `RETAIN`, so destroying a stack deletes none of them. [S]
- **R39:** every resource is tagged (inherited).
- **R51:** cost stays inside the ceiling. The three keys are already counted.

## Locked Decisions

- **L6:** stateful resources live only in the security and data stacks, with termination protection.
- **L8:** workload identity. Each service has its own IAM role, bound to its service account (task 9).
- **L13:** SSM SecureString under the platform's customer-managed key.
- **design §4c "KMS keys":**
  - `attestation`: `ECC_NIST_P256`, `SIGN_VERIFY`. `kms:Sign` for crypto's role only; `kms:GetPublicKey` for
    crypto.
  - `mfa-kek`: `SYMMETRIC_DEFAULT`, `ENCRYPT_DECRYPT`. GenerateDataKey/Decrypt for auth's role only.
  - `platform`: `SYMMETRIC_DEFAULT`, for EBS, S3 default encryption and SSM SecureString.
- **agents.md:** read `cdk diff` before any deploy; secrets never in code.

## Files involved

- Extend: `stacks/security.py`, `stacks/naming.py`, `config/{schema.json,prod.yaml,rehearsal.yaml}`,
  `tools/render.py`, `cdk/app.py` (`REQUIRED`), `cdk/README.md`.
- New: `cdk/tests/test_t07_security.py`.
- Generated: `cdk/generated/context.*.json`.

## Dependencies

- T05: the app, the guards and the harness. T06: `naming.py`.
- The services' calls, measured in phase 0: `Sign` (ECDSA_SHA_256), `GetPublicKey`; `GenerateDataKey` (AES_256),
  `Decrypt`, with no encryption context.
- The consumers of the key ARNs: task 8 (bucket encryption), task 9 (the roles, EBS, the services' environment),
  and the External Secrets / SSM tasks.

## Acceptance Criteria

- **AC1:** three keys with design §4c's spec and usage, each with an alias from config.
- **AC2:** automatic rotation on `mfa-kek` and `platform`, and none on `attestation` (asymmetric keys cannot
  rotate).
- **AC3 (R16 [S]):** the attestation key's policy lets **only** crypto's role call `kms:Sign`, and the MFA key's
  policy lets only auth's role call `GenerateDataKey`/`Decrypt`. No other statement grants or delegates those
  actions, including any delegation to IAM through the account principal.
- **AC4 (R11, L6):** every key is `Retain`/`Retain`, and the stack has termination protection.
- **AC5:** the platform key's policy allows the uses design §4c names, scoped by service.
- **AC6:** the keys can still be administered, so that a policy mistake is not a permanent lockout.
- **AC7:** cdk-nag is clean, or each acknowledgement has a reason. Every type is classified.

## Tests required

- package.md §8's example: a fixture granting `kms:Sign` to a second role must fail the R16 test.
- Rotation per key; key spec and usage per key; `Retain`.
- Both environments.

## Open Questions

- **OQ-T07-1:** how does the key policy name roles that task 9 creates later? It cannot use a CloudFormation
  reference. Whether KMS accepts an ARN for a role that doesn't exist yet must be measured.
- **OQ-T07-2:** who administers the keys, and how the account principal is kept from delegating the R16 actions
  through IAM.
- **OQ-T07-3:** which principals and services use the platform key, and with what `kms:ViaService` scoping.
