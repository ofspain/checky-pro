# infra · T07 · Phase 6 — Implementation Notes

Commit fc9f7b0d.

## Measured

- **Facts measured before the freeze.** These came from the AWS docs and are quoted in 04:
  - A key policy's principals must exist.
  - Global condition keys work in key policies.
  - The account principal delegates to IAM.
  - Rotation is 90–2560 days, symmetric keys only; the pending window is 7–30 days.
  - Which `AWS::KMS::Key` properties force a replacement.
  - Rotation pricing.
- **A custom policy replaces CDK's default.** With the recommended flags, `kms.Key(policy=...)` puts exactly our
  statements in the template. CDK adds no statement, and the aliases add none.
- **cdk-nag draws no finding** on the three keys. `AwsSolutions-KMS5` (rotation) does not flag the asymmetric
  key, so no acknowledgement was needed.
- **CDK refuses rotation on an asymmetric key:** `RuntimeError: key rotation cannot be enabled on asymmetric keys`.
  Mutation S9 died there, before any T07 test ran. `KeysTest` is the second layer.
- **The rendered principals.**
  - The account principal renders as `arn:aws:iam::<account>:root`, because the stack's region fixes the
    partition.
  - The role ARN from `naming.role_arn` uses `AWS::Partition`. Both are correct in the `aws` partition.
- **The template.** The stack holds 3 `AWS::KMS::Key` and 3 `AWS::KMS::Alias`, both types already `GUARDED`.
  There are no exports yet: tasks 8 and 9 add the references.
- **Cost.**
  - The launch total is unchanged at USD 240.28, and so is the 12-month forecast.
  - With rotation at 365 days, the "KMS keys" line gains 2.00 from month 13, and 4.00 from month 25. The model's
    months are 30 days, as for the Glacier transition.

## Deviations

- **D09.** Rotation is folded into the existing "KMS keys" line, not a new line. The launch table, and so the
  drill record's table, stays byte-identical.

## Results

- **Tests:** 79 cdk tests pass. The tool suite has 120 passed and 9 skipped.
- **Checks:** render 0 and check_literals 0. The CLI synth of both environments exits 0, with no findings.
- **Mutation.** 14 rows (S1–S14), all killed, with clean controls. Two were killed by synth itself:
  - **S9** (rotation on attestation): CDK's own error.
  - **S10** (`DESTROY`): T05's `Stateful` aspect.
