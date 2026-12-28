# infra · T08 · Phase 6 — Implementation Notes

Commits 05083aa5 and 5ad615f4. The owner (2026-12-28) chose to build without SES (FU-T08-1).

## Measured

- **cosign v3.1.7** (phase 4) uses a rewritten `sha256-<digest>` fallback tag when a registry has no referrers API.
- **CDK renders Object Lock retention only in days.** `ObjectLockRetention.compliance(Duration.days(7*365))`
  renders `{"Days": 2555}`, which is not 7 calendar years.
  - **Assigning a dict to the L1 `object_lock_configuration` attribute rendered `ObjectLockConfiguration: {}`.**
    The buckets would have had Object Lock enabled with no default retention, and synth would have passed.
  - Fixed with `add_property_override`. `ObjectLockTest` pins the rendered mode and period for both
    environments (D7 killed).
- **The first export appeared** (the platform key's ARN, security → data). CDK then warns that
  `@aws-cdk/core:defaultCrossStackReferences` is unset and recommends setting it explicitly.
  - It moves from `flags.UNSET` to `flags.OVERRIDES`, as `"strong"`, with T5 D07's reason. `cdk.json` gains one
    line.
- **cdk-nag findings that fire:**
  - **S1** (access logs) on every bucket, acknowledged (D14).
  - **S2** (public access) on the OIDC bucket, acknowledged (L8).
  - **IAM5** on `ecr:GetAuthorizationToken`, acknowledged (no resource-level permission).
  - **S5 does not fire.** Its acknowledgement was dead and is removed (mutation D16 survived).
- **The resources:**

  | Type | Count |
  |---|---|
  | `AWS::S3::Bucket` | 7 |
  | `AWS::S3::BucketPolicy` | 7 |
  | `AWS::ECR::Repository` | 5 |
  | `AWS::IAM::OIDCProvider`, `AWS::IAM::Role`, `AWS::IAM::Policy` | 1 each |

  The outputs `ImagesRoleArn` and `EcrRegistry` are not exported.
- **No AWS CLI here.** Whether the GitHub provider already exists, and the account's Block Public Access, are task
  11's read-only checks.

## Deviations

- **The T05 classification test** assumed the data stack was a shell. It now subtracts the stack's real types.
- **A T02 schema test** builds a rehearsal file that is valid as prod. It now also sets prod's Object Lock.
- **The cost record's ECR line** now has basis `measured`: images kept is from config, so the weakest input is the
  measured image size. A note was added.

## Results

- **Tests:** 102 cdk tests pass. The tool suite has 122 passed and 9 skipped.
- **Checks:** render 0, check_literals 0. The CLI synth of both environments exits 0, with no warnings.
- **Mutation: 21 rows (D1–D21).**
  - **D4 survived the first run.** My R12 check read its denied actions from `stacks/data.py` itself, so the mutant
    shortened both. The test now types R12's list itself, and D4 is killed.
  - **D16 survived** because S5 never fires; that acknowledgement was removed.
  - **D17 and D21 were first written as broken rows;** rewritten from the file, both are killed.
  - **D2, D3, D14, D15, D17 and D19 are killed by synth itself:** cdk-nag or CDK validation fails every test that
    synthesizes.
