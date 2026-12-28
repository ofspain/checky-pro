# infra · T09 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | T09 — Cluster stack |
| **Target** | `.ai/prompts/infra/T09/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-28 |

Adversarial review of the T09 implementation brief before it is frozen. No code is written and no live resource is touched.

---

## Findings

### T9-D01 — OQ-T09-1: the AMI selection method is load-bearing and unresolved (High)

- **Evidence**: OQ-T09-1 asks how the AMI is chosen and pinned; the repository understanding notes CI synth has no AWS credentials, so a deploy-time lookup cannot run there; the brief lists the AMI as a config input but gives no source.
- **Issue**: An AMI id typed into config is fragile and will be replaced often; an `ImageId` change replaces the EC2 instance, which is guarded. Without a deterministic, low-churn source, the replacement guard will block routine updates or the instance will drift from the intended OS.
- **Recommended brief amendment**: Use an SSM parameter path in config (e.g., `/aws/service/canonical/ubuntu/server/24.04/stable/current/arm64/hvm/ebs-gp3/ami-id`) and `ec2.MachineImage.from_ssm_parameter()` in CDK. This renders a CloudFormation `AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>` parameter, so synth needs no AWS credentials and the AMI stays current without template changes. Add `nodes.ami_ssm_parameter` to the schema, render target and a test that the template parameter type is correct.
- **Confidence**: High.

### T9-D02 — OQ-T09-2: workload namespace and service-account names are not decided (High)

- **Evidence**: OQ-T09-2 asks for the namespace and service account per workload role; the specification extraction says this is a contract with task 22; the brief lists workload identities as config inputs but gives no shape.
- **Issue**: The IAM role trust policies cannot be written without `system:serviceaccount:<ns>:<sa>`. Delaying this decision to implementation risks inventing names that task 22 does not use, breaking IRSA.
- **Recommended brief amendment**: Add a `workloads` config object mapping each service (`auth`, `crypto`, `payment`, `notification`) to `namespace` and `service_account`. Use a convention such as namespace `themistra` and service-account name equal to the service, or document a different convention. Add schema validation and a test that each role's trust `sub` matches `system:serviceaccount:<ns>:<sa>`.
- **Confidence**: High.

### T9-D03 — OQ-T09-3: which platform components get IRSA roles and their permissions is not decided (High)

- **Evidence**: OQ-T09-3 asks which platform components get roles and what their permissions are; the repository understanding mentions ESO and CloudNativePG backup; the brief does not list them.
- **Issue**: If ESO and CNPG backup are omitted from T09, tasks 13/20/22 will need to add roles later, which means editing a file owned by task 9. It also leaves the SSM/backups buckets with no scoped identity.
- **Recommended brief amendment**: Decide the initial platform identities:
  - `external-secrets`: reads SSM parameters (`ssm:GetParameter`) for the namespaces it serves.
  - `cnpg-backup`: writes to the `backups` bucket prefix for WAL/base backups.
  Add them to the `workloads` map (or a separate `platform_components` map) and list their minimal permissions. Treat the names as a contract with task 22.
- **Confidence**: High.

### T9-D04 — OQ-T09-5: the cluster OIDC issuer URL form is not decided (High)

- **Evidence**: OQ-T09-5 asks for the issuer URL form; the specification extraction notes it must equal task 13's `--service-account-issuer`; the repository understanding says it is the OIDC bucket's S3 URL.
- **Issue**: If T09 uses the virtual-hosted regional URL (`https://<bucket>.s3.<region>.amazonaws.com`) and task 13 uses the global or website endpoint, IRSA tokens will be rejected. The two tasks are developed separately.
- **Recommended brief amendment**: Specify the issuer URL is the bucket's regional virtual-hosted domain name (e.g., `themistra-prod-oidc-discovery-<account>.s3.eu-west-1.amazonaws.com`), obtained from `bucket.bucket_regional_domain_name`. Add a task-11 [L] check that the live discovery document is served at that URL and matches the IAM provider's `Url`.
- **Confidence**: High.

### T9-D05 — OQ-T09-4: the fixed private addresses are not chosen (Medium)

- **Evidence**: OQ-T09-4 asks for the fixed private address in each subnet; AC1 requires one per node; the brief lists private addresses as config inputs but gives no selection rule.
- **Issue**: A naïve choice can collide with reserved IPs (the subnet router, DNS, etc.) or fall outside the subnet. Without a rule, config reviewers cannot validate the values.
- **Recommended brief amendment**: Add `nodes.private_addresses` as a list of three IPv4 addresses. In `render.py`, validate each address lies inside the corresponding subnet CIDR and is not one of the first four reserved addresses. Document the chosen host offset (e.g., `.10` in each subnet).
- **Confidence**: Medium.

### T9-D06 — OQ-T09-6: notification's SES permission while the identity is deferred is not decided (Medium)

- **Evidence**: OQ-T09-6 asks about notification's SES permission; FU-T08-1 defers the SES identity until Q6; the brief says SES sending is out of scope until Q6.
- **Issue**: The brief does not say whether the notification role should (a) have no SES actions now and gain them later, or (b) have an unscoped `ses:SendEmail` with a cdk-nag acknowledgement. Option (b) widens blast radius; option (a) means notification cannot send mail until a follow-up task.
- **Recommended brief amendment**: Explicitly state option (a): the notification role has no SES permission in T09. Add it in FU-T08-1 once `owner.email_domain` is given. Add a test asserting the notification role's policy has no `ses:*` actions while the domain is null.
- **Confidence**: Medium.

