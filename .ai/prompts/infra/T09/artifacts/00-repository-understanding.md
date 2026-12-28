# infra · T09 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **Stack order:** network → security → data → **cluster** → ops. The cluster stack may use network, security and
  data. Its own resources are not stateful under `guards.Stateful`: an `AWS::EC2::Volume` here fails synth, and a
  root volume declared inside the instance is not a separate resource.
- **What the earlier stacks give it:**
  - **Network (T6):** `vpc`, `subnets` (in AZ order, public, `MapPublicIpOnLaunch`), `node_sg`. There is no NAT, and
    nodes reach AWS with their own public address (L5). The S3 endpoint allows the platform buckets and the
    AWS-managed ones (R48).
  - **Security (T7):** `keys` (attestation, mfa-kek, platform).
    - The key policies already name `naming.role_arn(ctx, service)` for crypto (Sign) and auth (MFA). **The roles
      must be created by `naming.role_name`, with no path, and their IAM policies must also allow the actions.**
    - The platform key allows use through EC2, S3 and SSM.
  - **Data (T8):** `buckets` (receipts writer payment, observations writer crypto; backups, etcd-snapshots,
    ssm-transfer, oidc-discovery with the public objects `.well-known/openid-configuration` and `openid/v1/jwks`),
    `repositories` (five `themistra/*`), `image_push_role`.
- **Guard:** `AWS::EC2::Instance` and `AWS::IAM::Role` are `GUARDED`. `AWS::IAM::OIDCProvider` is guarded.
- **Config:** `nodes` (count, instance type, spot, root volume GB) and `aws.availability_zones`. There is no AMI,
  private-address or workload-identity key yet.
- **Consumers:**
  - Ansible (tasks 12–16) reaches nodes over SSM (`community.aws.aws_ssm`) with the `ssm-transfer` bucket. There is
    no SSH.
  - Task 12 installs the OS baseline. "OS image per config (Ubuntu 24.04 LTS arm64 recommended)" is task 12's
    text.

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `stacks/cluster.py` (shell) | three instances, the node role and instance profile, the cluster's IAM OIDC provider, one role per workload, outputs |
| `naming.role_name/role_arn` | workload-role names, used here for real |
| `config/` `nodes` | the AMI, the private addresses, the workload identities (namespace and service account per role) |
| `tests/harness.py` | `tests/test_t09_cluster.py` |

## 3. Established patterns

- Config first: nothing typed twice, and `check_literals` stays at 0.
- "Only" restrictions use `aws:PrincipalArn` denies in resource policies (T7, T8), with IAM grants on the
  principal side.
- Classify every new type for the guard. Every R-number gets a fixture proving its check can fail.

## 4. Testing conventions

As T6–T8: pytest over the templates, both environments, and mutation rows in a scratch copy.

## 5. Known gaps / unknowns

- **The AMI.** The spec names no image id, and an instance's `ImageId` change replaces the instance (guarded). How
  the image is chosen and pinned: I do not know yet. CI synth has no AWS credentials, so a deploy-time lookup cannot
  run there.
- **Namespaces and service accounts.** These are for the `system:serviceaccount:<ns>:<sa>` bindings. The spec does
  not name them; task 22 creates the ServiceAccounts later.
- **Which platform components get a workload role.** For example External Secrets (SSM), and CloudNativePG's
  backup to the backups bucket (L12). Design §4c lists ESO's endpoints; the CNPG backup identity is not named.
- **The fixed private addresses** (L2): which host address in each subnet.
- **The cluster's OIDC issuer URL**, which the IAM provider registers. It is the OIDC bucket's S3 URL (L8); its exact
  form (regional virtual-hosted) must match what kube-apiserver serves as `--service-account-issuer` (task 13).
- **Notification's SES permission.** The SES identity is deferred (FU-T08-1), so there is no identity ARN to scope
  `ses:SendEmail` to.
