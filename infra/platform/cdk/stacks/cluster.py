"""The three nodes, the node role, the cluster's IAM OIDC provider and the workload roles (task 9).

Frozen brief (spec v0.3.7):
- L2: fixed on-demand instances, one per AZ, each with a fixed address (D05), IMDSv2 with hop limit 1, termination
  protection on the instance and stop protection plus automatic recovery in a launch template (CloudFormation's
  instance has no DisableApiStop; measured). No key pair and no user data: Ansible reaches the nodes over SSM.
- D01: the image is pinned in config. An SSM-parameter image would be re-read at every update, and ImageId is a
  replacement.
- L8: the node role holds only ECR pull, SSM, the EBS CSI volume actions on tagged volumes (the controller reaches
  them through IMDS) and the etcd-snapshot bucket. Every service has its own role, trusted by exactly one
  service account through the cluster's own OIDC issuer.
- R16: the key and bucket policies (T7, T8) deny everyone but the named role; these IAM policies are the allow.
"""
from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import aws_ec2 as ec2
from aws_cdk import aws_iam as iam

from . import naming
from .base import PlatformStack

STS_AUDIENCE = "sts.amazonaws.com"  # the pod-identity webhook's default token audience (measured)
ROOT_DEVICE = "/dev/sda1"  # Ubuntu's AMIs
CSI_TAG = "ebs.csi.aws.com/cluster"  # the tag the EBS CSI driver puts on every volume it creates
ECR_PULL = ["ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer", "ecr:BatchCheckLayerAvailability"]
# AmazonEBSCSIDriverPolicy v16, without the snapshot actions (nothing here uses EBS snapshots; frozen brief).
CSI_DESCRIBE = ["ec2:DescribeAvailabilityZones", "ec2:DescribeInstances", "ec2:DescribeInstanceTypes",
                "ec2:DescribeTags", "ec2:DescribeVolumes", "ec2:DescribeVolumesModifications",
                "ec2:DescribeVolumeStatus"]
CSI_ON_TAGGED = ["ec2:AttachVolume", "ec2:DetachVolume", "ec2:ModifyVolume", "ec2:DeleteVolume"]
EBS_KEY_USE = ["kms:GenerateDataKeyWithoutPlaintext", "kms:Decrypt", "kms:ReEncrypt*", "kms:DescribeKey"]
BUCKET_RW = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
# cdk-nag EC28 (frozen brief): basic monitoring.
NO_DETAILED_MONITORING = ("node metrics come from the cluster's own monitoring every 30 s (R36); task 10's status-check "
                          "alarms need no detailed monitoring, which would add a cost line outside design §4d")
PINNED_IMAGE = ("D01: pinned in config on purpose; a parameter would be re-read at every update and ImageId is a "
                "replacement, so every image release would replace the nodes")
SSM_READ = ["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"]


