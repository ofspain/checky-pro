# infra · T06 · Phase 2 — Task Implementation Brief

**Task:** T6, Network stack.

**Purpose:** the VPC the three nodes live in, with no way in from the internet (L5, R14) and S3 off the internet
path.

**Scope:**
- VPC, three public subnets, internet gateway and routes.
- The S3 gateway endpoint and its policy.
- The node security group.
- The default group locked down.
- Flow logs, per OQ-T06-3.
- The config keys.
- Tests: an R14 test across all stacks; the stack's assertions.

**Out of scope:**
- Instances, the node role, the key-pair absence (task 9).
- The live scan (R15, task 11).
- In-cluster egress narrowing (Cilium, later tasks).

**Locked decisions:** L5; L6 (nothing stateful here); agents.md (security-group descriptions; `cdk diff`).

**Files:**
- `stacks/network.py`.
- The config schema, `prod.yaml` and `rehearsal.yaml`, and `render.py` targets.
- `app.REQUIRED`.
- `tests/test_t06_network.py`.
- `replacement_guard.UNGUARDED` if new types appear.
- `exports.*.json`.
- `cdk/README.md`.

## Open questions (a = recommended)

- **OQ-T06-1, the CIDR.**
  - **(a)** A new config key `network.vpc_cidr`: prod `10.20.0.0/16`, rehearsal `10.21.0.0/16`, so the two never
    overlap if ever joined. Each AZ's subnet is a `/20`, derived from it in order.
  - **(b)** A CDK default.
- **OQ-T06-2, R48 (a spec defect).**
  - SSM Agent needs AWS-managed buckets through an S3 gateway endpoint (AWS documentation above):
    `amazon-ssm-<region>` and `aws-ssm-<region>`, more for patching. R48 allows only the platform's buckets and
    ECR's.
  - **(a)** Amend R48 to: "the platform's buckets (any bucket owned by this account, by `aws:ResourceAccount`),
    the regional ECR layer bucket, and the named AWS-managed buckets SSM Agent requires
    (`amazon-ssm-<region>`, `aws-ssm-<region>`), each by exact regional name". The node OS's repository
    buckets, if any, are added by the task that chooses the OS.
    - Matching on `aws:ResourceAccount`, not on a name prefix, closes the exfiltration path a prefix leaves
      open: anyone can create `themistra-prod-x` in their own account.
    - It also frees the network stack from the data stack's names, which come later in `ORDER`.
    - To measure in phase 5: that S3 gateway endpoint policies support `aws:ResourceAccount`.
  - **(b)** Keep R48 and accept that SSM Agent updates and Command documents break.
- **OQ-T06-3, flow logs.** cdk-nag requires them (VPC7, measured).
  - **(a)** REJECT-only flow logs to CloudWatch Logs, with retention from config (14 days), and add the line to
    the cost model. The volume is tiny: R14 means almost everything rejected is internet noise. This keeps
    evidence for the R15 scan, and the log group is not a stateful type.
  - **(b)** Acknowledge VPC7 with a cost reason.
- **OQ-T06-4, the default security group.**
  - **(a)** Keep the recommended `restrictDefaultSecurityGroup`. Measure what it adds (a Lambda custom resource),
    and acknowledge its cdk-nag findings with reasons.
  - **(b)** Turn it off and live with the default group's default rules.
- **OQ-T06-5, how the cluster gets the values.** **(a)** Expose `vpc`, `subnets` and `node_sg` as attributes. The
  cluster stack's references become exports, which `exports.<env>.json` then records.
