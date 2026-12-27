# infra · T06 · Phase 0 — Repository Understanding

## What T06 builds into (T05, closed 2026-12-27)

- **`cdk/stacks/network.py`.** `NetworkStack(PlatformStack)`, `NAME = "network"`, with no dependencies and no
  termination protection. It is empty today and acknowledged for F0001 only while empty.
- **Inherited guards:**
  - R39 tags.
  - R11/L6: no stateful type may live here, so no bucket or volume.
  - cdk-nag AwsSolutions; CloudFormation template validation as errors.
  - All recommended feature flags, including `restrictDefaultSecurityGroup` and `explicitStackTags`.
  - `ORDER`: cluster and ops may reference network, and network may reference no stack.
  - `exports.<env>.json` is committed.
  - Every resource type must be in `replacement_guard.GUARDED` or `UNGUARDED`.
- **`GUARDED` already covers** `AWS::EC2::VPC`, `Subnet`, `RouteTable`, `InternetGateway`, `VPCEndpoint` and
  `SecurityGroup`.
- **Config.** `aws.region` (eu-west-1) and `aws.availability_zones` (three) are in the context. There is **no
  CIDR anywhere in the config**.
- **Measured at T05:** an empty `CfnVPC` in a stack draws cdk-nag **AwsSolutions-VPC7** (no flow log).

## Spec facts that bind T06

- **L5:**
  - Public subnets only, no NAT gateway.
  - No inbound rule from outside the VPC.
  - The only public entry is the Cloudflare Tunnel, which dials out.
  - One S3 gateway endpoint; no interface endpoints.
- **R14:** no security-group rule from `0.0.0.0/0` or `::/0`; SSM Session Manager only; no SSH key pair.
- **R15:** the live external scan is [L], at task 11.
- **R48:** the S3 gateway endpoint policy allows only the platform's buckets and the regional ECR layer bucket.
- **agents.md:**
  - Never edit a security-group description: `GroupDescription` replaces the group, and can replace the
    instance and its disk (2026-11-26).
  - Read `cdk diff`.
- **Cost:** design §4d counts 3 public IPv4 addresses (USD 10.95). It does **not** count flow logs.

## Risks seen

- **SG description.** The node security group's description is written once and never changed. A test should pin
  its exact text, so a change fails a unit test as well as the replacement guard.
- **Default security group.** `restrictDefaultSecurityGroup` makes CDK add a Lambda-backed custom resource that
  strips the VPC default group's rules. That adds a Lambda, an IAM role and probably cdk-nag findings to this
  stack.
- **R48 and the network-first order.**
  - The network stack cannot reference the data stack's buckets, which come later.
  - Measured from AWS's documentation (2026-12-27): SSM Agent needs AWS-managed buckets through an S3 gateway
    endpoint: `amazon-ssm-<region>` (agent updates) and `aws-ssm-<region>` (Command documents; others for
    patching and Distributor). R48's list ("only the platform's buckets and the ECR layer bucket") would break
    them.
  - Source: https://docs.aws.amazon.com/systems-manager/latest/userguide/ssm-agent-minimum-s3-permissions.html.
    The ECR layer bucket is `prod-<region>-starport-layer-bucket`
    (https://docs.aws.amazon.com/AmazonECR/latest/userguide/vpc-endpoints.html).
