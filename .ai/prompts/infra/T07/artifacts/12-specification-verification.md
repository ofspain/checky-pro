# infra · T07 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Test fixes: commit 3e426f79.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 substring check | **Rejected: already exact** | Kimi raised this as IR04 too. `AdministrationTest` asserts `sorted(admin["Action"]) == sorted(security.ADMINISTRATION)` first; the substring check runs over the constant as a second guard |
| T02 a policy change in place | **Accepted** | The update test also changes `key_users.mfa-kek`, and checks that the policy changed while every key kept its logical id and replacing properties (V2 killed) |
| T03 role ARNs have no path | **Accepted** | `NamingTest.test_a_role_arn_has_no_path` (V1, a `/workloads/` path, killed; the R16 test also catches it) |
| T04 break-glass, T05 assumed-role session | **Deferred to task 11 [L]** | Already in `cdk/README.md`'s task-11 list (phase 9) |
| T06 a spec change replaces the key | **Rejected** | CloudFormation refuses a `KeySpec`, `KeyUsage`, `MultiRegion` or `Origin` change on an existing key (measured, phase 4). The replacement guard already blocks the `(requires replacement)` marker on a guarded type (T05 `ReplacementGuardTest`). A synth-only test could assert neither |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 7: three keys (design §4c) | Yes | `stacks/security.py` `SPEC`, `naming.KEYS` | KeysTest |
| Rotation on the symmetric keys | Yes | `enable_key_rotation`, `security.key_rotation_days` | KeysTest; CDK refuses it on the asymmetric key (S9) |
| Termination protection, `RETAIN` (L6, R11) | Yes | `TERMINATION_PROTECTION`; `RemovalPolicy.RETAIN` | KeysTest, StatefulTest |
| R16 [S]: attestation and the MFA key | Yes | `restricted_policy` (D01, D02) | R16Test, AdministrationTest |
| Platform key: EBS, S3, SSM (L13) | Yes | `platform_policy` (D03, IR08) | PlatformKeyTest |
| R51: cost | Yes | rotation in the "KMS keys" line | CostModelTest |

## Principal-engineer answers

1. **Complete?** Yes.
2. **Every acceptance criterion?** AC1–AC7 are met in the template. R16's [L] half is proven at task 11.
3. **LOCKED decisions?** None violated.
4. **Remaining risks:**
   - Task 9 must name the roles with `naming.role_name`, with no path (SR1).
   - An administrator can rewrite a key policy (SR2; visible in `cdk diff` and CloudTrail).
   - `aws:PrincipalArn` for an assumed role is unexercised (SR3, [L]).
