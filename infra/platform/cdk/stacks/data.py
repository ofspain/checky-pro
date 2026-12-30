"""Buckets, ECR repositories and the GitHub image-push role (task 8). Stateful: RETAIN and termination protection
(L6). The SES identity waits for Q6's email domain (FU-T08-1, the owner's decision 2026-12-28).

Frozen brief:
- D03: bucket policies only deny. Same-account writers are allowed by their own IAM policies (task 9), named by
  aws:PrincipalArn because the roles do not exist yet (as T07's key policies).
- D01: ECR keeps release tags immutable and lets cosign rewrite its sha256-<digest> tag (measured, v3.1.7).
- D07: only the OIDC-discovery bucket is public, for exactly its two objects.
"""
from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import aws_ecr as ecr
from aws_cdk import aws_iam as iam
from aws_cdk import aws_s3 as s3

from . import naming
from .base import PlatformStack

SSE_S3 = {"oidc-discovery", "cloudtrail"}  # anonymous readers cannot decrypt SSE-KMS (L8); CloudTrail (D13)
PUBLIC = "oidc-discovery"
TRAIL = "cloudtrail"
ETCD = "etcd-snapshots"
CLOUDTRAIL = "cloudtrail.amazonaws.com"
GITHUB_ISSUER = "token.actions.githubusercontent.com"
STS_AUDIENCE = "sts.amazonaws.com"
# R12: what nobody may do to a locked bucket.
LOCK_DENIED = ["s3:DeleteObject", "s3:DeleteObjectVersion", "s3:BypassGovernanceRetention",
               "s3:PutBucketObjectLockConfiguration", "s3:DeleteBucket"]
WRITE = ["s3:PutObject*"]  # PutObject, and the object's retention, legal hold, tags and ACL
PUSH = ["ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart",
        "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"]
# cdk-nag S1 (D14): every bucket, one reason.
NO_ACCESS_LOGS = ("the management trail (task 10) records bucket changes; server access logs would add a bucket "
                  "outside R48's exact list and a cost line")


