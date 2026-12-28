# CDK (Python)

Every AWS resource (spec/infra L4). `app.py` reads `generated/context.<env>.json`, which `tools/render.py` writes
from the config, and builds five stacks per environment, `themistra-<env>-{network,security,data,cluster,ops}`.
Tasks 6–10 fill one each.

    pip install -r requirements.txt && cdk synth -c env=prod

## Rules each stack inherits (T5)

- **Order.** `app.ORDER` lists the stacks each may use, and `PlatformStack.deps` holds exactly those. A
  reference or dependency outside the order fails synth.
- **Stateful stacks.** security and data have termination protection (L6).
- **R39.** Every taggable resource carries `project`, `environment` and `owner-stack` (its stack's name), or
  synth fails (`stacks/guards.py`).
- **R11 and L6.** An S3 bucket, KMS key, ECR repository or EBS volume must be `RETAIN` on delete and on
  replacement, and must be in the security or data stack. There is no opt-out: an exception is a spec change.
- **cdk-nag.** AwsSolutions runs as a validation plugin, so any finding fails synth.
- **Feature flags.** `cdk.json` sets every recommended flag of aws-cdk-lib 2.279.0 to its recommended value,
  adopted before anything was deployed: setting a flag later can change a deployed template. The exceptions, each
  with its reason, are in `flags.py`:
  - `defaultCrossStackReferences` stays `strong` (CloudFormation exports, which `exports.<env>.json` records).
  - `target-partitions` is left unset.
  - `enableAdditionalMetadataCollection` is `false`: CDK reports no extra construct usage data to AWS.

  `FlagsTest` reads the pinned library's own flag tables, so a misspelled, missing or changed flag fails. One
  real flag is spelled `aws-route53-patters` by CDK itself. With `explicitStackTags` on, the stack's own tags
  come from `Stack(tags=)`, and `PlatformStack` sets both those and the resource tags.
- **Template validation.** CloudFormation's own template validation is set to errors in `cdk.json`.
  `build()` passes `cdk.json`'s flags itself: a plain `cdk.App()` does not read them, which was measured.
- **Acknowledging a finding.** Only with a written reason:
  `cdk.Validations.of(construct).acknowledge(cdk.Acknowledgment(id="AwsSolutions-S1", reason="..."))`. At
  2.279.0, `acknowledge` takes `Acknowledgment` objects, not keyword arguments (measured).
- **Empty stacks.** An empty stack is acknowledged for `CloudFormation-Validate::F0001`, only while it is empty,
  and is never deployed.
- **Context keys.** A stack that reads a new context key adds its path to `REQUIRED`; `ContextCoverageTest`
  enforces it.

## Tests

`tests/harness.py` synthesizes each environment once, exactly as `cdk synth` does. A test can then call:
- `template(env, stack)`;
- `resources(env, type)`;
- `exports(env)`;
- `synth_fails(app)`, for a fixture that must fail.

    python3 -m pytest -q tests

## Exports

`exports.<env>.json` lists every cross-stack export, and a test requires it to match the synth. To regenerate it,
run `python3 write_exports.py`, and review the change. Removing an export that a deployed stack imports takes two
deploys:
1. Stop using it, and deploy.
2. Remove it, and deploy.

## Network stack (T6)

- **What it builds.** One VPC from `network.vpc_cidr`, one public subnet per availability zone, an internet
  gateway and no NAT: each node has its own public address (L5). Nothing admits the internet (R14, tested across
  every stack by `harness.internet_ingress`).
- **What it gives the cluster stack.** `vpc`, `subnets` (in AZ order) and `node_sg`, as Python attributes. CDK
  makes an export for each one the cluster stack uses (see Exports).
- **The node security group's description is fixed.** Editing it replaces the group, and can replace the
  instances and their disks; a test pins it. Change rules only.
- **The S3 endpoint** allows the platform's buckets by exact name (`stacks/naming.py`, shared with task 8), owned
  by this account, and, read-only, the AWS buckets listed in `network.s3_endpoint_aws_buckets` (R48). A bucket
  that is in neither list cannot be reached from the nodes: add it to the config, not to the policy.
- **Proven only at task 11 [L]:** that the endpoint refuses a bucket of another account, and that the default
  security group has no rules.

## Security stack (T7)

- **The keys** (design §4c): `attestation` (ECC P-256, signing), `mfa-kek` and `platform` (symmetric, rotated
  every `security.key_rotation_days`). Aliases are `naming.key_alias()`. All are `RETAIN`.
- **R16.** The attestation key signs only for crypto's role and the MFA key works only for auth's role. A key
  policy's principals must already exist, so the policies name the account and require `aws:PrincipalArn` to be
  `naming.role_arn(ctx, service)`. **Task 9 must create each workload role as `naming.role_name(ctx, service)`,
  with no path**, and its IAM policy must also allow the actions. An explicit deny refuses everyone else.
- **Administration.** The account keeps the administration actions, `PutKeyPolicy` included, but no use action and
  no `CreateGrant` (either would let IAM hand out use of a restricted key).
- **Break-glass.** If a key policy is wrong, an account administrator restores the committed one:

      aws kms put-key-policy --key-id <alias> --policy-name default --policy file://<policy.json>

  with the policy taken from the synthesized template. Never pass `--bypass-policy-lockout-safety-check`.
- **The restricted keys are for their one role only.** `DenyOtherUse` names every principal, so an AWS service
  acting with its own credentials is refused as well. No integration needs them; one that ever does means
  revisiting that statement.
- **The platform key** is usable by this account's principals only through EC2 (EBS), S3 and SSM
  (`kms:ViaService`); grants only for AWS resources (`kms:GrantIsForAWSResource`). If task 10 encrypts the trail
  with it, task 10 adds CloudTrail's statement to `stacks/security.py` and its tests: a statement in this key's
  policy is in the security stack's template, whichever file writes it. The OIDC-discovery bucket cannot use it: anonymous readers cannot
  decrypt SSE-KMS (L8), so task 8 gives that bucket SSE-S3.
- **What needs `Allow-Replace`.** A key-policy, rotation or pending-window change updates in place and passes the
  guard. Changing a key's spec, usage or multi-Region setting is a replacement, and CloudFormation refuses it on
  an existing key anyway: make a new key instead.
- **Proven only at task 11 [L]:**
  - Crypto signs, and another role is refused.
  - `aws:PrincipalArn` matches an assumed-role session.
  - EBS volumes attach with the platform key under `kms:GrantIsForAWSResource`.
  - The break-glass restore works on a deliberately wrong policy, in rehearsal.

## Data stack (T8)

- **Buckets** are `data.buckets`, each named by `naming.bucket_name` (R48). All are `RETAIN`, TLS-only, take no
  ACLs, and are encrypted (R13): the platform key, except `oidc-discovery` (anonymous readers cannot decrypt
  SSE-KMS, L8) and `cloudtrail` (SSE-S3, so the trail needs no change to the platform key's policy).
- **Receipts and observations (R12, R16).**
  - Object Lock: `data.object_lock`, compliance 7 years in production, governance 1 day in rehearsal (Q5).
  - **Compliance retention can never be shortened or removed, by anyone, once an object exists.** Never deploy a
    production change to it without the owner.
  - Their policies only deny. Writing is denied to everyone but the writer's role (`data.bucket_writers`, by
    `aws:PrincipalArn`). Deleting, bypassing governance, changing the lock and deleting the bucket are denied to
    everyone. Task 9's IAM policies allow the writers.
  - **Rehearsal teardown:** an administrator deletes the bucket policy, waits out the one-day governance lock,
    empties the bucket and deletes it.
  - **Changing the lock configuration** (rehearsal only; production's can only be lengthened) also needs the bucket
    policy deleted first, then restored by the next deploy.
  - Current and noncurrent versions move to Glacier IR after `data.locked_glacier_ir_after_days`.
- **The other buckets** (backups, etcd snapshots, SSM transfer, CloudTrail) have no writer restriction in their
  policies. They rely on task 9's least-privilege IAM and on `RETAIN`. Only R16 names writers, and only for the
  two locked buckets.
- **`oidc-discovery`** is the only public bucket: anyone may read exactly `data.oidc_discovery_objects`.
  - The account's S3 Block Public Access must not block public policies.
  - **Task 11 checks that read-only before deploying.**
- **ECR:** the five `themistra/<workload>` repositories are T4's list (`tools/images_targets.py`), rendered into
  the context.
  - Release tags (`sha-*`) are immutable, and cosign's `sha256-<digest>` fallback tag stays rewritable (measured,
    v3.1.7).
  - The lifecycle keeps `ecr.images_kept` of each. It has no untagged rule: an image index's per-platform manifests
    are untagged.
- **The image-push role** `naming.role_name(ctx, "image-push")` is trusted only by
  `repo:<github.repository>:ref:refs/heads/<github.branch>`. It may get an ECR token, and push and read the five
  repositories.
  - Its ARN and the registry are the outputs `ImagesRoleArn` and `EcrRegistry`. Task 11 sets them as the
    repository variables `AWS_IMAGES_ROLE_ARN` and `ECR_REGISTRY`.
  - If the account already has GitHub's OIDC provider (task 11's read-only check), set
    `github.oidc_provider_exists: true` and the stack uses it instead of creating one.
