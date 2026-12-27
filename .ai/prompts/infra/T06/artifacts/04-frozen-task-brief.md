# infra · T06 · Phase 4 — Frozen Task Brief

Frozen 2026-12-27. **The owner amended R48** (spec v0.3.6), choosing "Amend R48, exact names". Every other
question was frozen on its recommendation. Kimi's phase-3 findings were checked against the source and folded in.

## Decisions

- **D01 (OQ-T06-1 a, T6-D06): config keys** in the `network:` section, in the schema, the renderer's cdk target
  and `app.REQUIRED`:

  | Key | prod | rehearsal |
  |---|---|---|
  | `vpc_cidr` | `10.20.0.0/16` | `10.21.0.0/16` |
  | `subnet_prefix` | 20 | 20 |
  | `flow_log_retention_days` | 14 | 14 |

  - Subnet *i* is the *i*-th `/subnet_prefix` of the VPC CIDR, in the order of `aws.availability_zones`, computed
    with `ipaddress`.
  - A test pins the derived CIDRs for both environments, and proves that two AZs can never get the same CIDR.
- **D02 (OQ-T06-2, the owner; T6-D02, D03, D12): the S3 gateway endpoint policy (R48, v0.3.6).**
  - **Config:**
    - `data.buckets`: the platform's bucket purposes (`receipts`, `observations`, `backups`, `etcd-snapshots`,
      `ssm-transfer`, `oidc-discovery`, `cloudtrail`).
    - `network.s3_endpoint_aws_buckets`: AWS-managed bucket name templates, `{region}` substituted
      (`prod-{region}-starport-layer-bucket`, `amazon-ssm-{region}`, `aws-ssm-{region}`).
  - **Naming:** a platform bucket's name is `themistra-<env>-<purpose>-<account id>`, built by one helper in
    `stacks/naming.py` that task 8 must also use. Its test asserts that every bucket it creates comes from that
    helper and that list.
  - **Statement 1:** `s3:*` on exactly those bucket ARNs and their objects, with the condition
    `aws:ResourceAccount` = this account. The account is a deploy-time token, and a squatted name in another
    account is refused. To measure in phase 5, from AWS's documentation: `aws:ResourceAccount` in an S3 gateway
    endpoint policy.
  - **Statement 2:** `s3:GetObject` on the AWS-managed buckets' objects, by exact name.
  - **Nothing else is allowed.** The default full-access statement is gone.
  - **Bucket names come from config:** none is typed in code, so `check_literals` stays at 0.
- **D03 (OQ-T06-3 a, T6-D05): flow logs.**
  - REJECT traffic only, to a CloudWatch log group with `flow_log_retention_days` retention, through its own
    delivery role.
  - The cost model gains a CloudWatch Logs line. Its rate is measured from the price list as T01 did; its
    quantity is an estimate, re-measured at T27.
- **D04 (OQ-T06-4 a, T6-D04): the default security group.**
  - Keep `restrictDefaultSecurityGroup`.
  - Phase 5 measures and lists what it adds: a custom resource, a Lambda and a role.
  - Every cdk-nag finding it draws is acknowledged with a reason.
  - A test asserts that the custom resource strips the default group's rules.
- **D05 (T6-D01): every new type classified in the same commit.**
  - **`GUARDED`:** VPC, subnet, route table, internet gateway, VPC endpoint and security group, as today, plus
    `AWS::EC2::VPCGatewayAttachment`. Replacing it cuts every node's internet path.
  - **`UNGUARDED`, with reasons:** the IAM role and policy, the log group (it holds REJECT flow logs only, kept
    for 14 days, and is not evidence that must survive), the flow log, routes, route-table associations, and the
    custom resource and its Lambda.
  - The T05 classification test enforces all of it.
- **D06 (OQ-T06-5 a, T6-D07, D08): values for the cluster stack.**
  - `NetworkStack` exposes `vpc`, `subnets` (one per AZ, in AZ order) and `node_sg`.
  - CDK creates one export per value the cluster stack uses. `exports.<env>.json` records them when task 9 adds
    the references; T06 itself exports nothing.
  - The two-step rule for removing an export is already in `cdk/README.md` (T05).
- **D07 (T6-D10): the R14 helper.**
  - `harness.internet_ingress(env)` returns every ingress from `0.0.0.0/0` or `::/0`, in any stack.
  - It reads: `SecurityGroupIngress` inside `AWS::EC2::SecurityGroup`; `AWS::EC2::SecurityGroupIngress`;
    `AWS::EC2::NetworkAclEntry` with `Egress` false.
  - One test requires the result to be empty for both environments, so tasks 9 and 10 inherit it.
  - A fixture group that opens 443 to the world must be found.
- **D08 (T6-D09): node group egress.**
  - Egress is open at the security-group layer. Cilium narrows it in-cluster (design §4a), and SSM, ECR, AWS APIs
    and RPC providers are reached over the internet path (L5).
  - If cdk-nag flags it, the acknowledgement says exactly that. This is measured in phase 5.
  - The description is pinned by a test, and is never edited (agents.md).
- **D09 (T6-D11):** every subnet has `MapPublicIpOnLaunch: true` (test). The cost model already counts one public
  IPv4 per node, from `nodes.count` (`cost_model.py:110`).

## Acceptance criteria

The criteria from 01 stand, with these amendments:
- **AC5** is R48 as amended, per D02.
- **AC7** includes D05.
