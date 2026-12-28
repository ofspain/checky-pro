# infra · T07 · Phase 7 — Self-Review

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| SR1 | R16 holds only if task 9 names the roles with `naming.role_name`, with no path. A role named differently would match no policy (fail closed: the service cannot sign, and nobody else can either) | Medium | contract in `cdk/README.md`; task 9's tests must use the helper |
| SR2 | An administrator with `PutKeyPolicy` can rewrite a policy and then sign. R16 governs calls, and no key policy can stop its own administrator | Medium | the change shows in `cdk diff` and in CloudTrail (task 10); R16's live check (task 11) tests calls |
| SR3 | `aws:PrincipalArn` matching an assumed-role session is from AWS's documentation, not exercised | Medium | [L] at task 11 |
| SR4 | The `DenyOtherUse` statement uses `Principal: *`. An AWS service acting with its own credentials would be denied too. No service needs the restricted keys today | Low | revisit if a service integration ever needs one |
| SR5 | The platform key allows `kms:CreateGrant` through EC2, S3 and SSM without `kms:GrantIsForAWSResource` | Low | `kms:ViaService` already limits it to calls made through those services; AWS's own EBS statement has the same shape |
| SR6 | The attestation key never rotates; replacing it means a new key and republishing the public key (crypto's job) | Low | design §4c; rotation is impossible for asymmetric keys |
