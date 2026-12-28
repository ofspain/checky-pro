# infra · T09 · Phase 2 — Task Implementation Brief

**Task:** T9, Cluster stack.

**Purpose:** the three nodes and every AWS identity that the nodes and the workloads use. With T7's and T8's
resource policies, these identities make R16 hold.

**Scope:**
- **In:**
  - Three EC2 instances (L2), with root volumes (R13).
  - The node role and instance profile (L8).
  - The cluster's IAM OIDC provider.
  - The workload roles (R16) and their policies.
  - Inventory outputs, the config keys, and the tests.
- **Out:**
  - The OS baseline, kubeadm, the issuer documents (tasks 12–13).
  - The ServiceAccounts (task 22).
  - The NetworkPolicy half of R17.
  - Deploying (task 11).
  - SES sending until Q6 (FU-T08-1).

**Business Rules:** R16; R17 (IMDS); R13; R15; R35; R39.

**Locked Decisions:** L2; L5; L6; L8; L13; agents.md.

**Dependencies:**
- `deps["network"]` (`vpc`, `subnets`, `node_sg`), `deps["security"].keys`, `deps["data"]` (`buckets`,
  `repositories`).
- `naming.role_name` and `naming.role_arn`.

**Inputs:**
- `config/<env>.yaml`: `nodes` (with the AMI and the private addresses, per OQ-T09-1/4), and the workload identities
  (OQ-T09-2/3).
- The issuer URL (OQ-T09-5).

**Outputs:** per-node instance id, AZ and private address, as `CfnOutput`s, for the inventory. The instance and role
attributes are for task 10 (alarms).

**State Changes:** none until task 11.

**Files to Create:** `cdk/tests/test_t09_cluster.py`.

**Files to Modify:**
- `stacks/cluster.py`, `stacks/naming.py`.
- The config schema, `prod.yaml` and `rehearsal.yaml`, and `render.py`.
- `app.REQUIRED`, `replacement_guard.py`, `exports.*.json`, `cdk/README.md`.

**Files NOT to Modify:**
- `spec/`.
- `stacks/{network,security,data}.py`, unless a reference needs an attribute.
- The services.
- `infra/deploy/secrets/`.

**Acceptance Criteria:** AC1–AC6 (phase 1).

**Required Tests:**
- Instance properties per node.
- Root-volume encryption.
- The node role's exact statements.
- Per workload role: its exact trust and its exact permissions.
- R16 with fixtures.
- The outputs.
- Both environments; mutation rows.

**Constraints:**
- No AMI id, ARN, address or account typed in code.
- No path on any role.
- No SSH, key pair or user-data secret.
- An instance is never replaced by an ordinary change (guarded).
- The workload roles use `StringEquals` on `sub` and `aud`.

**Open Questions:** OQ-T09-1 to OQ-T09-6 (phase 1), all for phase 3. OQ-T09-2's names become a contract with task 22.
