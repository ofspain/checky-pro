# infra · T08 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T08 — Data stack |
| **Reviewed** | `infra/platform/cdk/stacks/data.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/cdk/stacks/security.py`, `infra/platform/cdk/stacks/guards.py`, `infra/platform/cdk/tests/test_t08_data.py`, `infra/platform/cdk/tests/test_t05_app.py`, `infra/platform/cdk/app.py`, `infra/platform/cdk/README.md`, `infra/platform/cdk/exports.{prod,rehearsal}.json`, `infra/platform/tools/replacement_guard.py`, `infra/platform/tools/images_targets.py`, `infra/platform/tools/render.py`, `infra/platform/config/{prod,rehearsal}.yaml`, `infra/platform/config/schema.json`, `.ai/prompts/infra/T08/artifacts/07-self-review.md` |
| **Date** | 2026-12-28 |

Fresh, adversarial review of the completed T08 implementation. No code changes proposed. The full test suite, `cdk synth`, `render.py --check` and `check_literals.py` were run before writing this review.

---

## Self-review disposition

| ID | Summary | Severity | Disposition |
|---|---|---|---|
| SR1 | ECR referrers API unmeasured against real ECR | Medium | Agree; stays [L] at T4's first main publish |
| SR2 | A root/admin can remove the locked-bucket policy; prod relies on compliance mode | Medium | Agree; prod's real protection is Object Lock compliance mode, not the policy |
| SR3 | `aws:PrincipalArn` assumed-role matching unexercised | Medium | Agree; see IR02 below for an additional nuance |
| SR4 | Account-level S3 Block Public Access could block the OIDC bucket policy | Low | Agree; README documents task-11 read-only check |
| SR5 | Push role also needs read actions for T4's syft/digest re-read | Low | Agree; `ecr:BatchGetImage` and `ecr:GetDownloadUrlForLayer` are present |
| SR6 | No lifecycle on backups/etcd/ssm-transfer; their jobs own retention | Low | Agree; aligns with L12/R10 and T13/T20 alerting |

---

## Findings

### T8-IR01 — The OIDC provider has no pinned `ThumbprintList` (Medium)

- **Issue**: `iam.CfnOIDCProvider` is created with only `Url` and `ClientIdList`. CloudFormation now allows omitting `ThumbprintList` and will auto-fetch the top intermediate CA thumbprint, but that makes the provider non-deterministic and subject to change if GitHub rotates CAs or AWS's fetch logic changes. It also means the unit tests do not pin the expected thumbprints.
- **Evidence**: `infra/platform/cdk/stacks/data.py:121-122`; synthesized template shows no `ThumbprintList` property; `infra/platform/cdk/tests/test_t08_data.py:256-273` does not assert it.
- **Recommendation**: Add `thumbprint_list` with the current known GitHub intermediate CA thumbprints and a test that asserts the rendered list. Document a rotation procedure (task 11 [L] can verify the list still matches the live certificate chain). If the team prefers to let AWS auto-fetch, document that choice and its risk explicitly.
- **Confidence**: High.

### T8-IR02 — `DenyOtherWriters` does not deny requests that lack `aws:PrincipalArn` (Medium)

- **Issue**: The locked-bucket deny uses `Condition: ArnNotEquals: aws:PrincipalArn: <writer>`. If a request context does not contain `aws:PrincipalArn` (e.g., an AWS service principal, or an unauthenticated request that somehow reaches the bucket), the `ArnNotEquals` condition evaluates to `false`, so the deny does not apply. Anonymous access is already blocked by Block Public Access, but a misconfigured service-linked role or future cross-service access could write to the bucket.
- **Evidence**: `infra/platform/cdk/stacks/data.py:107-110`; `.ai/prompts/infra/T08/artifacts/07-self-review.md` SR3.
- **Recommendation**: Use `ArnNotEqualsIfExists` instead of `ArnNotEquals` so that any principal without a role ARN is also denied. This preserves the intended writer exception while closing the missing-key gap. Update the breach fixture and `lock_violations` helper accordingly.
- **Confidence**: High.

### T8-IR03 — The locked-bucket lifecycle rule only transitions current versions (Low)