- **Task 11 [L] for this stack:**
  - Read-only before deploying: the account's S3 Block Public Access, and an existing GitHub OIDC provider.
  - Payment writes receipts, and another role is refused.
  - The rehearsal teardown, run once: remove the policy, wait out the one-day governance lock, empty and delete.
- **Not here yet:** the SES identity waits for Q6's email domain (FU-T08-1, the owner). Task 10 adds the trail's
  statements to the `cloudtrail` bucket's policy in `stacks/data.py`.
- **Guarded since T8:** `AWS::S3::BucketPolicy`, since a replacement deletes the policy, and `AWS::IAM::Role`,
  since roles are named. Replacing T6's generated roles now needs `Allow-Replace` too.

## Cluster stack (T9)

- **Nodes:** three on-demand instances, one per AZ, from `nodes` in config (L2, L18 as amended 2026-12-28).
  - Each has a fixed address: its subnet's network plus `nodes.host_offset`, derived by `tools/render.py`.
  - IMDSv2 only, hop limit 1 (R17).
  - Termination protection on the instance. Stop protection and automatic recovery come from one launch template,
    because CloudFormation's instance has no `DisableApiStop`.
  - No key pair and no user data. Ansible reaches the nodes over SSM.
  - Root volumes: gp3, on the platform key, deleted with the node. A node's etcd member is rebuilt from the other
    two (R41).
