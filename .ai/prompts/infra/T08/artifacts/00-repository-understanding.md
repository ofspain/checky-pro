# infra · T08 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **The CDK app** (T05) builds network → security → data → cluster → ops.
  - The data stack may use only the security stack, so its KMS keys come in as `deps["security"].keys` (T07).
  - It has termination protection.
  - It is one of the two stacks where stateful resources may live (L6, `guards.Stateful`). An `AWS::S3::Bucket`
    or `AWS::ECR::Repository` must be `Retain`/`Retain` and sit in security or data.
- **`stacks/data.py`** is still a shell.
- **The names are already fixed:**
  - `naming.bucket_name(ctx, purpose)` gives `themistra-<env>-<purpose>-<account>` for each purpose in
    `data.buckets`: receipts, observations, backups, etcd-snapshots, ssm-transfer, oidc-discovery, cloudtrail
    (T06 D02). The network stack's S3 endpoint allows exactly those names (R48).
  - `naming.role_name` (T07) is for task 9's roles.
- **The keys** (T07): `platform` for S3 default encryption. The OIDC-discovery bucket cannot use it (L8: public read
  of the discovery document and JWKS; anonymous readers cannot decrypt SSE-KMS), so it needs SSE-S3 (T07 handoff).
- **The replacement guard** already guards `AWS::S3::Bucket`, `AWS::ECR::Repository`, `AWS::IAM::OIDCProvider` and
  `AWS::SES::EmailIdentity`.

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `stacks/data.py` (shell), `stacks/naming.py` | seven buckets, five ECR repositories, the GitHub OIDC provider, the image-push role, the SES identity |
| `config/` (`data.buckets`; Q5 values not yet in config) | config keys for Object Lock (Q5), ECR retention, the GitHub repository and branch |
| `images.yml`, `tools/images_targets.py` (`REPOSITORY_PREFIX = "themistra"`; workloads auth, crypto, payment, notification, frontend) | the repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY` (set by the deploy, task 11) |
| `tools/images_publish.sh`: cosign v3.1.7 signs and attests in the same repository | — |
| `cost_model.py` (`ecr_images_kept` = 10, "T08's lifecycle rule") | — |

## 3. Established patterns

- Names come from `naming.py`, and values from config (`check_literals` stays at 0).
- R16-style "only one role" restrictions name roles by `aws:PrincipalArn` (T07 D01): a policy's principals must
  exist, and the service roles are task 9's.
- Every new type is classified for the replacement guard.
- Tests run over both environments, with fixtures proving each negative check can fail.

## 4. Testing conventions

pytest over the synthesized templates; mutation rows in a scratch copy; live checks are `[L]` at task 11.

## 5. Known gaps / unknowns

- **Q6 (the email domain) is `null`.** The SES identity with DKIM cannot be built without it. Design §4b: "A task
  that needs a value still to be given stops at that point and asks".
- **Where cosign v3 stores its signatures and attestations in ECR** (tags, or OCI referrers): I do not know.
  Both a lifecycle rule ("keep 10") and tag immutability interact with it, so it must be measured.
- **The account's GitHub OIDC provider.** Whether one already exists in the account (an account allows one per
  URL): I do not know. The demo stack is destroyed; it has to be checked before deploy, read-only.
- **R16's bucket halves** (only payment writes receipts, only crypto writes observations). The bucket policy form
  follows T07's pattern; its exact deny set is a design question.
