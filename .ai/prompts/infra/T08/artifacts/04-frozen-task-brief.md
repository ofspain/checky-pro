# infra · T08 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-28).
- **OQ-T08-1 (the owner, 2026-12-28):** "Build without SES". T8 builds everything except the SES identity, which is
  added as a follow-up (**FU-T08-1**) once Q6's email domain is given.
- Every other decision is frozen on its recommended disposition, under the standing rule.

The Phase 2 TIB stands, except as amended below.

## Measured before freezing (2026-12-28)

- **cosign v3.1.7 against a registry with no referrers API.** This used T04's dry run, from a scratch copy, on an
  internal network: no route out, nothing published.
  - The referrers endpoint returned 404, so cosign used OCI's tag-schema fallback.
  - The repository held two tags: the release tag `sha-dry-run`, and **`sha256-<image digest>`**. The second is an
    image index listing the signature bundle and the SBOM attestation bundle
    (`artifactType application/vnd.dev.sigstore.bundle.v0.3+json`).
  - That fallback tag is **rewritten** when each bundle is added.
  - Whether ECR serves the referrers API is not on the ECR pages read; the design below works either way.
- **ECR (AWS docs):**
  - `ImageTagMutability` takes MUTABLE, IMMUTABLE, MUTABLE_WITH_EXCLUSION or IMMUTABLE_WITH_EXCLUSION.
    `ImageTagMutabilityExclusionFilters` allows 1–5 wildcard filters.
  - Lifecycle: "ECR lifecycle policies automatically expire or archive those artifacts within 24 hours of the
    deletion or archival of the subject image".
  - `tagStatus` is `tagged`, `untagged` or `any`, with either `tagPatternList` or `tagPrefixList` but not both, and
    at most four wildcards.
  - `EncryptionConfiguration` cannot change after creation.
- **Not measured, so checked read-only at task 11 before deploying:**
  - an existing GitHub OIDC provider;
  - account-level S3 Block Public Access (if `BlockPublicPolicy` is on for the account, the OIDC bucket's policy
    cannot be set).

  No AWS CLI is installed here.

## Decisions