- **The image** is pinned in `nodes.ami_id`. Changing it replaces all three nodes, which the guard blocks without
  `Allow-Replace`; do it one node at a time with the replace-node runbook. Patches between images come from task
  12's unattended upgrades.
  - **To find the next id:** download
    `https://cloud-images.ubuntu.com/releases/streams/v1/com.ubuntu.cloud:released:aws.json` to a scratch
    directory.
  - Under `products["com.ubuntu.cloud:server:24.04:arm64"]`, take the newest version, then the item whose `crsn`
    is the region and whose `root_store` is `ssd-gp3`.
  - Release `20261218` in eu-west-1 is `ami-0d6164a3c15a96824`.
- **The node role** (L8): ECR pull, the SSM Agent's managed policy, and the EBS CSI driver's volume actions.
  - The EBS CSI actions are AmazonEBSCSIDriverPolicy v16 without snapshots, and limited to volumes tagged
    `ebs.csi.aws.com/cluster=true` and to the three nodes. The controller reaches them through IMDS. The node
    plugin makes no AWS call.
  - The etcd-snapshot and SSM-transfer buckets.
  - The platform key, only through EC2 and S3.
- **The cluster's issuer** is `https://<oidc-discovery bucket's regional domain name>`, output as
  `ServiceAccountIssuer`. Task 13 sets it as `--service-account-issuer` and uploads the two documents.
- **Workload roles: a contract with tasks 20 and 22.** One per entry in `identities`, named
  `naming.role_name(ctx, <identity>)`, with no path. Each is trusted only by
  `system:serviceaccount:<namespace>:<service_account>` with audience `sts.amazonaws.com`. The service account is
  annotated `eks.amazonaws.com/role-arn: <its ARN>`.

  | Identity | Namespace / service account | May |
  |---|---|---|
  | auth | `auth/auth` | GenerateDataKey and Decrypt with mfa-kek |
  | crypto | `crypto/crypto` | Sign and GetPublicKey with attestation; PutObject in observations |
  | payment | `payment/payment` | PutObject, GetObject and ListBucket in receipts |
  | notification | `notification/notification` | nothing until FU-T08-1 adds `ses:SendEmail` |
  | external-secrets | `external-secrets/external-secrets` | read SSM parameters under `/<project>/<env>/` (`naming.parameter_path`) |
  | postgres-backup | `postgres/themistra-pg` | read, write and delete in backups (CNPG names the account after the Cluster, task 20's `themistra-pg`) |

  Bucket access also allows the platform key through S3, and SSM access allows it through SSM.
- **The trust conditions** are rendered by `CfnJson`: the condition keys contain the issuer host, a deploy-time
  token. This adds CDK's one Lambda handler.
- **Task 11 [L] for this stack:**
  - `DescribeImages`: owner `099720109477` and the noble arm64 name.
  - The SSM Agent is online on each node.
  - `DescribeInstances`: automatic recovery `default`, and stop protection on.
  - The live discovery document's `issuer` equals the provider URL.
  - An assumed payment session is refused `kms:Sign`.
  - Ansible still works with the SSM-transfer grant removed: if so, remove it. The etcd-snapshot delete stays:
    the snapshot job owns the 7-day retention (R10; T8 SR6).
  - IAM shows one workload role's trust with its `sub` and `aud` rendered from `CfnJson` (Kimi T9-IR06).
  - A pod with payment's service account assumes payment's role, and a pod with another service account is
    refused it (Kimi T9-T02).
  - A test PVC creates, attaches and deletes an encrypted volume through the EBS CSI driver (T9-T04, with task
    17's StorageClass).
  - `DescribeImages` reports the pinned image's root device as `/dev/sda1` (T9-T06).
- **Payment's suite also covers this task:** `./mvnw -pl services/payment -am test`. The receipt WORM checks run
  there, not in the infra pytest run, and CI does not run them yet (FU-T03-1).
- **Exports:** this is the first stack to import from network and data (the subnets, the node group, the buckets,
  the repositories). See Exports above before removing one.

## Ops stack (T10)

- **The alert topic** `<project>-<env>-alerts` has **no subscribers yet** (the owner, 2026-12-28: Q7's address and
  webhook are still to be given, FU-T10-1). **Until then every alarm and budget alert below pages nobody.** Task
  11 must not count the alert route as live.
  - Only Budgets and this account's CloudWatch alarms may publish, and only over TLS.
  - It is not encrypted (D03): alerts carry no secret, and Budgets' KMS permissions for an encrypted topic are not
    documented.
  - Output: `AlertTopicArn`.
- **FU-T10-1, when Q7 is given:**
  - Add an email subscription to the ops address, confirmed by hand before the route counts as live.
  - Add the chat route: AWS Chatbot for Slack, or a relay Lambda that reads the webhook URL from the SSM parameter
    named in `owner.alert_webhook_ssm_parameter`.
- **Status checks:** per node, `StatusCheckFailed_System` and `StatusCheckFailed` (which includes the instance and
  attached-EBS checks). A system failure raises both, so one failure can send two messages (Kimi T10-IR07).
  - Each alarms when the maximum is at least 1 in 2 of 2 one-minute periods, and notifies on alarm and on OK.
  - These are the six alarms design §4d prices.
- **Budget (R38):** USD 300 a month, cost, at 80% and 100%, actual and forecast. It is created only where
  `budget.account_wide_budget` is true (prod). Rehearsal shares the account, and prod's budget has no cost filter.
  Budget notifications are free. Budgets has no "at or above" operator (`GREATER_THAN`, `LESS_THAN`, `EQUAL_TO`
  only), so the 100% actual alert fires once spend passes USD 300; the 100% forecast alert comes earlier.
- **Trail:** `naming.trail_name`, multi-region with global events (a single-region trail outside us-east-1 gets no
  IAM or STS events), log-file validation, management events only. The first copy of management events is free.
  - It writes to the data stack's `cloudtrail` bucket. That bucket's policy allows exactly this trail by
    `naming.trail_arn` and this account, so the data stack never references this one.
  - Logs move to Glacier Instant Retrieval after `data.trail_glacier_ir_after_days` (90) and are never expired.
- **Guarded:** `AWS::SNS::Topic` and `AWS::CloudTrail::Trail`.
- **Task 11 [L] for this stack:**
  - The first log file lands under `AWSLogs/<account>/`, and `validate-logs` passes.
  - An IAM change made in the console appears in the trail.
  - A stopped node's status-check alarm reaches the topic (visible in the alarm history while there are no
    subscribers).

## Replacement guard

- **What it checks.** CI runs `tools/cdk_guard.sh` on each synthesized environment. Every stack is diffed against
  `deployed/<stack>.template.json`, the template as last deployed (see `deployed/README.md`). A stack without a
  copy has never been deployed.
- **What it blocks.** It blocks a `replace` on any type in `replacement_guard.GUARDED`. Every type a stack creates
  is either in `GUARDED`, or in `UNGUARDED` with a reason; the task that adds a type decides which, and a test
  enforces it.
- **Allowing a replacement.** Read what it destroys, then add one line per logical id to the commit message:

      Allow-Replace: NodeSg

  CI reads every commit in the pull request, or in the push. With a squash merge only the squash commit's message
  reaches main, so the line must be in that message too.
- **Before any deploy,** read `cdk diff` yourself anyway (agents.md).
