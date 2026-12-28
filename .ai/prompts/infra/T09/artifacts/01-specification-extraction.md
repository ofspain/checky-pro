# infra · T09 · Phase 1 — Specification Extraction

## Business Rules

- **R16:** each service's role is bound to exactly its `system:serviceaccount:<ns>:<sa>`. With T7's key policies and
  T8's bucket policies, only crypto can sign, only auth can use the MFA key, only payment writes receipts and only
  crypto writes observations. [S][L]
- **R17:** IMDSv2 required, hop limit 1, so a pod cannot get the node's credentials. The NetworkPolicy half is a later
  task. [S][L]
- **R13:** root volumes encrypted (the platform key).
- **R15:** no inbound path (no key pair, no SSH; the node group from T6).
- **R39:** tags (inherited).
- **R35:** every value from config.

## Locked Decisions

- **L2:** three m7g.large, one per AZ.
  - Fixed instances, not an Auto Scaling group, each with a fixed private address.
  - IMDSv2 only, hop limit 1.
  - Termination and stop protection.
  - EC2 simplified automatic recovery on.
  - Account, region, instance type, AZs and sizes are config.
- **L5:** public subnets, no NAT.
- **L8:** the cluster is its own OIDC issuer (the public S3 discovery documents), registered as an IAM OIDC provider.
  - One role per service, bound to its service account.
  - The node role holds only ECR pull, SSM, EBS CSI volume actions on tagged volumes, and the etcd-snapshot prefix.
- **L6:** the cluster stack holds nothing stateful (data is on CSI volumes with `Retain`, created by Kubernetes, not
  CloudFormation).
- **L13:** ESO reads SSM.
- **agents.md:** no SSH; `cdk diff` first; never edit a security-group description.

## Files involved

- Extend: `stacks/cluster.py`, `stacks/naming.py`, `config/{schema.json,prod.yaml,rehearsal.yaml}`, `tools/render.py`,
  `cdk/app.py` `REQUIRED`, `replacement_guard.py` (new types), `exports.*.json`, `cdk/README.md`.
- New: `cdk/tests/test_t09_cluster.py`.

## Dependencies

- T6's `vpc`, `subnets` and `node_sg`; T7's `keys` and `naming.role_*`; T8's `buckets` and `repositories`.
- Task 12 picks the OS (Ubuntu 24.04 arm64 recommended), task 13 the issuer flag, task 22 the ServiceAccounts.

## Acceptance Criteria

- **AC1 (L2):** three instances, one per subnet, of the config type, each with the config private address, and:
  - IMDSv2 required with hop limit 1;
  - `DisableApiTermination` and `DisableApiStop`;
  - automatic recovery on;
  - no key pair;
  - the node security group;
  - a public address (L5).
- **AC2 (R13):** gp3 root volumes of the config size, encrypted with the platform key, deleted with the instance (not
  data).
- **AC3 (L8):** the node role and instance profile, with exactly ECR pull, SSM core, EBS CSI on tagged volumes, the
  etcd-snapshot bucket, and the SSM-transfer bucket for Ansible.
- **AC4 (L8, R16):** the cluster's IAM OIDC provider (the discovery bucket's URL, audience `sts.amazonaws.com`).
  - One role per workload, named `naming.role_name`, trusted only by its `system:serviceaccount:<ns>:<sa>` with
    `StringEquals`.
  - Each role has only its permissions: crypto signs and writes observations; auth uses the MFA key; payment writes
    receipts; notification sends email; plus the platform components that need AWS.
- **AC5:** outputs for the Ansible inventory: per node, its instance id, AZ and private address.
- **AC6:** cdk-nag is clean with reasoned acknowledgements; every type is classified; the exports are recorded.

## Tests required

- Per R16 role: the exact trust (`sub`, `aud`); exactly its actions and resources.
- A fixture granting a second role `kms:Sign` must be found, here or through T7's deny.
- IMDS, protection, recovery and no key pair, per instance; the root-volume encryption key.
- The node role's exact statements. Both environments.

## Open Questions

- **OQ-T09-1:** how the AMI is chosen and pinned. An `ImageId` change replaces the instance, and CI has no
  credentials for a lookup.
- **OQ-T09-2:** the namespace and service account per workload role, a contract with task 22.
- **OQ-T09-3:** which platform components get roles (ESO; CloudNativePG's backup), and their permissions.
- **OQ-T09-4:** the fixed private address in each subnet.
- **OQ-T09-5:** the issuer URL form, which must equal task 13's `--service-account-issuer`.
- **OQ-T09-6:** notification's SES permission while the identity is deferred (FU-T08-1).
