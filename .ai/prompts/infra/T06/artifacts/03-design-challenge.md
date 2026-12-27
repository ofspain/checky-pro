# infra · T06 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T06 — Network stack |
| **Target** | `.ai/prompts/infra/T06/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-27 |

Adversarial review of the T06 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T6-D01 — The classification plan for the new resource types is incomplete (Medium)

- **Evidence**: The brief says "`replacement_guard.UNGUARDED` if new types appear" but does not list the types T06 will actually create beyond the already-guarded VPC/subnet/IGW/endpoint/security-group set. With the recommended flow logs (OQ-T06-3a) and `restrictDefaultSecurityGroup` (OQ-T06-4a), the stack will also create `AWS::IAM::Role`, `AWS::IAM::Policy`, `AWS::Logs::LogGroup`, `AWS::Lambda::Function` and possibly `AWS::Lambda::Permission`.
- **Issue**: `AWS::IAM::Role` is not in `GUARDED` today, but replacing a role can break the VPC's flow logs or default-group cleanup. If the brief only mentions `UNGUARDED`, a developer may silently add these types to `UNGUARDED` without considering whether they should be guarded.
- **Recommended brief amendment**: Add a "Resource types" subsection that explicitly decides each new type's classification. For example: `AWS::IAM::Role` and `AWS::IAM::Policy` for flow-log/default-SG support go in `UNGUARDED` (they can be recreated without data loss) with a written reason; `AWS::Logs::LogGroup` goes in `UNGUARDED` (not stateful). Add a corresponding test in `test_t06_network.py` that lists every synthesized type and asserts it is classified.
- **Confidence**: Medium.

### T6-D02 — The R48 amendment widens the S3 endpoint policy to every bucket in the account (Medium)

- **Evidence**: OQ-T06-2a proposes allowing "any bucket owned by this account, by `aws:ResourceAccount`" plus named AWS-managed buckets. The current R48 (spec/infra) limits access to "the platform's buckets and the regional ECR layer bucket".
- **Issue**: If the AWS account ever holds buckets that are not part of this platform (other projects, logs, backups), the `aws:ResourceAccount` condition allows the nodes to reach them. A malicious or compromised node could exfiltrate to any bucket in the same account. The brief's rationale is that matching on `aws:ResourceAccount` avoids coupling the network stack to data-stack bucket names, but it trades precision for decoupling.
- **Recommended brief amendment**: Either (1) keep the amendment but require that the platform runs in a dedicated AWS account and document that assumption as a security invariant, or (2) use a tag-based condition (e.g., `aws:ResourceTag/project = themistra`) in addition to `aws:ResourceAccount`, so only platform-tagged buckets are reachable. Measure that S3 endpoint policies support `aws:ResourceAccount` and the chosen tag condition before relying on them.
- **Confidence**: Medium.

### T6-D03 — The SSM-managed bucket list is incomplete and will grow with the OS choice (Medium)

- **Evidence**: OQ-T06-2a lists only `amazon-ssm-<region>` and `aws-ssm-<region>` for SSM Agent. The repository understanding notes that AWS documents additional buckets for patching and Distributor, and that "the node OS's repository buckets, if any, are added by the task that chooses the OS".
- **Issue**: The network stack is built before the OS is chosen (task 9). If the chosen OS needs its own repository bucket (e.g., Amazon Linux 2023, Ubuntu, Bottlerocket), the S3 endpoint policy will block package updates unless task 9 also modifies the network stack's policy. That violates the idea that each task fills its own stack.
- **Recommended brief amendment**: Decide whether the S3 endpoint policy is (a) closed now and amended by task 9, or (b) designed with an extension point from the start (e.g., a config list `network.s3_endpoint_allowed_buckets` that task 9 appends to). Document the chosen rule and add a test that fails if an allowed bucket name is missing from the rendered policy.
- **Confidence**: Medium.

### T6-D04 — The default-security-group feature adds significant hidden scope (Medium)

- **Evidence**: OQ-T06-4a recommends keeping `@aws-cdk/aws-ec2:restrictDefaultSecurityGroup` and measuring/acknowledging its cdk-nag findings. The repository understanding warns that this flag adds a Lambda-backed custom resource, an IAM role and probably cdk-nag findings.
- **Issue**: The brief treats this as a measurement/acknowledgement task, but the Lambda function, its role and its log group are real resources in the network stack. They need R39 tags, classification for the replacement guard, and possibly suppression reasons. If the Lambda's logical id or IAM policy changes with a CDK upgrade, the replacement guard may flag it.
- **Recommended brief amendment**: Make the default-SG cleanup a first-class part of the stack design: list the resources it adds, decide their classification, and require that any cdk-nag suppression carry a written reason. Add an assertion test that the default security group has no ingress or egress rules.
- **Confidence**: Medium.

### T6-D05 — Flow logs need config keys and cost-model updates that are not yet specified (Low)

- **Evidence**: OQ-T06-3a recommends reject-only flow logs to CloudWatch Logs with retention from config (14 days) and adding a line to the cost model. The brief's "Scope" lists "The config keys" but does not name them.
- **Issue**: Without explicit config keys, the renderer target, `app.REQUIRED`, the schema and the cost model cannot be updated. The retention key also needs a schema pattern and a `refuse_nulls` path.
- **Recommended brief amendment**: Name the keys, e.g., `network.vpc_cidr`, `network.flow_log_retention_days`. Add `network.flow_log_retention_days` to the CDK render target and to `app.REQUIRED`; add both to `config/schema.json`; add a cost-model entry in `tools/cost_model.py` (or document that the volume is negligible and intentionally excluded).
- **Confidence**: Low.

### T6-D06 — The subnet CIDR derivation is not specified (Low)

- **Evidence**: OQ-T06-1a proposes `network.vpc_cidr` as `/16` and "each AZ's subnet is a `/20`, derived from it in order".
- **Issue**: The brief does not say how the derivation handles environment differences, whether the subnet mask is hard-coded in code, or how it is tested. A hard-coded `/20` is acceptable but is a magic number; a test should assert the derived CIDRs equal the expected values for prod and rehearsal.
- **Recommended brief amendment**: State whether the subnet size is config (`network.public_subnet_size`) or code. If it is code, add a unit test that pins the derived CIDRs. Ensure the derivation cannot produce overlapping CIDRs if the number of AZs changes.
- **Confidence**: Low.

### T6-D07 — The export shape for cross-stack references is not decided (Low)

- **Evidence**: OQ-T06-5a says to expose `vpc`, `subnets` and `node_sg` as attributes; the cluster stack's references become exports recorded in `exports.<env>.json`.
- **Issue**: CloudFormation exports must be strings. The brief does not say whether subnets are exported as one comma-separated value or one export per AZ. The choice affects how the cluster stack reads them and how `exports.<env>.json` is reviewed.
- **Recommended brief amendment**: Specify the export shape: e.g., one export `NetworkVpcId`, one export `NetworkSubnetIds` (comma-joined), and one export `NetworkNodeSecurityGroupId`. Add a test that asserts these exports exist and that removing one fails the export-drift test.
- **Confidence**: Low.

### T6-D08 — No rule is stated for removing or changing an export (Low)

- **Evidence**: The repository understanding and T05 design challenge warn that removing a used export creates a "deadly embrace" requiring a two-step deploy.
- **Issue**: T06 will create the first real exports. The brief does not tell tasks 7–10 how to modify them safely.
- **Recommended brief amendment**: Add a rule in `cdk/README.md` and in the brief: exports may only be added in one release; removing or renaming an export requires a two-step deploy (add the new reference, deploy both stacks, then remove the old export in a second commit/deploy).
- **Confidence**: Low.

### T6-D09 — The egress rule for the node security group will trigger cdk-nag (Low)

- **Evidence**: AC3 says the node security group allows egress. cdk-nag `AwsSolutions-EC23` flags a security group with egress to `0.0.0.0/0`. The brief says egress is allowed and will be narrowed by Cilium later.
- **Issue**: The brief does not say how to handle the cdk-nag finding. If it is acknowledged, the reason must be written. If it is suppressed by restricting egress, the cluster may not be able to pull images until task 14/17.
- **Recommended brief amendment**: Explicitly require an acknowledgement with the reason "egress is intentionally open at the security-group layer; intra-cluster and internet egress are enforced by Cilium network policy in tasks 14/17". Add a test that asserts the acknowledgement is present.
- **Confidence**: Low.

### T6-D10 — The R14 test is described but not scoped to the right resource set (Low)

- **Evidence**: The brief says "Tests: an R14 test across all stacks". AC4 says no ingress from `0.0.0.0/0` or `::/0` in any security group or rule resource.
- **Issue**: The brief does not say whether the test also covers `AWS::EC2::SecurityGroupEgress` rules, `AWS::EC2::SecurityGroupIngress` rules, or `AWS::EC2::NetworkAclEntry`. It also does not say whether the test is a shared harness helper that later stacks use, or a one-off in `test_t06_network.py`.
- **Recommended brief amendment**: Define the R14 harness helper (e.g., `harness.assert_no_ingress_from_cidr(env, cidrs)`), list the resource types it inspects, and require every stack's test file to call it. Add the helper to `tests/harness.py`.
- **Confidence**: Low.

### T6-D11 — The IGW and public subnets create public IPv4 cost that is counted but not tested (Low)

- **Evidence**: The repository understanding notes cost §4d counts three public IPv4 addresses. The brief says AC2 counts it.
- **Issue**: The brief does not say how to ensure instances get public IPs (e.g., `mapPublicIpOnLaunch`) or how the cost model stays accurate when the config changes.
- **Recommended brief amendment**: Add assertions that each subnet has `MapPublicIpOnLaunch: true` and that the cost model reads `nodes.count` and the public-IPv4 price. Add a test that fails if the cost model does not account for `nodes.count` public IPs.
- **Confidence**: Low.

### T6-D12 — The S3 gateway endpoint policy must be rendered without typing bucket names in code (Low)

- **Evidence**: AC5 says the endpoint policy is limited per R48. AC8 says every network value comes from config and `check_literals` stays at 0.
- **Issue**: If the policy references the ECR layer bucket or AWS-managed SSM bucket names, those names contain the region string. The region already comes from config, but the bucket name patterns (`prod-<region>-starport-layer-bucket`, `amazon-ssm-<region>`) would be typed in code.
- **Recommended brief amendment**: Either put the full allowed bucket name patterns in config (`network.s3_endpoint_allowed_buckets`) or put only the region in config and derive the names with a small, tested helper. In either case, add a test that the rendered policy contains no literal region string outside the expected patterns, and run `check_literals.py` to verify.
- **Confidence**: Low.

---

## Open Questions

- D02 and D03 together determine the S3 endpoint policy: how wide it is, how it handles future OS buckets, and whether it relies on account-wide access.
- D04 and D05 determine how much hidden infrastructure the network stack carries (Lambda, logs, IAM) and how it is classified and costed.
- D07 and D08 determine the cross-stack contract with the cluster stack and the safe-evolution rules.

## Sources

- `.ai/prompts/infra/T06/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T06/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T06/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/app.py` (T05 base)
- `infra/platform/cdk/stacks/network.py` (empty shell)
- `infra/platform/cdk/stacks/guards.py`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/tools/render.py`
- `infra/platform/config/prod.yaml`
- `infra/platform/config/rehearsal.yaml`
- `infra/platform/config/schema.json`
- `spec/infra` L5, R14, R48, R35, L16