class ClusterStack(PlatformStack):
    NAME = "cluster"

    def __init__(self, scope, env_name: str, *, ctx: dict, deps: dict):
        super().__init__(scope, env_name, ctx=ctx, deps=deps)
        self.keys = deps["security"].keys
        self.buckets = deps["data"].buckets
        self.node_role = self.make_node_role(ctx, deps["data"].repositories)
        profile = iam.CfnInstanceProfile(self, "NodeProfile", roles=[self.node_role.role_name])
        template = ec2.CfnLaunchTemplate(self, "NodeProtection", launch_template_data=ec2.CfnLaunchTemplate.
                                         LaunchTemplateDataProperty(
            disable_api_stop=True,
            maintenance_options=ec2.CfnLaunchTemplate.MaintenanceOptionsProperty(auto_recovery="default")))
        nodes = ctx["nodes"]
        network = deps["network"]
        self.instances: list[ec2.CfnInstance] = []
        for i, (az, subnet, address) in enumerate(zip(ctx["aws"]["availability_zones"], network.subnets,
                                                       nodes["private_addresses"], strict=True)):
            node = ec2.CfnInstance(
                self, f"Node{i}",
                image_id=nodes["ami_id"], instance_type=nodes["instance_type"],
                subnet_id=subnet.subnet_id, private_ip_address=address,
                security_group_ids=[network.node_sg.security_group_id],
                iam_instance_profile=profile.ref,
                disable_api_termination=True,
                launch_template=ec2.CfnInstance.LaunchTemplateSpecificationProperty(
                    launch_template_id=template.ref, version=template.attr_latest_version_number),
                metadata_options=ec2.CfnInstance.MetadataOptionsProperty(
                    http_tokens="required", http_put_response_hop_limit=1, http_endpoint="enabled"),
                block_device_mappings=[ec2.CfnInstance.BlockDeviceMappingProperty(
                    device_name=ROOT_DEVICE, ebs=ec2.CfnInstance.EbsProperty(
                        volume_type="gp3", volume_size=nodes["root_volume_gb"], encrypted=True,
                        kms_key_id=self.keys["platform"].key_arn, delete_on_termination=True))],
                tags=[cdk.CfnTag(key="Name", value=f"{ctx['tags']['project']}-{ctx['environment']['name']}-node-{az}")])
            cdk.Validations.of(node).acknowledge(cdk.Acknowledgment(id="AwsSolutions-EC28", reason=NO_DETAILED_MONITORING))
            cdk.Validations.of(node).acknowledge(cdk.Acknowledgment(id="CloudFormation-Validate::W9010", reason=PINNED_IMAGE))
            self.instances.append(node)
            cdk.CfnOutput(self, f"Node{i}InstanceId", value=node.ref, description=f"Ansible inventory: {az}")
            cdk.CfnOutput(self, f"Node{i}AvailabilityZone", value=node.attr_availability_zone)
            cdk.CfnOutput(self, f"Node{i}PrivateIp", value=node.attr_private_ip)
        self.node_role.add_to_policy(iam.PolicyStatement(
            sid="CsiAttachToTheNodes", actions=["ec2:AttachVolume", "ec2:DetachVolume"],
            resources=[self.arn("ec2", f"instance/{n.ref}") for n in self.instances]))

        issuer_host = deps["data"].buckets["oidc-discovery"].bucket_regional_domain_name
        self.issuer_url = f"https://{issuer_host}"
        self.oidc_provider = iam.CfnOIDCProvider(self, "ClusterOidc", url=self.issuer_url,
                                                 client_id_list=[STS_AUDIENCE])
        cdk.CfnOutput(self, "ServiceAccountIssuer", value=self.issuer_url,
                      description="kube-apiserver --service-account-issuer (task 13)")
        self.workload_roles = {name: self.workload_role(ctx, name, who, issuer_host)
                               for name, who in ctx["identities"].items()}
        self.grant_workloads(ctx)

    def arn(self, service: str, resource: str) -> str:
        return f"arn:{cdk.Aws.PARTITION}:{service}:{self.region}:{cdk.Aws.ACCOUNT_ID}:{resource}"

    def via(self, service: str) -> dict:
        return {"StringEquals": {"kms:ViaService": f"{service}.{self.region}.{cdk.Aws.URL_SUFFIX}"}}

    def make_node_role(self, ctx: dict, repositories: dict) -> iam.Role:
        role = iam.Role(self, "NodeRole", role_name=naming.role_name(ctx, "node"),
                        description="L8: what the node itself needs, unreachable from application pods (R17)",
                        assumed_by=iam.ServicePrincipal("ec2.amazonaws.com"),
                        managed_policies=[iam.ManagedPolicy.from_aws_managed_policy_name(
                            "AmazonSSMManagedInstanceCore")])
        platform = self.keys["platform"].key_arn
        for st in [
            iam.PolicyStatement(sid="EcrToken", actions=["ecr:GetAuthorizationToken"], resources=["*"]),
            iam.PolicyStatement(sid="EcrPull", actions=ECR_PULL,
                                resources=[r.repository_arn for r in repositories.values()]),
            iam.PolicyStatement(sid="CsiDescribe", actions=CSI_DESCRIBE, resources=["*"]),
            iam.PolicyStatement(sid="CsiCreateTagged", actions=["ec2:CreateVolume"],
                                resources=[self.arn("ec2", "volume/*")],
                                conditions={"StringEquals": {f"aws:RequestTag/{CSI_TAG}": "true"}}),
            iam.PolicyStatement(sid="CsiTagOnCreate", actions=["ec2:CreateTags"],
                                resources=[self.arn("ec2", "volume/*")],
                                conditions={"StringEquals": {"ec2:CreateAction": "CreateVolume"}}),
            iam.PolicyStatement(sid="CsiOnTaggedVolumes", actions=CSI_ON_TAGGED,
                                resources=[self.arn("ec2", "volume/*")],
                                conditions={"StringEquals": {f"ec2:ResourceTag/{CSI_TAG}": "true"}}),
            iam.PolicyStatement(sid="EbsKeyThroughEc2", actions=EBS_KEY_USE, resources=[platform],
                                conditions=self.via("ec2")),
            iam.PolicyStatement(sid="EbsGrantsForAwsResources", actions=["kms:CreateGrant"], resources=[platform],
                                conditions={**self.via("ec2"), "Bool": {"kms:GrantIsForAWSResource": "true"}}),
            iam.PolicyStatement(sid="EtcdSnapshots", actions=BUCKET_RW,
                                resources=[self.buckets["etcd-snapshots"].arn_for_objects("*")]),
            iam.PolicyStatement(sid="EtcdSnapshotList", actions=["s3:ListBucket"],
                                resources=[self.buckets["etcd-snapshots"].bucket_arn]),
            iam.PolicyStatement(sid="AnsibleTransfer", actions=BUCKET_RW,
                                resources=[self.buckets["ssm-transfer"].arn_for_objects("*")]),
            iam.PolicyStatement(sid="BucketKeyThroughS3", actions=["kms:GenerateDataKey", "kms:Decrypt"],
                                resources=[platform], conditions=self.via("s3")),
            # AmazonSSMManagedInstanceCore v2 allows ssm:GetParameter(s) on "*" (measured). The platform's secrets
            # are SecureStrings this role cannot decrypt (no platform key through SSM); this deny is the second wall.
            iam.PolicyStatement(sid="NoPlatformParameters", effect=iam.Effect.DENY, actions=SSM_READ,
                                resources=[self.arn("ssm", f"parameter{naming.parameter_path(ctx)}*")]),
        ]:
            role.add_to_policy(st)
        cdk.Validations.of(role).acknowledge(cdk.Acknowledgment(
            id="AwsSolutions-IAM4", reason="AmazonSSMManagedInstanceCore is AWS's policy for the SSM Agent, kept "
                                           "current by AWS; Ansible's only path to the nodes (no SSH)"))
        cdk.Validations.of(role).acknowledge(cdk.Acknowledgment(
            id="AwsSolutions-IAM5",
            reason="ecr:GetAuthorizationToken and the EC2 Describe actions take no resource; volume ARNs are not "
                   "known before the CSI driver creates them, so they are limited by its tag; objects in the "
                   "etcd-snapshot and SSM-transfer buckets"))
        return role

    def workload_role(self, ctx: dict, name: str, who: dict, issuer_host: str) -> iam.Role:
        conditions = cdk.CfnJson(self, f"{name.title().replace('-', '')}Trust", value={
            f"{issuer_host}:sub": f"system:serviceaccount:{who['namespace']}:{who['service_account']}",
            f"{issuer_host}:aud": STS_AUDIENCE})
        return iam.Role(self, f"{name.title().replace('-', '')}Role", role_name=naming.role_name(ctx, name),
                        description=f"R16: {who['namespace']}/{who['service_account']} only",
                        max_session_duration=cdk.Duration.hours(1),
                        assumed_by=iam.WebIdentityPrincipal(self.oidc_provider.attr_arn,
                                                            conditions={"StringEquals": conditions}))

    def grant_workloads(self, ctx: dict) -> None:
        """Each identity's allow (frozen brief). notification has none until FU-T08-1."""
        k, b, r = self.keys, self.buckets, self.workload_roles
        users, writers = ctx["security"]["key_users"], ctx["data"]["bucket_writers"]
        platform = k["platform"].key_arn
        grants = {
            users["mfa-kek"]: [iam.PolicyStatement(sid="MfaKek", actions=["kms:GenerateDataKey", "kms:Decrypt"],
                                                   resources=[k["mfa-kek"].key_arn])],
            users["attestation"]: [iam.PolicyStatement(sid="Attest", actions=["kms:Sign", "kms:GetPublicKey"],
                                                       resources=[k["attestation"].key_arn])],
            "external-secrets": [
                iam.PolicyStatement(sid="ReadParameters", actions=SSM_READ,
                                    resources=[self.arn("ssm", f"parameter{naming.parameter_path(ctx)}*")]),
                iam.PolicyStatement(sid="DecryptThroughSsm", actions=["kms:Decrypt"], resources=[platform],
                                    conditions=self.via("ssm"))],
            "postgres-backup": [
                iam.PolicyStatement(sid="Backups", actions=BUCKET_RW, resources=[b["backups"].arn_for_objects("*")]),
                iam.PolicyStatement(sid="BackupBucket", actions=["s3:ListBucket", "s3:GetBucketLocation"],
                                    resources=[b["backups"].bucket_arn]),
                iam.PolicyStatement(sid="BucketKeyThroughS3", actions=["kms:GenerateDataKey", "kms:Decrypt"],
                                    resources=[platform], conditions=self.via("s3"))],
        }
        # The locked buckets' writers (R16): write, and payment reads its receipts back (FU-T29-1).
        reads = {"receipts": True, "observations": False}
        for purpose, writer in writers.items():
            sts = grants.setdefault(writer, [])
            sid = purpose.title()
            sts.append(iam.PolicyStatement(sid=f"Write{sid}", actions=["s3:PutObject"],
                                           resources=[b[purpose].arn_for_objects("*")]))
            key_actions = ["kms:GenerateDataKey"]
            if reads[purpose]:
                sts.append(iam.PolicyStatement(sid=f"Read{sid}", actions=["s3:GetObject"],
                                               resources=[b[purpose].arn_for_objects("*")]))
                sts.append(iam.PolicyStatement(sid=f"List{sid}", actions=["s3:ListBucket"],
                                               resources=[b[purpose].bucket_arn]))
                key_actions.append("kms:Decrypt")
            sts.append(iam.PolicyStatement(sid=f"{sid}KeyThroughS3", actions=key_actions, resources=[platform],
                                           conditions=self.via("s3")))
        for name, statements in grants.items():
            for st in statements:
                r[name].add_to_policy(st)
            if any(a.endswith("*") or "*" in str(res) for st in statements for a in st.actions
                   for res in st.resources):
                cdk.Validations.of(r[name]).acknowledge(cdk.Acknowledgment(
                    id="AwsSolutions-IAM5", reason="objects in its own bucket, or parameters under the platform's "
                                                   "own path; nothing outside them"))