- **D01 (T8-D01, T8-D09): ECR, from the measurement.**
  - `IMMUTABLE_WITH_EXCLUSION`, with one exclusion filter, `sha256-*`.
    - Release tags (`sha-<40 hex>`) can never be moved.
    - cosign's fallback tag stays rewritable. With a referrers API there is no such tag, and the setting costs
      nothing.
  - **Lifecycle:**
    - Rule 1 keeps the newest `ecr.images_kept` (config, 10) images tagged `sha-*`.
    - Rule 2 keeps the same number of `sha256-*` fallback tags. Pushes are ordered, so each kept image keeps its
      signatures.
    - Referrers attached by `subject` expire with their image (quoted above).
    - **No `untagged` rule:** an image index's per-platform manifests are untagged, and a rule could expire the
      arm64 image under a kept tag.
  - **Kept as they are:**
    - Encryption: ECR's default. R13 names EBS, S3 and etcd, not ECR. Pointing ECR at the platform key would also
      need `ecr` added to its `ViaService` list, a T07 change.
    - Scanning: none, as the spec asks for none.
  - **Proven at the first main publish (T04's AC2/AC3 [L]):** the publish, signature verification and expiry in
    ECR.
- **D02 (T8-D02): the GitHub OIDC provider.**
  - Config `github.oidc_provider_exists` (boolean, default `false`). With `false`, the stack creates the provider.
  - With `true`, it imports it by its fixed ARN, `arn:<partition>:iam::<account>:oidc-provider/token.actions.githubusercontent.com`,
    built from tokens, not typed.
  - Task 11 sets the value after its read-only check.
  - The audience is `sts.amazonaws.com`.
- **D03 (T8-D03, OQ-T08-3): bucket policies.** Bucket policies carry only **denies**; same-account writers are
  allowed by their IAM policies (task 9), as with the KMS keys.
  - **Every bucket:** CDK's `enforce_ssl` denies non-TLS requests. Object ownership is `BucketOwnerEnforced`.
  - **receipts / observations:**
    - **`DenyOtherWriters`:** `s3:PutObject*` (which includes retention, legal hold, tagging and ACL writes),
      denied to `Principal: *` unless `aws:PrincipalArn` is the writer's `naming.role_arn`. The writers come from
      config `data.bucket_writers` (receipts: payment, observations: crypto; R16).
    - **`DenyDeleteAndBypass`:** `s3:DeleteObject`, `s3:DeleteObjectVersion`, `s3:BypassGovernanceRetention`,
      `s3:PutBucketObjectLockConfiguration` and `s3:DeleteBucket`, denied to `Principal: *` (R12).
    - The bucket policy itself stays changeable. A deny on `PutBucketPolicy` could lock everyone but the root user
      out, so it is not used (as in T07 SR2: it shows in `cdk diff` and CloudTrail).
    - **Rehearsal teardown:** an administrator removes the policy, waits out the one-day governance lock, and
      empties the bucket. This goes in the README.
  - **Fixtures that must fail:** a second writer, a delete allowed, the bypass allowed, a missing deny statement.
- **D04 (T8-D04): the repositories come from T4's list.** `render.py` reads `tools/images_targets.py`
  (`REPOSITORY_PREFIX`, `WORKLOADS`) and writes `ecr.repositories` into the cdk context. `app.REQUIRED` and the
  context-coverage test cover it, and nothing is typed twice.
- **D05 (owner): no SES identity.**
  - `owner.email_domain` stays out of the cdk target while it is null. A test asserts there is no
    `AWS::SES::EmailIdentity`.
  - FU-T08-1 adds the identity, and adds `owner.email_domain` to the cdk target, when Q6 is given.
- **D06 (T8-D06, accepted): `AWS::IAM::Role` moves to `GUARDED`.**
  - Roles are named: the push role's ARN is a repository variable, and R16 conditions name task 9's roles.
  - Replacing a role changes or collides with that name.
  - T6's generated roles (the flow log and the cleanup Lambda) now need `Allow-Replace` too, which is accepted.
  - The push role is named `naming.role_name(ctx, "image-push")`.
- **D07 (T8-D07, modified):**
  - The OIDC-discovery bucket turns off only `BlockPublicPolicy` and `RestrictPublicBuckets`. Public ACLs stay
    blocked; Kimi's "all four false" is rejected.
  - Its policy allows `s3:GetObject` to `*` on exactly the two keys in config `data.oidc_discovery_objects`
    (`.well-known/openid-configuration` and `openid/v1/jwks`, Kubernetes' issuer paths).
  - It is encrypted with SSE-S3 (T07 handoff).
  - cdk-nag's public-bucket findings on it are acknowledged with L8 as the reason.
- **D08 (T8-D08):** the push role's ARN and the registry (`<account>.dkr.ecr.<region>.amazonaws.com`) are plain
  `CfnOutput`s, not exports. Task 11 reads them.
- **D09 (T8-D10):** config `github.repository` (`owner/name` pattern) and `github.branch`. The trust policy's `sub`
  is `repo:<repository>:ref:refs/heads/<branch>`, with `StringEquals`, not `StringLike`.
- **D10 (T8-D11): Object Lock from config.**
  - Config `data.object_lock`: prod `{mode: COMPLIANCE, years: 7}`, rehearsal `{mode: GOVERNANCE, days: 1}`.
  - The schema uses `if`/`then`: prod must be `COMPLIANCE`, and rehearsal must be `GOVERNANCE`.
  - A test pins the production value to Q5. The README warns that compliance retention can never be shortened.
- **D11 (T8-D12): the first real export.**
  - The platform key's ARN goes from security to data, so `exports.<env>.json` is regenerated and reviewed.
  - The README's two-step removal rule applies from now on.
- **D12 (measured, cost): the Glacier IR transition.**
  - The locked buckets move objects to Glacier Instant Retrieval after `data.locked_glacier_ir_after_days`
    (config, 90). That value moves out of the cost inputs file, where it was typed: the cost model reads it from
    config (`from_config`).
  - The other buckets keep no lifecycle rule, because their jobs own retention (L12, R10).
- **D13: the CloudTrail bucket uses SSE-S3.**
  - CloudTrail would need the platform key's policy to allow it, and T07 left that to task 10.
  - SSE-S3 meets R13 without touching T07.
  - Task 10 adds the trail's bucket-policy statements to `stacks/data.py`, by the trail's fixed name (README).
- **D14: cdk-nag S1 (server access logs).** It is acknowledged on every bucket with a reason:
  - The management trail (task 10) records bucket changes.
  - Access logs would add a ninth bucket outside R48's exact list, and a cost line.
  - Phase 5 measures which rules fire; each acknowledgement carries its own reason.

## Amendments to the TIB

- **AC4:** no scan on push (the spec does not ask for one).
- **AC6:** deferred to FU-T08-1 (owner).
- **Files to Modify:** adds `tools/cost_model.py` and the cost inputs (D12), and `tools/replacement_guard.py`
  (D06).

**Open Questions:** none blocking.
- FU-T08-1 (Q6, the owner).
- At task 11: the read-only provider and account-public-access checks (D02, D07).