### T9-D07 — `spot_allowed` does not say whether it creates Spot instances (Medium)

- **Evidence**: `config/{prod,rehearsal}.yaml` has `nodes.spot_allowed: false` in prod and `true` in rehearsal; L2 says spot is allowed in rehearsal; AC1 does not mention Spot.
- **Issue**: If `spot_allowed: true` is only a label, rehearsal nodes will be on-demand and the cost model/operational assumptions will be wrong. If it creates Spot instances, the implementation must set `InstanceMarketOptions` and handle interruption.
- **Recommended brief amendment**: State that `spot_allowed: true` creates Spot instances via `InstanceMarketOptions`, with `SpotOptions.MaxPrice` unset (AWS default). Add a test that the template contains `InstanceMarketOptions` in rehearsal and not in prod.
- **Confidence**: Medium.

### T9-D08 — EBS CSI permission split between node and controller is not specified (Medium)

- **Evidence**: AC3 says the node role holds "EBS CSI volume actions on tagged volumes"; L8 says the node role holds ECR pull, SSM, EBS CSI and the etcd-snapshot prefix.
- **Issue**: The EBS CSI driver has a node plugin (attach/detach/format) and a controller (create/delete/snapshot volumes). The node plugin needs only a small set of EC2 actions on tagged volumes; the controller needs more. If the controller runs under a workload/platform role, that role is missing from the design.
- **Recommended brief amendment**: Clarify that the node role covers only the node-plugin actions (`ec2:AttachVolume`, `ec2:DetachVolume`, `ec2:DescribeVolumes`, `ec2:DescribeInstances`, `ec2:CreateTags` on tagged volumes). If the controller is part of the cluster stack, either add a controller IRSA role under D03 or defer it to a later task with a documented gap.
- **Confidence**: Medium.

### T9-D09 — `AWS::IAM::InstanceProfile` is not classified for the replacement guard (Low)

- **Evidence**: The brief says classify every new type for the guard; `AWS::IAM::InstanceProfile` is not in `replacement_guard.GUARDED` or `UNGUARDED`.
- **Issue**: The cluster stack will create one instance profile per node. If it is unclassified, `ClassifiedTest` will fail synth.
- **Recommended brief amendment**: Add `AWS::IAM::InstanceProfile` to `UNGUARDED` with a reason (it is recreated with no state and the instance association is updated automatically), or to `GUARDED` if its replacement would interrupt the instance.
- **Confidence**: Low.

### T9-D10 — Workload/platform role naming for components outside the four services is not specified (Low)

- **Evidence**: `naming.role_name` is generic; the brief says workload roles are named by it; D03 proposes `external-secrets` and `cnpg-backup`.
- **Issue**: Without a convention, platform-component role names could collide with future service roles or exceed IAM length limits.
- **Recommended brief amendment**: State that every IRSA role uses `naming.role_name(ctx, <name>)`, where `<name>` is the config key under `workloads` or `platform_components`. Add a schema pattern that keeps names within IAM limits.
- **Confidence**: Low.

### T9-D11 — Cross-stack exports from network and data will appear for the first time (Info)

- **Evidence**: The cluster stack depends on `network.subnets`, `network.node_sg`, `data.buckets`, `data.repositories`, `security.keys`. CDK will create exports for any value the cluster stack imports.
- **Issue**: `exports.<env>.json` currently has no network or data exports. After T09 it will. The two-step export-removal rule (README) applies immediately once these exports exist.
- **Recommended brief amendment**: Add a note that T09 is the first task to import network/data values, so `write_exports.py` must be run and the export list reviewed before the first deploy.
- **Confidence**: Low.

### T9-D12 — The cluster OIDC provider's `ThumbprintList` is not specified (Info)

- **Evidence**: The brief requires the cluster's IAM OIDC provider (AC4) but does not say whether to pin S3's CA thumbprint; T8 had the same open choice.
- **Issue**: Omitting `ThumbprintList` lets CloudFormation auto-fetch the top intermediate CA, which is convenient but non-deterministic. Pinning makes the template reproducible.
- **Recommended brief amendment**: Either pin the current S3 regional CA thumbprint(s) and test for them, or document the decision to rely on auto-fetch and add a task-11 [L] check that the fetched thumbprint matches the live S3 certificate chain.
- **Confidence**: Low.

---

## Open Questions

- D01–D04 are blockers: without AMI source, service-account names, platform-component identities and issuer URL, the IAM trust and permission statements cannot be written.
- D05 and D07 determine config shape and validation rules.
- D06 and D08 determine which permissions are in scope for T09 and which are deferred.
- D09–D12 are housekeeping items that should be decided before implementation to avoid ad-hoc choices.

## Sources

- `.ai/prompts/infra/T09/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/T09/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/T09/artifacts/02-task-implementation-brief.md`
- `infra/platform/cdk/stacks/cluster.py` (shell)
- `infra/platform/cdk/stacks/network.py`
- `infra/platform/cdk/stacks/security.py`
- `infra/platform/cdk/stacks/data.py`
- `infra/platform/cdk/stacks/naming.py`
- `infra/platform/cdk/stacks/base.py`
- `infra/platform/cdk/app.py`
- `infra/platform/tools/replacement_guard.py`
- `infra/platform/config/schema.json`
- `infra/platform/config/{prod,rehearsal}.yaml`
- `infra/platform/cdk/exports.{prod,rehearsal}.json`
- `spec/infra` L2, L5, L6, L8, L13, R13, R15, R16, R17, R35, R39