class DataStack(PlatformStack):
    NAME = "data"
    TERMINATION_PROTECTION = True

    def __init__(self, scope, env_name: str, *, ctx: dict, deps: dict):
        super().__init__(scope, env_name, ctx=ctx, deps=deps)
        data = ctx["data"]
        platform_key = deps["security"].keys["platform"]
        self.buckets: dict[str, s3.Bucket] = {}
        for purpose in data["buckets"]:
            locked = purpose in data["bucket_writers"]
            bucket = s3.Bucket(
                self, purpose.title().replace("-", ""),
                bucket_name=naming.bucket_name(ctx, purpose),
                encryption=s3.BucketEncryption.S3_MANAGED if purpose in SSE_S3 else s3.BucketEncryption.KMS,
                encryption_key=None if purpose in SSE_S3 else platform_key,
                bucket_key_enabled=purpose not in SSE_S3,
                block_public_access=s3.BlockPublicAccess(
                    block_public_acls=True, ignore_public_acls=True, block_public_policy=False,
                    restrict_public_buckets=False) if purpose == PUBLIC else s3.BlockPublicAccess.BLOCK_ALL,
                object_ownership=s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
                enforce_ssl=True,
                versioned=locked,  # Object Lock requires versioning
                object_lock_enabled=locked or None,
                # Current and noncurrent versions alike (Kimi T8-IR03): an overwritten key keeps its locked version.
                lifecycle_rules=[s3.LifecycleRule(
                    id="glacier-ir",
                    transitions=[s3.Transition(storage_class=s3.StorageClass.GLACIER_INSTANT_RETRIEVAL,
                                               transition_after=cdk.Duration.days(data["locked_glacier_ir_after_days"]))],
                    noncurrent_version_transitions=[s3.NoncurrentVersionTransition(
                        storage_class=s3.StorageClass.GLACIER_INSTANT_RETRIEVAL,
                        transition_after=cdk.Duration.days(data["locked_glacier_ir_after_days"]))],
                )] if locked else None,
                removal_policy=cdk.RemovalPolicy.RETAIN,
            )
            if locked:
                self.lock(bucket, ctx, purpose)
            if purpose == TRAIL:
                self.trail_statements(bucket, ctx)
                # Kimi T10-IR03: kept for good (the audit record), in Glacier IR after the config days.
                bucket.add_lifecycle_rule(id="glacier-ir", transitions=[s3.Transition(
                    storage_class=s3.StorageClass.GLACIER_INSTANT_RETRIEVAL,
                    transition_after=cdk.Duration.days(data["trail_glacier_ir_after_days"]))])
            if purpose == ETCD:
                # T15 D05, R10: kept 7 days. S3 expires at the midnight UTC after the period, so a snapshot is kept at
                # least retention_days and at most one day more. Not versioned, so expiry deletes; the job deletes
                # nothing. An interrupted upload is cleaned up after a day.
                bucket.add_lifecycle_rule(id="expire", expiration=cdk.Duration.days(
                    data["etcd_snapshots"]["retention_days"]),
                    abort_incomplete_multipart_upload_after=cdk.Duration.days(1))
            if purpose == PUBLIC:
                bucket.add_to_resource_policy(iam.PolicyStatement(
                    sid="PublicIssuerDocuments", principals=[iam.AnyPrincipal()], actions=["s3:GetObject"],
                    resources=[bucket.arn_for_objects(o) for o in data["oidc_discovery_objects"]]))
            cdk.Validations.of(bucket).acknowledge(cdk.Acknowledgment(id="AwsSolutions-S1", reason=NO_ACCESS_LOGS))
            self.buckets[purpose] = bucket
        public = self.buckets[PUBLIC]
        cdk.Validations.of(public).acknowledge(cdk.Acknowledgment(
            id="AwsSolutions-S2", reason="L8: the service-account issuer's discovery document and JWKS are public by "
                                         "design; public ACLs stay blocked and the policy names only those objects"))

        self.repositories: dict[str, ecr.Repository] = {}
        keep = ctx["ecr"]["images_kept"]
        for name in ctx["ecr"]["repositories"]:
            self.repositories[name] = ecr.Repository(
                self, name.replace("/", "-").title().replace("-", ""), repository_name=name,
                image_tag_mutability=ecr.TagMutability.IMMUTABLE_WITH_EXCLUSION,
                image_tag_mutability_exclusion_filters=[ecr.ImageTagMutabilityExclusionFilter.wildcard("sha256-*")],
                lifecycle_rules=[
                    ecr.LifecycleRule(rule_priority=1, description="releases", tag_pattern_list=["sha-*"],
                                      max_image_count=keep),
                    ecr.LifecycleRule(rule_priority=2, description="cosign's fallback tags, one per release",
                                      tag_pattern_list=["sha256-*"], max_image_count=keep),
                ],
                removal_policy=cdk.RemovalPolicy.RETAIN, empty_on_delete=False)

        self.image_push_role = self.push_role(ctx)
        cdk.CfnOutput(self, "ImagesRoleArn", value=self.image_push_role.role_arn,
                      description="repository variable AWS_IMAGES_ROLE_ARN (images.yml, T4); task 11 sets it")
        cdk.CfnOutput(self, "EcrRegistry", value=f"{cdk.Aws.ACCOUNT_ID}.dkr.ecr.{cdk.Aws.REGION}.{cdk.Aws.URL_SUFFIX}",
                      description="repository variable ECR_REGISTRY (images.yml, T4); task 11 sets it")
        # T12 D07: the inventory needs the name, and the account id in it is in no other output.
        cdk.CfnOutput(self, "SsmTransferBucketName", value=self.buckets["ssm-transfer"].bucket_name,
                      description="Ansible's SSM transfer bucket (tools/inventory.py, T12)")
        # T15 D03: the etcd snapshot CronJob's destination, through the inventory.
        cdk.CfnOutput(self, "BackupsBucketName", value=self.buckets["backups"].bucket_name,
                      description="Postgres WAL and base backups (T20 D05)")
        cdk.CfnOutput(self, "EtcdSnapshotsBucketName", value=self.buckets[ETCD].bucket_name,
                      description="the etcd snapshot CronJob's bucket (tools/inventory.py, T15)")
        # T22 D09: payment writes receipts, crypto writes observation snapshots.
        cdk.CfnOutput(self, "ReceiptsBucketName", value=self.buckets["receipts"].bucket_name,
                      description="payment's receipts (RECEIPT_BUCKET, T22)")
        cdk.CfnOutput(self, "ObservationsBucketName", value=self.buckets["observations"].bucket_name,
                      description="crypto's observation snapshots (THEMISTRA_CRYPTO_SNAPSHOT_BUCKET, T22)")

    def lock(self, bucket: s3.Bucket, ctx: dict, purpose: str) -> None:
        """R12 and R16 on a receipts or observations bucket."""
        lock = ctx["data"]["object_lock"]
        cfn = bucket.node.default_child
        # CDK renders a retention only in days (7 years would become 2555 days); S3 takes years directly.
        period = {"Years": lock["years"]} if "years" in lock else {"Days": lock["days"]}
        # A raw override: assigning a dict to the L1 attribute renders {} (measured, aws-cdk-lib 2.279.0).
        cfn.add_property_override("ObjectLockConfiguration", {
            "ObjectLockEnabled": "Enabled", "Rule": {"DefaultRetention": {"Mode": lock["mode"], **period}}})
        writer = naming.role_arn(ctx, ctx["data"]["bucket_writers"][purpose])
        bucket.add_to_resource_policy(iam.PolicyStatement(
            sid="DenyOtherWriters", effect=iam.Effect.DENY, principals=[iam.AnyPrincipal()], actions=WRITE,
            resources=[bucket.arn_for_objects("*")], conditions={"ArnNotEquals": {"aws:PrincipalArn": writer}}))
        bucket.add_to_resource_policy(iam.PolicyStatement(
            sid="DenyDeleteAndBypass", effect=iam.Effect.DENY, principals=[iam.AnyPrincipal()], actions=LOCK_DENIED,
            resources=[bucket.bucket_arn, bucket.arn_for_objects("*")]))

    def trail_statements(self, bucket: s3.Bucket, ctx: dict) -> None:
        """Task 10 (T8 handoff): AWS's two statements for one trail, named by naming.trail_arn (measured, CloudTrail
        user guide). The bucket's TLS deny and BucketOwnerEnforced stay."""
        # Kimi T10-IR01: the account as well as the trail (AWS's confused-deputy guidance).
        source = {"aws:SourceArn": naming.trail_arn(ctx), "aws:SourceAccount": cdk.Aws.ACCOUNT_ID}
        bucket.add_to_resource_policy(iam.PolicyStatement(
            sid="AWSCloudTrailAclCheck", principals=[iam.ServicePrincipal(CLOUDTRAIL)], actions=["s3:GetBucketAcl"],
            resources=[bucket.bucket_arn], conditions={"StringEquals": source}))
        bucket.add_to_resource_policy(iam.PolicyStatement(
            sid="AWSCloudTrailWrite", principals=[iam.ServicePrincipal(CLOUDTRAIL)], actions=["s3:PutObject"],
            resources=[bucket.arn_for_objects(f"AWSLogs/{cdk.Aws.ACCOUNT_ID}/*")],
            conditions={"StringEquals": {"s3:x-amz-acl": "bucket-owner-full-control", **source}}))

    def push_role(self, ctx: dict) -> iam.Role:
        """The only identity allowed to push images (L19, T4): main of one repository, by GitHub's OIDC."""
        gh = ctx["github"]
        if gh["oidc_provider_exists"]:
            provider_arn = f"arn:{cdk.Aws.PARTITION}:iam::{cdk.Aws.ACCOUNT_ID}:oidc-provider/{GITHUB_ISSUER}"
        else:
            provider_arn = iam.CfnOIDCProvider(self, "GitHubOidc", url=f"https://{GITHUB_ISSUER}",
                                               client_id_list=[STS_AUDIENCE]).attr_arn
        role = iam.Role(
            self, "ImagePush", role_name=naming.role_name(ctx, "image-push"),
            description="images.yml (T4): push and sign the platform images from main only",
            max_session_duration=cdk.Duration.hours(1),
            assumed_by=iam.WebIdentityPrincipal(provider_arn, conditions={"StringEquals": {
                f"{GITHUB_ISSUER}:aud": STS_AUDIENCE,
                f"{GITHUB_ISSUER}:sub": f"repo:{gh['repository']}:ref:refs/heads/{gh['branch']}"}}))
        role.add_to_policy(iam.PolicyStatement(actions=["ecr:GetAuthorizationToken"], resources=["*"]))
        role.add_to_policy(iam.PolicyStatement(actions=PUSH,
                                               resources=[r.repository_arn for r in self.repositories.values()]))
        cdk.Validations.of(role).acknowledge(cdk.Acknowledgment(
            id="AwsSolutions-IAM5",
            reason="ecr:GetAuthorizationToken has no resource-level permission (Resource must be *); every push "
                   "action names the five repositories"))
        return role
