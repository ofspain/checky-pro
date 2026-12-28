# infra · T09 · Phase 6 — Implementation Notes

Commits:
- `653e07aa` (build);
- R4's boundary test;
- the node role's SSM deny.

## Measured while building

- **No per-object lock in payment.** LocalStack 3.8 applies a bucket's default retention to an object written
  without lock headers. With that default on the end-to-end test's bucket, `assertWormCompliance` (COMPLIANCE mode,
  and a refused version delete) passes. Payment: 57 tests, 0 failures (the four suites above).
- **CDK 2.279's `CfnInstance`** has `disable_api_termination`, `metadata_options`, `private_ip_address` and
  `launch_template`. It has no stop or maintenance options; `CfnLaunchTemplate.LaunchTemplateDataProperty` has
  both.
- **Trust conditions need `CfnJson`.** IAM condition keys must contain the issuer host, which is a token (the
  bucket name holds the account id). CloudFormation cannot take an intrinsic in a key, so CDK's `CfnJson` renders
  them. That adds `Custom::AWSCDKCfnJson` (six) and CDK's one handler Lambda. Tests read the condition from the
  custom resource's `Value`.
- **Synth warnings fixed:**
  - cdk-nag fired only EC28 (detailed monitoring) on the instances. It is acknowledged: about USD 2.10 per node a
    month, outside design §4d, and R36 supplies the metrics.
  - CloudFormation validation warned W9010 (hard-coded AMI). It is acknowledged as D01.
  - Afterwards: both environments exit 0, with no warnings.
- **`AmazonSSMManagedInstanceCore` v2** allows `ssm:GetParameter` and `ssm:GetParameters` on `*`, and has no s3 or
  kms action.
  - The node role cannot decrypt the platform key through SSM, so it cannot read SecureStrings.
  - An explicit deny on `parameter/<project>/<env>/*` was added as a second wall.
- **The derived addresses match the subnets.** prod: `10.20.0.10`, `10.20.16.10` and `10.20.32.10`; rehearsal
  `10.21.*`. The test computes each one from the template's own subnet CIDR, so the render-side derivation and
  CDK's subnet allocation are cross-checked.

## Mutation rows (scratch copy, clean controls before and after)

| Row | Guard removed | Killed by |
|---|---|---|
| C1/C2 | IMDS hop limit 2 / tokens optional | `…imds_v2_hop_one_and_no_way_in` |
| C3 | termination protection off | cdk-nag EC29 fails synth (every test) |
| C4/C5 | stop protection / auto-recovery | `…the_one_launch_template` |
| C6 | root volume unencrypted | cdk-nag EC26 fails synth |
| C7/C8 | no KMS key / gp2 | `…root_volumes_are_gp3_on_the_platform_key…` |
| C9 | every node at the first address | `…at_its_fixed_address` |
| C10 | key pair | `…no_way_in` |
| C11 | CSI tag condition dropped | `NodeRoleTest` |
| C12 | ECR pull on `*` | `NodeRoleTest` |
| C13 | `StringLike` trust | `…trusted_by_exactly_its_service_account` |
| C14 | `sub` = `<ns>:*` | same |
| C15 | `aud` dropped | same |
| C16 | attestation granted to auth | exact permissions, R16 check, its fixtures |
| C17 | payment cannot read receipts | exact permissions |
| C18 | ESO on every parameter | exact permissions |
| C19 | node's key use not through S3 | `NodeRoleTest` |
| C20 | thumbprint | `ClusterIssuerTest` |
| C21 | role path | trust test |
| C22 | 12 h sessions | trust test |
| C23 | notification gets SES | exact permissions, `test_notification_can_send_nothing_yet` |
| C24 | CreateGrant without `GrantIsForAWSResource` | `NodeRoleTest` |
| C25 | `s3:*` for bucket access | `NodeRoleTest`, exact permissions |
| C26 | writer gets `PutObjectRetention` | exact permissions |
| C27 | node's parameter deny narrowed | `NodeRoleTest` |
| R1 | address offset +1 | `test_each_address_is…`, render drift tests |
| R2 | reserved names unchecked | `test_a_role_a_stack_creates_cannot_be_an_identity` |
| R3 | key users and writers unchecked | the two identity tests |
| R4 | `> 65` | **survived**; then the exact-boundary test killed it |
| R4b | `>= 64` | `test_a_role_name_of_exactly_64_characters_is_allowed` |
| R5 | last address allowed | `test_an_offset_past_the_last_usable_address_is_refused` |
| R6 | schema minimum 3 | `test_an_address_aws_reserves_is_refused` (the schema's message, not render's) |
| R7 | Spot allowed | both Spot tests |

34 rows; all killed after the R4 fix. C3 and C6 are caught by the cdk-nag gate, not a T09 case; the T09 cases
also assert both values.
