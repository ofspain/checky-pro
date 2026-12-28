# infra · T09 · Phase 13 — PR Preparation

**Commit title:** `infra(T09): cluster stack — three fixed nodes, node role, cluster issuer, one role per workload`

**Commit message:**
```
Three on-demand m7g nodes, one per AZ. Each has a fixed derived address, IMDSv2 with hop limit 1, termination
protection, and stop protection and auto-recovery from a launch template. Root volumes are gp3 on the platform
key. There is no key pair and no user data, and the image is pinned in config.

The node role holds only ECR pull, the SSM Agent policy, EBS CSI on tagged volumes and the three nodes, and its
two buckets. It is denied the platform's SSM parameters.

The cluster's IAM OIDC provider is the OIDC bucket's regional URL, an output for task 13. Six workload roles are
each trusted by exactly one service account and hold only their own permissions.

Owner amendments (spec v0.3.7): rehearsal runs on demand; payment's receipts take the bucket's default Object
Lock.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

**Files changed:**
- `cdk/stacks/cluster.py`, `cdk/stacks/naming.py`, `cdk/app.py`, `cdk/exports.*.json`, `cdk/generated/context.*.json`
- `cdk/tests/test_t09_cluster.py`, `cdk/tests/test_t08_data.py` (outputs filter)
- `config/{prod,rehearsal}.yaml`, `config/schema.json`, `config/README.md`
- `tools/render.py`, `tools/replacement_guard.py`, the generated values
- `tools/tests/test_t09_render.py`, `tools/tests/test_t02_tools.py`
- `cdk/README.md`
- `spec/infra/{design,package}.md` (v0.3.7)
- `services/payment`: `ReceiptStore.java`, `ReceiptStoreTest.java`, `PaymentEndToEndIntegrationTest.java`

**Testing performed:**
- cdk tests: 121 passed. Tool tests: 135 passed, 9 skipped.
- CLI synth of both environments, with cdk-nag: exit 0, no warnings.
- Render `--check` and check_literals are clean.
- Payment: `ReceiptStoreTest`, `ReceiptStoreObjectLockIntegrationTest`, `PaymentEndToEndIntegrationTest` and
  `ArchitectureTest`, 57 tests, 0 failures (Docker).
- 36 mutation rows, all killed, with clean controls. R4 first survived, and that led to the boundary test.

**Specification references:** task 9; L2; L5; L6; L8; L12; L13; L18 and L19 (amended); Q1 (amended); R13; R15;
R16; R17; R35; frozen D01–D12; phase-8 IR01–IR08; phase-11 T01–T08.

**Follow-ups:**
- **FU-T08-1 (owner):** notification's `ses:SendEmail` once the identity exists.
- **Task 11 [L]:**
  - The image (owner, name, root device).
  - The SSM Agent.
  - Auto-recovery and stop protection.
  - The issuer document.
  - The trust, assumed and refused.
  - A PVC.
  - The SSM-transfer grant trial.
- **Task 13:** `--service-account-issuer` from the output, and upload the two documents.
- **Task 16:** the replace-node runbook lifts termination and stop protection first.
- **Task 17:** the StorageClass names the platform key.
- **Tasks 20 and 22:** the identity names (README table).
- **NetworkPolicy task:** drop the EBS CSI controller's `sts`.
