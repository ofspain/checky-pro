"""Names other stacks must agree on (T6 D02). The data stack (task 8) creates every platform bucket with
bucket_name(), and the network stack's S3 endpoint policy (R48) allows exactly those names."""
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
