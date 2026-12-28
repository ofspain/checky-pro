# infra · T09 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-28). Spec v0.3.7.

**Owner decisions (2026-12-28):**
- **Rehearsal on demand (Recommended).** L18 and Q1 are amended: Spot is no longer allowed in rehearsal. AWS: "You
  can't enable stop protection for Spot Instances" and "You can't enable termination protection for Spot
  Instances", and L2 requires both.
- **Use the bucket's lock (Recommended).** L19 is amended: payment stops sending a per-object Object Lock mode and
  retain-until date (`ReceiptStore.java:76`, `:182`, compliance for 7 years). S3 then applies the bucket default from
  Q5. As written, any receipt written in rehearsal was locked for 7 years, so the bucket could never be deleted and
  R45's rebuild would fail on its fixed name. This change is done in T9.

Every other decision is frozen on its recommended disposition. The Phase 2 TIB stands, except as amended below.

## Measured before freezing

- **CloudFormation:**
  - SSM-typed parameters: "CloudFormation always retrieves the latest value".
  - `AWS::EC2::Instance`:
    - `ImageId`, `PrivateIpAddress` and `LaunchTemplate` require Replacement.
    - `IamInstanceProfile`, `MetadataOptions` and `DisableApiTermination` update with no interruption.
    - `BlockDeviceMappings` has some interruptions.
    - The instance has no `DisableApiStop` property (CDK 2.279's `CfnInstance` agrees). `DisableApiStop` and
      `MaintenanceOptions` exist only in launch-template data, where each updates with no interruption.
- **EC2:**
  - "Simplified automatic recovery is enabled by default when you launch a supported instance", and M7g is listed.
  - No instance-store volumes are used.
- **Canonical's image stream** (`cloud-images.ubuntu.com/releases/streams/v1/com.ubuntu.cloud:released:aws.json`,
  downloaded to the scratchpad): `com.ubuntu.cloud:server:24.04:arm64`, version `20261218`, eu-west-1, hvm, ssd-gp3,
  is `ami-0d6164a3c15a96824`.
- **SSM Agent:** preinstalled on "Ubuntu Server … 24.04 LTS" (the page names no architecture, so this is [L] at task
  11).
- **AmazonEBSCSIDriverPolicy v16:** read in full. It is the source of the node role's EBS statements below.
- **amazon-eks-pod-identity-webhook:**
  - The default audience is `sts.amazonaws.com`.
  - The service-account annotation is `eks.amazonaws.com/role-arn`.
  - It injects `AWS_ROLE_ARN` and `AWS_WEB_IDENTITY_TOKEN_FILE`.
- **IAM:** a role name has at most 64 characters.
- **The services' AWS calls** (from source):
  - auth: `GenerateDataKey` and `Decrypt`.
  - crypto: `Sign`, `GetPublicKey`, and `PutObject` (observations).
  - payment: `PutObject`, `GetObject` and `ListObjectsV2` (receipts).
  - notification: SES, deferred.
- **The demo's node role** had read/write on its SSM-transfer bucket, and Ansible over `aws_ssm` worked with it. The
  plugin source could not be fetched (404), so whether the host needs it is [L].

## Decisions on the design challenge

| ID | Decision | Frozen |
|---|---|---|
| D01 AMI from SSM parameter | **Reject** | The latest value is fetched at every update, and `ImageId` is a replacement. So every Canonical release would replace all three nodes, or the guard would block every deploy. **Frozen:** `nodes.ami_id`, pinned in config (`^ami-[0-9a-f]{17}$`), `ami-0d6164a3c15a96824`. Changing it is a guarded node replacement by runbook. Patches come from task 12's unattended upgrades. README: how to read the next id from Canonical's stream. Task 11 [L]: `DescribeImages` shows owner `099720109477` and the noble arm64 name |
| D02 identities | **Accept** | `workload_identities: {<name>: {namespace, service_account}}`. auth, crypto, payment and notification each use namespace and service account equal to their name. `external-secrets` uses `external-secrets/external-secrets`. `postgres-backup` uses `postgres/postgres`, the service account CNPG creates for a Cluster named `postgres`. These are a contract with tasks 20 and 22, written into the README. Render checks that `security.key_users` and `data.bucket_writers` name keys of this map |
| D03 platform identities | **Accept** | external-secrets and postgres-backup, with permissions as below |
| D04 issuer URL | **Accept** | `https://<oidc-discovery bucket regional domain name>`, the provider's `Url`, and a `ServiceAccountIssuer` output for task 13. Task 11 [L]: the live discovery document's `issuer` equals it |
| D05 addresses | **Accept, derived** | Not a typed list: each node's address is its subnet's network plus `nodes.host_offset` (10). Render refuses an offset below 4, or one that reaches the subnet's last address |
| D06 SES | **Accept (a)** | notification gets a role with no policy. A test asserts no `ses:` action. FU-T08-1 adds `ses:SendEmail` on the identity |
| D07 Spot | **Owner: on demand** | `nodes.spot_allowed` is `const false` for every environment in the schema, and rehearsal is set to false. No market options |
| D08 EBS CSI split | **Reject** | L8 (LOCKED): the node role holds the EBS CSI volume actions, and the controller reaches them through IMDS. The node plugin takes its metadata from the Kubernetes API and makes no AWS call. Design §4c's `sts` for the controller is unused, which is the NetworkPolicy task's to drop |
| D09 types | **Accept** | `AWS::IAM::InstanceProfile`, `AWS::EC2::LaunchTemplate` and `AWS::IAM::Policy` are **UNGUARDED**. A new profile updates the instance with no interruption; a new template version shows up as an instance replacement, which is guarded |
| D10 names | **Accept** | Each role is `naming.role_name(ctx, <identity>)`. The schema keeps the identity to `^[a-z][a-z0-9-]{1,30}$`. A test checks every name is at most 64 characters |
| D11 exports | **Accept** | The first network and data exports. `write_exports.py` is rerun, and the export list is reviewed in the README |
| D12 thumbprint | **Reject** | As T08's IR01: IAM validates with its trusted CAs; no `ThumbprintList` |

