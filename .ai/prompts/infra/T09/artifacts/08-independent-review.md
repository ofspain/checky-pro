# infra · T09 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T09 — Cluster stack |
| **Reviewed** | `infra/platform/cdk/stacks/cluster.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/cdk/stacks/security.py`, `infra/platform/cdk/stacks/data.py`, `infra/platform/cdk/tests/test_t09_cluster.py`, `infra/platform/cdk/app.py`, `infra/platform/tools/render.py`, `infra/platform/tools/replacement_guard.py`, `infra/platform/config/{prod,rehearsal}.yaml`, `infra/platform/config/schema.json`, `infra/platform/cdk/exports.{prod,rehearsal}.json`, `infra/platform/cdk/README.md`, `.ai/prompts/infra/T09/artifacts/07-self-review.md` |
| **Date** | 2026-12-28 |

Fresh, adversarial review of the completed T09 implementation. No code changes proposed. The full test suite, `cdk synth`, `render.py --check` and `check_literals.py` were run before writing this review.

---

## Self-review disposition

| ID | Risk | Severity | Disposition |
|---|---|---|---|
| SR1 | Termination protection blocks CloudFormation replacement of a node | Medium | Agree; intended. README documents the task-16 runbook to disable protections before a replacement. |
| SR2 | Trust conditions rely on `CfnJson`'s Lambda custom resource | Low | Agree; this is CDK's standard pattern for tokenized condition keys. The Lambda and custom resource are classified `UNGUARDED`. |
| SR3 | Node role can read any SSM parameter via managed policy | Low | Agree; SecureStrings are blocked by KMS, and a deny blocks the platform parameter path. |
| SR4 | `ssm-transfer` delete grant may be unnecessary | Low | Agree; task 11 [L] can confirm. |
| SR5 | EBS CSI driver must tag volumes with `ebs.csi.aws.com/cluster=true` | Low | Agree; contract with task 17's StorageClass. |
| SR6 | Identity names are a contract with tasks 20/22 | Low | Agree; documented in README table. |
| SR7 | payment's `clock` field unused in application code | Info | Agree; unrelated to infra. |
| SR8 | Design §4c gives EBS CSI controller `sts`, but implementation uses node role/IMDS | Info | Agree; unused permission will be dropped by NetworkPolicy task. |
| SR9 | No live checks yet for IMDS hop limit, assumed-role refusal, recovery, SSM Agent on arm64 | Medium | Agree; documented in README task-11 [L] list. |

---

## Findings

### T9-IR01 — The T09 R16 table lists `kms:Encrypt` for auth on mfa-kek, but neither policy grants it (Low)

- **Issue**: `test_t09_cluster.py` declares that auth alone may `kms:Encrypt` on the mfa-kek. However, the auth IAM policy grants only `kms:GenerateDataKey` and `kms:Decrypt`, and the mfa-kek key policy in `security.py` explicitly allows only `GenerateDataKey`, `Decrypt` and `DescribeKey`. The key policy does deny `Encrypt` to non-auth, but it never explicitly allows it to auth, so auth cannot encrypt with this key.
- **Evidence**: `infra/platform/cdk/tests/test_t09_cluster.py:25`; `infra/platform/cdk/stacks/security.py:29-30`, `50-58`; `infra/platform/cdk/stacks/cluster.py:167-168`.
- **Recommendation**: If auth never needs `kms:Encrypt` on mfa-kek, remove the R16 map entry to avoid confusion. If it does, add `kms:Encrypt` to both the auth IAM policy and the mfa-kek `USE["mfa-kek"]` allowed list.
- **Confidence**: High.

### T9-IR02 — The cluster OIDC provider has no pinned `ThumbprintList` (Low)

- **Issue**: The cluster's IAM OIDC provider is created with only `Url` and `ClientIdList`, relying on CloudFormation/IAM to auto-fetch S3's intermediate CA thumbprint. This is the same choice made for the GitHub provider in T8, but here the issuer is an S3 bucket whose certificate chain could change.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:88-89`; `infra/platform/cdk/tests/test_t09_cluster.py:318-319`.
- **Recommendation**: Either pin the known S3 CA thumbprint(s) and test for them, or add a task-11 [L] item that verifies the fetched thumbprint matches the live S3 certificate chain before the provider is trusted by workloads.
- **Confidence**: Medium.

### T9-IR03 — No test asserts the `notification` role has no IAM policy statements (Info)

- **Issue**: `notification` is correctly built with no AWS permissions until FU-T08-1, but the suite only checks that no `ses:` action appears in the template. It does not check that the `notification` role has no inline policy resource at all.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:161-201`; `infra/platform/cdk/tests/test_t09_cluster.py:396-399`.
- **Recommendation**: Add a `WorkloadRolesTest` assertion that the logical id for `notification` has no entry in `statements_by_role`.
- **Confidence**: Low.

