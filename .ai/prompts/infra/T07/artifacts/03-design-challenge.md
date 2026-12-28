# infra · T07 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T07 — Security stack |
| **Target** | `.ai/prompts/infra/T07/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-28 |

Adversarial review of the T07 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T7-D01 — OQ-T07-1 is load-bearing but has not been measured (High)

- **Evidence**: The brief lists OQ-T07-1 as "naming not-yet-created roles in a key policy (measure whether KMS rejects an ARN for a role that doesn't exist)". The repository understanding states "Whether KMS accepts a key policy whose principal ARN doesn't exist yet: I do not know."
- **Issue**: The security stack is built before the workload roles in task 9. If KMS rejects a key policy that references a non-existent role ARN, the entire design of putting R16 restrictions in the security stack fails. The fallback would be to create placeholder roles in the security stack, move R16 into task 9, or use `aws:PrincipalArn` conditions with the account principal.
- **Recommended brief amendment**: Make measuring OQ-T07-1 the first implementation step, before any key policy is finalized. If KMS accepts non-existent ARNs, proceed with ARN strings from `naming.role_arn()`. If not, add a fallback design to the brief.
- **Confidence**: High.

### T7-D02 — The key-administration and delegation story is not concrete (Medium)

- **Evidence**: AC3 says "no other statement grants or delegates those actions, including any delegation to IAM through the account principal." AC6 says the keys must still be administered. OQ-T07-2 asks how to stop the account principal from delegating use through IAM.
- **Issue**: The brief does not specify the exact policy shape that satisfies both AC3 and AC6. The standard, safe pattern is an administrators statement for the account root plus least-privilege use statements for only the intended workload-role ARNs, but the brief does not commit to it.
- **Recommended brief amendment**: State the policy shape explicitly:
  1. An `Administrators` statement with `Principal: arn:aws:iam::<account>:root`, `Action: kms:*`, `Resource: *`.
  2. R16 use statements that name only the specific workload-role ARN and do **not** include the account root, `*`, or any group/role pattern.
  3. A test that parses the key policy and fails if an R16 action appears in any principal other than the intended role.
- **Confidence**: High.

### T7-D03 — The platform key's users and `kms:ViaService` conditions are unspecified (Medium)

- **Evidence**: AC5 says the platform key's policy allows the uses design §4c names, scoped by service. OQ-T07-3 asks which principals and services use the platform key and with what `kms:ViaService` conditions. The repository understanding notes these are not specified beyond one line.
- **Issue**: Without a measured list of service principals and `ViaService` values, the implementation cannot write the key policy and the R16 test cannot assert it is correct. EBS, S3 and SSM each use different service principals and conditions.
- **Recommended brief amendment**: Add the measured platform-key policy:
  - Service principal `ec2.<region>.amazonaws.com` with `kms:ViaService: ec2.<region>.amazonaws.com` for EBS.
  - Service principal `s3.<region>.amazonaws.com` with `kms:ViaService: s3.<region>.amazonaws.com` for S3 default encryption.
  - Service principal `ssm.<region>.amazonaws.com` with `kms:ViaService: ssm.<region>.amazonaws.com` for SSM SecureString.
  - Document that task 10 (CloudTrail) will extend the list.
- **Confidence**: Medium.

### T7-D04 — The `security:` config schema is not specified (Medium)

- **Evidence**: The brief says "Inputs: config/<env>.yaml, a new `security:` section (aliases, rotation period, pending window)" but does not give the structure.
- **Issue**: Without a concrete schema, `render.py`, `app.REQUIRED`, the JSON schema and tests cannot be written consistently. A vague structure also makes it likely that aliases or rotation periods will be typed in code.
- **Recommended brief amendment**: Specify the schema, e.g.:
  ```yaml
  security:
    pending_window_days: 7
    keys:
      attestation:
        alias: themistra-{env}-attestation
      mfa-kek:
        alias: themistra-{env}-mfa-kek
        rotation_period_days: 90
      platform:
        alias: themistra-{env}-platform
        rotation_period_days: 365
  ```
  Require that aliases contain a `{env}` placeholder and are expanded by `naming.key_alias()`. Make `rotation_period_days` optional so attestation can omit it.
- **Confidence**: Medium.

### T7-D05 — Attestation-key rotation is ambiguous (Low)

- **Evidence**: AC2 says automatic rotation on `mfa-kek` and `platform`, and none on `attestation` (asymmetric keys cannot rotate).
- **Issue**: The brief does not say whether the config schema includes a rotation period for attestation that is ignored, or omits it. This affects validation and the implementation.
- **Recommended brief amendment**: Make `rotation_period_days` optional per key. The security stack enables rotation only when the key is symmetric and the period is present. Add a test that attestation has `EnableKeyRotation: false` (or absent) while the other two have it with the configured period.
- **Confidence**: Low.

### T7-D06 — Workload-role naming is a cross-stack contract that needs to be locked now (Medium)

- **Evidence**: The brief says modify `stacks/naming.py`. The repository understanding says names that cross stacks come from `naming.py`.
- **Issue**: The workload roles are created in task 9, but their ARNs must appear in the security stack's key policies. If task 9 uses a different naming convention, R16 breaks silently (the key policy will reference a non-existent role).
- **Recommended brief amendment**: Add `naming.role_arn(ctx, service)` (or `role_name`) to `stacks/naming.py` in T07 and require task 9 to use the same function. Add a T07 test that the rendered key policy contains exactly the ARNs produced by that helper.
- **Confidence**: High.

### T7-D07 — The R16 test must inspect the key policy document, not just resources (Medium)

- **Evidence**: The brief's required tests say "R16: a fixture with a second role on `Sign` must be found." AC3 is about the key policy.
- **Issue**: A test that only checks IAM role resources would miss the actual policy statements. The fixture must add a second principal to the key policy and the test must parse the policy JSON.
- **Recommended brief amendment**: Add a harness helper `assert_key_policy_allows_only(template, key_logical_id, actions, principal_arn)` and a negative fixture that grants `kms:Sign` to an extra role. The test should fail if any R16 action is granted to the account root, `*`, or an unexpected principal.
- **Confidence**: Medium.

### T7-D08 — The break-glass administration procedure is not documented (Low)

- **Evidence**: AC6 says the keys can still be administered so a policy mistake is not a permanent lockout. The brief lists `cdk/README.md` as a file to modify.
- **Issue**: Including the account root as administrator is the safety net, but operators need to know how to use it. Without a runbook, a policy mistake could still cause a long outage while someone figures out the recovery.
- **Recommended brief amendment**: Document in `cdk/README.md` that the account root is the key administrator and provide the AWS CLI command to put a new key policy as a break-glass step.
- **Confidence**: Low.

### T7-D09 — Key rotation is not represented in the cost model (Low)

- **Evidence**: The brief says "R51: the cost is already counted." The repository understanding says the cost model counts three keys and symmetric requests.
- **Issue**: Rotation generates a new key material version and slightly increases KMS API calls. If the existing estimate does not include this, the model may be optimistic.
- **Recommended brief amendment**: Document in the cost-model inputs that the symmetric-request estimate includes rotation overhead, or add a separate estimate for rotation events if measured.
- **Confidence**: Low.

### T7-D10 — The replacement guard should distinguish key replacement from key-policy update (Info)

- **Evidence**: `replacement_guard.py` already guards `AWS::KMS::Key`. The brief says read `cdk diff` before deploy.
- **Issue**: Changing a key policy should show `[~]` (update), not replacement. But if a parameter is changed that requires replacement (e.g., key spec), the guard will block it. The brief should note that R16 changes are policy updates and should not require `Allow-Replace` unless the key itself is replaced.
- **Recommended brief amendment**: Add a note that key-policy changes are expected to be `[~]` and only a true key replacement (logical id with `replace`) needs `Allow-Replace`.
- **Confidence**: Low.

---

## Open Questions

- D01 is the critical path: if KMS rejects non-existent principal ARNs, the design must change before implementation.
- D02 and D03 together determine the exact key policies for R16 and the platform key.
- D04 and D05 determine the config schema and how attestation is handled.
- D06 is a contract with task 9 that should be locked now.

## Sources

- `.ai/prompts/infra/T07/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T07/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T07/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/stacks/security.py` (shell)
- `infra/platform/cdk/stacks/naming.py`
- `infra/platform/cdk/stacks/guards.py`
- `infra/platform/tools/replacement_guard.py`
- `spec/infra` R11, R16, L6, L8, L13, design §4c
