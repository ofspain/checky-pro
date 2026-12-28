# infra · T09 · Phase 10 — Test Manifest

Suites:
- `cdk/tests/test_t09_cluster.py` (17)
- `tools/tests/test_t09_render.py` (14)
- T02's two Spot tests
- payment's `ReceiptStoreTest` (the named test, changed) and `PaymentEndToEndIntegrationTest`
- inherited: T05's ClassifiedTest, ExportsTest and StatefulTest

| Test | Verifies |
|---|---|
| `InstancesTest.test_one_node_per_availability_zone_at_its_fixed_address` | L2, D05, L5: one per AZ; the address computed from the template's own subnet |
| `…config_image_and_type_with_imds_v2_hop_one_and_no_way_in` | L2, R17, R15, D01: image, type, IMDS exact, termination protection, no key, user data or second group |
| `…the_one_launch_template` | L2: stop protection, auto-recovery, the template reference |
| `…root_volumes_are_gp3_on_the_platform_key…` | R13, L6 |
| `…no_node_is_spot_in_either_environment` | L18 amended |
| `…the_node_profile_holds_the_node_role` | AC3 |
| `NodeRoleTest` (2) | L8: trust, the one managed policy, no path; every statement exact (14 Sids, incl. the parameter deny) |
| `ClusterIssuerTest` | L8, D04, D12 |
| `WorkloadRolesTest` (4) | R16, D02, D06, D10: exact trust per identity (from the CfnJson value); exact permissions; notification has no policy; names ≤ 64 |
| `R16Test` (2) | R16 over every role, with a test-owned table; fixtures: a second signer, a wildcard writer, a second receipts writer, `kms:*` on `*` |
| `OutputsTest` | AC5 |
| `LaterTasksTest` | the attributes tasks 10 and 22 use |
| `test_t09_render.py` | D05 addresses and limits; D01 image pattern; D02 identities referenced; reserved names; IAM's 64 at the boundary; Kubernetes names; Spot |
| `ReceiptStoreTest.shouldStoreReceiptInS3ObjectLockWorm` | L19 amended: no per-object mode or date |
| `PaymentEndToEndIntegrationTest` (WORM) | the bucket default locks the receipt in COMPLIANCE mode, and deleting it is refused |
| CLI synth of both environments, with cdk-nag | AC6 |

**Mutation rows:** 36, all killed:
- C1–C27, R1–R7 and R4b (phase 6);
- G1–G2 (phase 9).

R4 first survived, and that led to the boundary test.

**Task 11 [L]:**
- The image's owner and name.
- The SSM Agent.
- Auto-recovery and stop protection.
- The issuer document.
- An assumed-role refusal.
- The SSM-transfer grant trial.
- One rendered trust in IAM.
