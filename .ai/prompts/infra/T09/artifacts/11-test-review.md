# infra · T09 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T09 — Cluster stack |
| **Reviewed** | `.ai/prompts/infra/T09/artifacts/10-test-generation.md`, `infra/platform/cdk/tests/test_t09_cluster.py`, `infra/platform/tools/tests/test_t09_render.py`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/cdk/stacks/cluster.py`, `infra/platform/cdk/stacks/security.py`, `infra/platform/cdk/stacks/data.py`, `infra/platform/cdk/stacks/naming.py` |
| **Date** | 2026-12-28 |

Review of the T09 test suite against the frozen acceptance criteria and the Phase 8 independent review follow-ups. No code changes proposed. The CDK/tools test suite was run before writing this review and passed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: three nodes, one per AZ, fixed address, IMDSv2 hop 1, no key/SSH | `InstancesTest` (5 tests) | Good |
| AC2/R13: gp3 root volumes encrypted with platform key, deleted with node | `test_root_volumes_are_gp3_on_the_platform_key...` | Good |
| L18 amended: no Spot instances | `test_no_node_is_spot_in_either_environment`, `SpotTest`, T02 Spot tests | Good |
| AC3: node role, instance profile, exact statements | `NodeRoleTest` (2 tests) | Good |
| AC4: cluster OIDC issuer and workload role trust | `ClusterIssuerTest`, `WorkloadRolesTest` | Good |
| R16 IAM half: exact per-identity permissions and denial of breaches | `WorkloadRolesTest`, `R16Test` | Good |
| D05/D01/D02/D10: node addresses, AMI pattern, identities, reserved names | `test_t09_render.py` (14 tests) | Good |
| D06: notification has no SES policy | `test_notification_can_send_nothing_yet` | Good |
| AC5: inventory outputs and issuer output | `OutputsTest` | Good |
| AC6: cdk-nag clean, classification, exports | inherited T05 tests | Good |
| Phase 8 follow-ups | IR01 comment added, IR03 notification-empty-policy test, IR04 receipts-bucket breach | Resolved |

---

## Gaps

### T9-T01 — No test asserts the cluster OIDC provider's `ThumbprintList` (Medium)

- **Why it matters**: The provider is synthesized without a `ThumbprintList`, relying on IAM to auto-fetch S3's intermediate CA thumbprint. The suite asserts its absence but does not pin or verify the intended list.
- **Suggested test/fix**: Once the implementation decides whether to pin or auto-fetch, add an assertion in `ClusterIssuerTest` that checks `ThumbprintList` (or documents its deliberate absence) and a task-11 [L] item to verify the live provider's thumbprint.
- **Evidence**: `.ai/prompts/infra/T09/artifacts/08-independent-review.md` IR02; `infra/platform/cdk/tests/test_t09_cluster.py:319`.

### T9-T02 — The rendered workload trust policy is not exercised end-to-end (Medium)

- **Why it matters**: The trust condition keys contain the issuer host token, so CDK uses a `CfnJson` custom resource. The unit tests read the custom resource's `Value`, but no test proves AWS evaluates the trust policy correctly for an assumed role.
- **Suggested test/fix**: Add to the task-11 [L] checklist a live check that a pod using one of the service accounts can assume its role and that a different service account is refused.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:152-159`; `.ai/prompts/infra/T09/artifacts/10-test-generation.md:35-42`.

### T9-T03 — No test proves the `ssm-transfer` `s3:DeleteObject` grant is needed (Info)

- **Why it matters**: The node role grants read/write/delete on the `ssm-transfer` bucket. The self-review notes this may be unnecessary. The current exact-statement test only enforces what is rendered, not whether Ansible needs it.
- **Suggested test/fix**: After the task-11 [L] trial (remove the grant and confirm Ansible still works), update the test to match the reduced statement set.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:131-132`; `.ai/prompts/infra/T09/artifacts/07-self-review.md` SR4.

### T9-T04 — No test proves the EBS CSI permissions work with a real driver (Info)

- **Why it matters**: The node-role statement test checks the exact IAM shape, but a missing or over-restricted action would only surface when the EBS CSI driver tries to create/attach a volume.
- **Suggested test/fix**: Defer to task 17's StorageClass and a task-11 [L] smoke test that creates a PVC.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:113-125`; `.ai/prompts/infra/T09/artifacts/07-self-review.md` SR5.

