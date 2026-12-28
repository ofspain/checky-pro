# infra · T09 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Commit 0c526027.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 thumbprint | **Rejected: already decided and asserted** | Phase 9, IR02: AWS validates with its trusted CAs. `ClusterIssuerTest` asserts the absence deliberately (C20 killed) |
| T02 trust end to end | **Accepted as [L]** | README: one service account assumes its role, and another is refused |
| T03 SSM-transfer delete | **Already [L]** | Task 11's removal trial; the exact test then changes with it |
| T04 EBS CSI with a real driver | **Accepted as [L]** | A test PVC, with task 17's StorageClass |
| T05 payment's suite | **Accepted (documented)** | README names `./mvnw -pl services/payment -am test`. CI runs only auth's suite (FU-T03-1) |
| T06 root device | **Accepted as [L]** | `DescribeImages` root device `/dev/sda1` |
| T07 weakened trust operator | **Rejected: already killed** | The trust test asserts `list(Condition) == ["StringEquals"]` and the exact keys. C13 (`StringLike`), C14 (wildcard `sub`) and C15 (no `aud`) were each killed in phase 6 |
| T08 notification's trust | **Rejected: already covered** | `test_one_role_per_identity…` requires every identity, notification included, to have a role, and checks each one's exact `sub` and `aud` |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 9: three instances per L2 | Yes | `ClusterStack` instances, launch template | InstancesTest |
| Encrypted gp3 root volumes | Yes | block device mapping | InstancesTest |
| The node role (L8) | Yes | `make_node_role` | NodeRoleTest |
| IAM OIDC provider; one role per service bound to `system:serviceaccount:<ns>:<sa>` (R16) | Yes | `ClusterOidc`, `workload_role`, `grant_workloads` | ClusterIssuerTest, WorkloadRolesTest, R16Test |
| Outputs for the Ansible inventory | Yes | per-node outputs | OutputsTest |
| R17's IMDS half | Yes | metadata options | InstancesTest |
| L18 and Q1 amended (on demand) | Yes | schema `const false` | Spot tests |
| L19 amended (payment) | Yes | `ReceiptStore` | ReceiptStoreTest, PaymentEndToEndIntegrationTest |

## Principal-engineer answers

1. **Complete?** Yes. Notification's SES permission waits on FU-T08-1 (owner, Q6).
2. **Every acceptance criterion?** AC1–AC7 in the template and in payment's tests.
3. **LOCKED decisions?** None violated. L18 and L19 were amended by the owner (v0.3.7).
4. **Remaining risks:**
   - The task 11 [L] checks.
   - Task 16's runbook must lift the protections before a node replacement.
   - Task 17's StorageClass must name the platform key.