### T9-IR04 — The R16 breach fixtures do not cover a wrong role writing the receipts bucket (Info)

- **Issue**: The existing breach fixtures cover a second signer on the attestation key, a wildcard writer on observations, and a broad KMS grant. They do not cover the symmetric case of a non-payment role writing the receipts bucket.
- **Evidence**: `infra/platform/cdk/tests/test_t09_cluster.py:413-430`.
- **Recommendation**: Add a breach that grants `s3:PutObject` on the receipts bucket to the `crypto` role and assert `r16_violations` finds it.
- **Confidence**: Low.

### T9-IR05 — The node role's `ssm-transfer` and `etcd-snapshot` grants include `s3:DeleteObject` without a unit-test justification (Info)

- **Issue**: Both bucket grants use `BUCKET_RW` (`PutObject`, `GetObject`, `DeleteObject`). The self-review notes the `ssm-transfer` delete may be unnecessary. There is no test asserting these deletes are required, only that they are present.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:31-33`, `127-132`; `.ai/prompts/infra/T09/artifacts/07-self-review.md` SR4.
- **Recommendation**: After task 11 confirms Ansible and etcd-backup behaviour, either document why delete is needed or remove it and update the exact statement test.
- **Confidence**: Low.

### T9-IR06 — The `CfnJson` Lambda is a deploy-time dependency for every workload role trust (Info)

- **Issue**: This is the same point as SR2, but worth emphasizing in the task-11 checklist: if the Lambda provider fails, the deploy fails and no workload role can be assumed. The provider is stateless and UNGUARDED, so a replacement is allowed.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:152-159`; `infra/platform/tools/replacement_guard.py:42-44`.
- **Recommendation**: Add a task-11 [L] item to inspect the synthesized trust policy in the AWS console and confirm `sub` and `aud` are rendered correctly for at least one workload role.
- **Confidence**: Low.

### T9-IR07 — The `r16_violations` helper does not assert the allowed role actually holds the permission (Info)

- **Issue**: `r16_violations` detects only when a non-allowed role gets a restricted action. It does not fail if the allowed role is missing the action. The separate `test_each_identity_has_exactly_its_permissions` covers this, but a regression that removed a permission from the implementation while also removing it from the expected dict would not be caught by R16 logic.
- **Evidence**: `infra/platform/cdk/tests/test_t09_cluster.py:114-137`, `359-394`.
- **Recommendation**: Keep the two tests coupled: any change to `R16` or the expected permissions must be deliberate.
- **Confidence**: Low.

### T9-IR08 — The design changed from SSM-parameter AMI and Spot rehearsal instances (Info)

- **Issue**: The Phase 3 design challenge recommended an SSM parameter for the AMI and Spot instances in rehearsal. The frozen brief instead pinned `nodes.ami_id` and made `spot_allowed` a constant `false`. This is a documented decision (D01, L18 as amended) and the tests enforce it, but it means node replacements are guarded and rehearsal runs on-demand.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:62-63`, `67-68`; `infra/platform/config/schema.json:105-109`; `infra/platform/cdk/README.md:151-161`.
- **Recommendation**: No change needed, but ensure the cost model and task-16 runbook reflect that rehearsal nodes are also protected, on-demand instances.
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests -q -p no:cacheprovider` | 255 passed, 10 skipped, 404 subtests passed in 27.66s |
| `cdk synth -c env=prod` (programmatic, via `app.build`) | exit 0, no error annotations |
| `python3 infra/platform/tools/render.py --check` | 0 differences |
| `python3 infra/platform/tools/check_literals.py` | 0 duplicated literals |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The implementation matches the frozen brief and the self-review is largely complete. The most important residual risks are:

- **IR01**: the inconsistent `kms:Encrypt` entry in the T09 R16 map.
- **IR02**: the cluster OIDC provider's thumbprint is not pinned.
- **SR1**: node replacement requires a task-16 runbook because termination/stop protection block CloudFormation replacement.
- **SR9**: live checks (IMDS hop limit, assumed-role refusal, recovery, SSM Agent on arm64) are deferred to task 11 [L].

These are acceptable for the T09 boundary; IR01 should be resolved before the implementation is considered fully consistent with T07.