### T9-T05 — The Java payment service tests are outside the CDK/tools pytest run (Info)

- **Why it matters**: The manifest lists `ReceiptStoreTest` and `PaymentEndToEndIntegrationTest` as part of the T09 suite. They validate Object Lock WORM behaviour, but they are not executed by the infrastructure test command.
- **Suggested test/fix**: Document in the task's test README that `mvn test -pl services/payment` must also pass, or add a CI step for it. These tests are not in scope for the CDK/tools review.
- **Evidence**: `.ai/prompts/infra/T09/artifacts/10-test-generation.md:25-26`; `services/payment/src/test/java/.../ReceiptStoreTest.java`, `PaymentEndToEndIntegrationTest.java`.

### T9-T06 — No test verifies the AMI boots with the pinned root device (Info)

- **Why it matters**: The root device mapping is hard-coded to `/dev/sda1` and the AMI is pinned in config. A different Ubuntu release or architecture could use a different root device.
- **Suggested test/fix**: Add to task-11 [L] a smoke boot of one node and confirm the root volume is attached at `/dev/sda1`.
- **Evidence**: `infra/platform/cdk/stacks/cluster.py:24`, `62-63`.

### T9-T07 — No negative test for a weakened workload trust condition (Info)

- **Why it matters**: The trust test asserts the exact `StringEquals` structure, but it does not verify that a regression to `StringLike` or `StringEqualsIfExists` would be rejected.
- **Suggested test/fix**: Add a fixture breach that changes the trust condition operator and assert the test's trust parser flags it.
- **Evidence**: `infra/platform/cdk/tests/test_t09_cluster.py:340-359`.

### T9-T08 — No test verifies the `notification` role trust policy exists (Info)

- **Why it matters**: `test_notification_can_send_nothing_yet` now asserts the role has no inline policy. It does not assert that the role itself and its OIDC trust are still present, which is the contract with task 22.
- **Suggested test/fix**: Extend the test to assert `notification` appears in `roles` and its trust `sub` matches `system:serviceaccount:notification:notification`.
- **Evidence**: `infra/platform/cdk/tests/test_t09_cluster.py:398-404`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation |
|---|---|---|
| `CfnJson` Lambda at deploy time | `ClusterStack.workload_role` | Stateless, UNGUARDED; task 11 verifies rendered trust |
| OIDC provider thumbprint auto-fetch | `ClusterIssuerTest` | Task 11 verifies live certificate chain |
| Node replacement blocked by protection | `InstancesTest` | Task 16 runbook documented |
| Managed SSM policy can read non-platform parameters | `NodeRoleTest` | Accepted; SecureStrings blocked by KMS deny |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1: three nodes, fixed addresses, IMDSv2, no SSH | Yes | Both environments |
| AC2/R13: encrypted root volumes | Yes | Platform key, delete-on-termination |
| AC3: node role and profile | Yes | Exact 14 statements |
| AC4: cluster OIDC provider and workload roles | Yes | Trust and permissions per identity |
| AC5: inventory outputs | Yes | Plain outputs, no exports |
| AC6: cdk-nag, classification, exports | Yes | Inherited T05 tests pass |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the T09 boundary and resolves the main Phase 8 findings (IR01, IR03, IR04). The highest-value additions before task 11 are:

- **T9-T01**: decide and assert the cluster OIDC provider's `ThumbprintList`.
- **T9-T02**: verify the rendered workload trust policy against a real assume-role call.
- **T9-T05**: ensure the Java payment Object Lock tests are run in CI.

The remaining live-only items (SSM-transfer grant, EBS CSI smoke, AMI boot, assumed-role refusal) are correctly deferred to task 11 [L] or task 17.