## Frozen design

- **Instances.** One `CfnInstance` per AZ, in `deps.network.subnets[i]`, with:
  - `ImageId` from config, the config instance type and the node security group;
  - the derived `PrivateIpAddress`;
  - `MetadataOptions` set to required tokens, hop limit 1, endpoint enabled;
  - `DisableApiTermination` true;
  - no `KeyName` and no `UserData`;
  - the instance profile;
  - a root `/dev/sda1` gp3 volume of `nodes.root_volume_gb`, encrypted with the platform key, `DeleteOnTermination`;
  - a launch template holding only `DisableApiStop: true` and `MaintenanceOptions.AutoRecovery: default`;
  - a `Name` tag `<project>-<env>-node-<az>`.
- **Node role** (one, through one instance profile):
  - ECR: `GetAuthorizationToken` on `*`, plus `BatchGetImage`, `GetDownloadUrlForLayer` and
    `BatchCheckLayerAvailability` on the five repositories.
  - `AmazonSSMManagedInstanceCore` (IAM4 acknowledged).
  - EBS CSI, from AmazonEBSCSIDriverPolicy without the snapshot actions. Nothing here uses EBS snapshots.
    - Describe actions on `*`.
    - `CreateVolume` only with `aws:RequestTag/ebs.csi.aws.com/cluster = true`.
    - `CreateTags` only with `ec2:CreateAction = CreateVolume`.
    - `AttachVolume`, `DetachVolume`, `ModifyVolume` and `DeleteVolume` on volumes only with
      `ec2:ResourceTag/ebs.csi.aws.com/cluster = true`.
    - `AttachVolume` and `DetachVolume` on the three instances' ARNs.
    - The platform key through `ec2.<region>`: `CreateGrant` (only `GrantIsForAWSResource`),
      `GenerateDataKeyWithoutPlaintext`, `Decrypt`, `ReEncrypt*` and `DescribeKey`.
  - etcd snapshots: `PutObject`, `GetObject` and `DeleteObject` on the bucket's objects, `ListBucket` on it.
  - SSM transfer: `PutObject`, `GetObject` and `DeleteObject` on the objects (demo precedent; [L]).
  - The platform key through `s3.<region>`: `GenerateDataKey` and `Decrypt`.
- **Cluster OIDC provider:** `Url` as D04, audience `sts.amazonaws.com`, no thumbprint.
- **Workload roles:** `naming.role_name`, no path, 1 h sessions.
  - Trust: `sts:AssumeRoleWithWebIdentity` from the cluster provider, with `StringEquals` on `<issuer host>:sub` =
    `system:serviceaccount:<ns>:<sa>` and on `<issuer host>:aud` = `sts.amazonaws.com`. `CfnJson` carries the
    token keys.
  - auth: `kms:GenerateDataKey` and `kms:Decrypt` on mfa-kek.
  - crypto: `kms:Sign` and `kms:GetPublicKey` on attestation. `s3:PutObject` on observations, with `GenerateDataKey`
    on the platform key through s3.
  - payment: `s3:PutObject` and `s3:GetObject` on receipts, `s3:ListBucket` on it, with `GenerateDataKey` and
    `Decrypt` on the platform key through s3.
  - notification: none (D06).
  - external-secrets: `ssm:GetParameter`, `GetParameters` and `GetParametersByPath` on
    `parameter/<project>/<env>/*` (`naming.parameter_path`, a contract with tasks 13 and 22). `kms:Decrypt` on the
    platform key through `ssm.<region>`.
  - postgres-backup: `PutObject`, `GetObject` and `DeleteObject` on backups, `ListBucket` and `GetBucketLocation`
    on it, with `GenerateDataKey` and `Decrypt` through s3.
- **R16 check.** A test-owned table of who may call each restricted action: `kms:Sign` crypto only, the mfa-kek
  actions auth only, receipts `PutObject` payment only, observations `PutObject` crypto only. It is checked over
  every role in the template, with breach fixtures.
- **Outputs (plain):** per node `InstanceId`, `AvailabilityZone` and `PrivateIp`, plus `ServiceAccountIssuer`.
- **Payment (L19 amendment):** `buildPutRequest` drops `objectLockMode` and `objectLockRetainUntilDate`. A unit test
  asserts the request has neither. Nothing else in payment changes.

## Acceptance criteria (amended)

- **AC1:** add the launch template's stop protection and auto-recovery, the pinned image, the derived address, and
  on-demand in both environments.
- **AC3:** the node role as frozen above.
- **AC4:** the six identities as frozen above.
- **AC5:** add the issuer output.
- **AC7 (new):** payment's put carries no lock headers.

**Task 11 [L]:**
- The AMI's owner and name.
- The SSM Agent running on arm64.
- Auto-recovery shown as `default`.
- Whether the SSM-transfer grant can be removed.
- The issuer document matches the provider.
- An assumed workload session is refused another service's key.
