"""The three KMS keys and their policies (task 7, design §4c, R16). Stateful: RETAIN and termination protection (L6).

Key policies (frozen brief D01-D03):
- A key policy's principals must already exist, and the workload roles are task 9's. So each use statement names
  the account and requires aws:PrincipalArn to be the role's exact ARN (naming.role_arn).
- The account principal never gets kms:* or kms:CreateGrant: either would let IAM delegate use of a restricted
  key (R16's "only"). It gets the administration actions, PutKeyPolicy included, so a mistake can be repaired.
- Every restricted key also denies its use actions to any other principal.
"""
from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import aws_iam as iam
from aws_cdk import aws_kms as kms

from . import naming
from .base import PlatformStack

ADMINISTRATION = [
    "kms:CancelKeyDeletion", "kms:CreateAlias", "kms:DeleteAlias", "kms:DescribeKey", "kms:DisableKey",
    "kms:DisableKeyRotation", "kms:EnableKey", "kms:EnableKeyRotation", "kms:GetKeyPolicy",
    "kms:GetKeyRotationStatus", "kms:ListAliases", "kms:ListGrants", "kms:ListKeyPolicies", "kms:ListKeyRotations",
    "kms:ListResourceTags", "kms:PutKeyPolicy", "kms:RevokeGrant", "kms:ScheduleKeyDeletion", "kms:TagResource",
    "kms:UntagResource", "kms:UpdateAlias", "kms:UpdateKeyDescription",
]
# R16: what the one allowed role may call, and what every other principal is denied.
USE = {
    "attestation": (["kms:Sign", "kms:GetPublicKey", "kms:DescribeKey"], ["kms:Sign"]),
    "mfa-kek": (["kms:GenerateDataKey", "kms:Decrypt", "kms:DescribeKey"],
                ["kms:Decrypt", "kms:GenerateDataKey*", "kms:ReEncrypt*", "kms:Encrypt"]),
}
# design §4c: EBS, S3 default encryption, SSM SecureString. AWS's own EBS key statement, for three services.
PLATFORM_SERVICES = ("ec2", "s3", "ssm")
PLATFORM_USE = ["kms:Encrypt", "kms:Decrypt", "kms:ReEncrypt*", "kms:GenerateDataKey*", "kms:DescribeKey"]
# Grants only for AWS resources (EBS attaching a volume), as KMS's default key policy limits them (Kimi T7-IR08).
PLATFORM_GRANTS = ["kms:CreateGrant"]
SPEC = {
    "attestation": (kms.KeySpec.ECC_NIST_P256, kms.KeyUsage.SIGN_VERIFY),
    "mfa-kek": (kms.KeySpec.SYMMETRIC_DEFAULT, kms.KeyUsage.ENCRYPT_DECRYPT),
    "platform": (kms.KeySpec.SYMMETRIC_DEFAULT, kms.KeyUsage.ENCRYPT_DECRYPT),
}


def administration() -> iam.PolicyStatement:
    return iam.PolicyStatement(sid="KeyAdministration", principals=[iam.AccountRootPrincipal()],
                               actions=ADMINISTRATION, resources=["*"])


def restricted_policy(ctx: dict, key: str) -> iam.PolicyDocument:
    allowed, denied = USE[key]
    role = naming.role_arn(ctx, ctx["security"]["key_users"][key])
    return iam.PolicyDocument(statements=[
        administration(),
        iam.PolicyStatement(sid="OnlyItsService", principals=[iam.AccountRootPrincipal()], actions=allowed,
                            resources=["*"], conditions={"ArnEquals": {"aws:PrincipalArn": role}}),
        iam.PolicyStatement(sid="DenyOtherUse", effect=iam.Effect.DENY, principals=[iam.AnyPrincipal()],
                            actions=denied, resources=["*"], conditions={"ArnNotEquals": {"aws:PrincipalArn": role}}),
    ])


def platform_policy(ctx: dict) -> iam.PolicyDocument:
    region = ctx["aws"]["region"]
    through = {"kms:CallerAccount": cdk.Aws.ACCOUNT_ID,
               "kms:ViaService": [f"{s}.{region}.amazonaws.com" for s in PLATFORM_SERVICES]}
    return iam.PolicyDocument(statements=[
        administration(),
        iam.PolicyStatement(sid="UseThroughServices", principals=[iam.AccountRootPrincipal()], actions=PLATFORM_USE,
                            resources=["*"], conditions={"StringEquals": through}),
        iam.PolicyStatement(sid="GrantsForAwsResources", principals=[iam.AccountRootPrincipal()],
                            actions=PLATFORM_GRANTS, resources=["*"],
                            conditions={"StringEquals": through, "Bool": {"kms:GrantIsForAWSResource": "true"}}),
    ])


class SecurityStack(PlatformStack):
    NAME = "security"
    TERMINATION_PROTECTION = True

    def __init__(self, scope, env_name: str, *, ctx: dict, deps: dict):
        super().__init__(scope, env_name, ctx=ctx, deps=deps)
        sec = ctx["security"]
        self.keys: dict[str, kms.Key] = {}
        for key in naming.KEYS:
            spec, usage = SPEC[key]
            symmetric = spec == kms.KeySpec.SYMMETRIC_DEFAULT
            self.keys[key] = kms.Key(
                self, key.title().replace("-", ""),
                description=f"{ctx['tags']['project']} {ctx['environment']['name']} {key} (design §4c)",
                alias=naming.key_alias(ctx, key), key_spec=spec, key_usage=usage,
                # Only symmetric keys can rotate (KMS); attestation keeps one key pair, published by crypto.
                enable_key_rotation=symmetric,
                rotation_period=cdk.Duration.days(sec["key_rotation_days"]) if symmetric else None,
                pending_window=cdk.Duration.days(sec["key_pending_window_days"]),
                removal_policy=cdk.RemovalPolicy.RETAIN,
                policy=platform_policy(ctx) if key == "platform" else restricted_policy(ctx, key))
        # T17 D07: the gp3 StorageClass encrypts with it; tools/inventory.py carries it to the cluster.
        cdk.CfnOutput(self, "PlatformKeyArn", value=self.keys["platform"].key_arn,
                      description="the platform key; the cluster's gp3 StorageClass encrypts with it (T17)")
        # T22 D09: crypto signs with the attestation key, auth wraps MFA seeds with the KEK (through the inventory).
        cdk.CfnOutput(self, "AttestationKeyArn", value=self.keys["attestation"].key_arn,
                      description="crypto's signing key (THEMISTRA_CRYPTO_KMS_KEYID, T22)")
        cdk.CfnOutput(self, "MfaKekArn", value=self.keys["mfa-kek"].key_arn,
                      description="auth's MFA seed KEK (MFA_SEED_KEK_ARN, T22)")