- **Issue**: The Glacier-IR lifecycle rule is added with `transitions=[...]` only, which applies to current object versions. Because Object Lock requires versioning, old versions will remain in `STANDARD` indefinitely, adding storage cost beyond what the brief implies.
- **Evidence**: `infra/platform/cdk/stacks/data.py:59-61`; `infra/platform/cdk/tests/test_t08_data.py:157-166` asserts only the current-version transition.
- **Recommendation**: Either add `noncurrent_version_transitions` to the same rule, or update the brief/README to state explicitly that only current versions transition and old versions stay in `STANDARD` until manually expired.
- **Confidence**: Medium.

### T8-IR04 — The encryption test assumes security exports exactly one value (Low)

- **Issue**: `test_every_bucket_is_encrypted_with_the_platform_key_but_the_two_that_cannot_be` indexes `export[0]` from `harness.exports("prod")["security"]`. The security stack currently exports only the platform key ARN, but any future output/export added to the security stack will break this test with a confusing failure.
- **Evidence**: `infra/platform/cdk/tests/test_t08_data.py:99-108`; `infra/platform/cdk/exports.prod.json`.
- **Recommendation**: Select the export by its export name (e.g., containing "Platform" and "Arn") instead of by position.
- **Confidence**: Low.

### T8-IR05 — Non-locked buckets have no writer restrictions (Info)

- **Issue**: `backups`, `etcd-snapshots`, `ssm-transfer` and `cloudtrail` have only the TLS-only deny. Any IAM principal in the account with `s3:PutObject`/`s3:DeleteObject` can modify them. This is consistent with the frozen brief (only receipts/observations are R16-locked), but it leaves a larger blast radius if a workload role is over-provisioned.
- **Evidence**: `infra/platform/cdk/stacks/data.py:46-71`; `infra/platform/cdk/README.md:106-115`.
- **Recommendation**: Document the threat model: these buckets rely on task-9 IAM least-privilege and on R11 RETAIN, not on bucket-policy segmentation. If future review demands it, add service-scoped denies.
- **Confidence**: Low.

### T8-IR06 — `DenyDeleteAndBypass` blocks `s3:PutBucketObjectLockConfiguration` for everyone (Info)

- **Issue**: The locked buckets deny `s3:PutBucketObjectLockConfiguration` to `*`. Even the account root can act on it only after removing the bucket policy. This is safe for production (compliance retention should never be reduced), but it adds operational friction for legitimate changes such as increasing rehearsal retention.
- **Evidence**: `infra/platform/cdk/stacks/data.py:25-26`, `111-113`.
- **Recommendation**: Document the teardown/change procedure in `cdk/README.md`: to change Object Lock configuration, an admin must first delete or modify the bucket policy, make the change, then restore the policy.
- **Confidence**: Low.

### T8-IR07 — Guarding `AWS::IAM::Role` changes the replacement-guard contract for T6 (Info)

- **Issue**: `replacement_guard.py` moved `AWS::IAM::Role` into `GUARDED` for the image-push role. This also covers the flow-log role created by the network stack. A future T06 change that would replace that role now requires `Allow-Replace: <logical id>`, whereas before it did not.
- **Evidence**: `infra/platform/tools/replacement_guard.py:31`; `infra/platform/cdk/README.md:137`.
- **Recommendation**: This is the intended trade-off, but ensure the T06 task owner is aware that any role update now passes through the replacement guard.
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests -q -p no:cacheprovider` | 223 passed, 10 skipped, 333 subtests passed in 26.54s |
| `cdk synth -c env=prod` (programmatic, via `app.build`) | exit 0, no error annotations |
| `python3 infra/platform/tools/render.py --check` | 0 differences |
| `python3 infra/platform/tools/check_literals.py` | 0 duplicated literals |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The implementation matches the frozen brief and the self-review is largely complete. The most important residual risks are:

- **IR01**: the OIDC provider's `ThumbprintList` is not pinned; task 11 should either verify the auto-fetched thumbprint or commit the known GitHub thumbprints.
- **IR02**: the locked-bucket `ArnNotEquals` condition has a subtle missing-key gap that could be closed with `ArnNotEqualsIfExists`.
- **SR1**: ECR's handling of cosign referrers remains unproven against a real ECR publish.

These are acceptable for the T08 boundary; IR01 and IR02 are the highest-value fixes before task 11.
