# infra · T09 · Phase 5 — Implementation Plan

1. **Spec v0.3.7.** Owner amendments: L18 and Q1 (on demand), L19 (payment and the bucket lock).
2. **Payment:**
   - `ReceiptStore.buildPutRequest` drops the lock mode and date.
   - `ReceiptStoreTest` asserts that neither is set (the named test keeps its name). The 7-year date test is
     removed.
   - The end-to-end test's bucket gets a compliance default retention, as production and `infra/local` have.
   - Run `ReceiptStoreTest`, `ReceiptStoreObjectLockIntegrationTest`, `PaymentEndToEndIntegrationTest` and
     `ArchitectureTest`.
3. **Config:**
   - `nodes.ami_id` and `nodes.host_offset`; `spot_allowed` is `const false`.
   - `identities`.
   - Schema patterns.
4. **render.py:**
   - `node_addresses()`.
   - The cross-field checks: key users and writers are identities, reserved names, the 64-character limit, usable
     addresses.
   - `nodes.ami_id` is a literal.
5. **naming.parameter_path.**
6. **stacks/cluster.py:**
   - The node role, profile and launch template.
   - Three `CfnInstance`s.
   - The provider and the issuer output.
   - The workload roles (`CfnJson` trust), grants and outputs.
   - The nag acknowledgements (IAM4, IAM5, EC28, W9010).
7. **The guard:** InstanceProfile, LaunchTemplate and `Custom::AWSCDKCfnJson` are UNGUARDED, each with a reason.
8. **Exports:** `write_exports.py`; T08's outputs test ignores CDK's export outputs.
9. **Tests:** `cdk/tests/test_t09_cluster.py`, `tools/tests/test_t09_render.py`, and T02's Spot test.
10. **README:** the cluster section (the contract table, the image procedure, task 11 [L]); config/README's
    environments.
11. **Checks:** both suites, the CLI synth of both environments, render `--check` and check_literals.
12. **Mutation rows** in a scratch copy, reading each killing case.
