"""Names other stacks must agree on (T6 D02, T7 D06).

- The data stack (task 8) creates every platform bucket with bucket_name(), and the network stack's S3 endpoint
  policy (R48) allows exactly those names.
- The cluster stack (task 9) creates every workload role with role_name(), and the security stack's key policies
  (R16) name exactly those ARNs, by condition, because a key policy's principals must already exist."""
from __future__ import annotations

import aws_cdk as cdk


def bucket_name(ctx: dict, purpose: str) -> str:
    """themistra-<env>-<purpose>-<account id>. The account id (a deploy-time token) makes the name globally unique,
    and the endpoint policy also requires the bucket to be owned by this account."""
    if purpose not in ctx["data"]["buckets"]:
        raise ValueError(f"bucket purpose {purpose!r} is not in data.buckets")
    return f"{ctx['tags']['project']}-{ctx['environment']['name']}-{purpose}-{cdk.Aws.ACCOUNT_ID}"


def platform_bucket_names(ctx: dict) -> list[str]:
    return [bucket_name(ctx, p) for p in ctx["data"]["buckets"]]


def aws_bucket_names(ctx: dict) -> list[str]:
    """The AWS-managed buckets R48 allows, by exact regional name, from network.s3_endpoint_aws_buckets."""
    return [t.replace("{region}", ctx["aws"]["region"]) for t in ctx["network"]["s3_endpoint_aws_buckets"]]


KEYS = ("attestation", "mfa-kek", "platform")  # design §4c


def role_name(ctx: dict, service: str) -> str:
    """<project>-<env>-<service>, no path: the workload role task 9 creates for the service (L8)."""
    return f"{ctx['tags']['project']}-{ctx['environment']['name']}-{service}"


def role_arn(ctx: dict, service: str) -> str:
    return f"arn:{cdk.Aws.PARTITION}:iam::{cdk.Aws.ACCOUNT_ID}:role/{role_name(ctx, service)}"


def parameter_path(ctx: dict) -> str:
    """/<project>/<env>/: the SSM parameters External Secrets may read (T9, L13). Tasks 13 and 22 write under it."""
    return f"/{ctx['tags']['project']}/{ctx['environment']['name']}/"


def trail_name(ctx: dict) -> str:
    """<project>-<env>-management: the ops stack's trail (task 10). The data stack's cloudtrail bucket policy names
    it by trail_arn, so the data stack never references the ops stack."""
    return f"{ctx['tags']['project']}-{ctx['environment']['name']}-management"


def trail_arn(ctx: dict) -> str:
    return f"arn:{cdk.Aws.PARTITION}:cloudtrail:{ctx['aws']['region']}:{cdk.Aws.ACCOUNT_ID}:trail/{trail_name(ctx)}"


def key_alias(ctx: dict, key: str) -> str:
    if key not in KEYS:
        raise ValueError(f"key {key!r} is not one of design §4c's {KEYS}")
    return f"alias/{ctx['tags']['project']}-{ctx['environment']['name']}-{key}"
