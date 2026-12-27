"""The VPC the nodes live in (task 6; L5, R14, R48). Public subnets only and no NAT gateway: nodes reach RPC
providers, Cloudflare and AWS APIs directly, and nothing reaches them, because the node security group admits only
itself. S3 is reached through the gateway endpoint, whose policy names exactly the buckets allowed.

Never edit NODE_SG_DESCRIPTION: GroupDescription is immutable, and changing it replaces the group and can replace
the instances and their disks (agents.md, 2026-11-26). Write any correction in this comment instead.
"""
from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import aws_ec2 as ec2
from aws_cdk import aws_iam as iam
from aws_cdk import aws_logs as logs

from . import naming
from .base import PlatformStack

NODE_SG_DESCRIPTION = "Themistra nodes: intra-group traffic only; no ingress from outside the VPC (L5, R14)"


class NetworkStack(PlatformStack):
    NAME = "network"

    def __init__(self, scope, env_name, *, ctx, deps) -> None:
        super().__init__(scope, env_name, ctx=ctx, deps=deps)
        net = ctx["network"]
        self.vpc = ec2.Vpc(
            self, "Vpc",
            ip_addresses=ec2.IpAddresses.cidr(net["vpc_cidr"]),
            availability_zones=ctx["aws"]["availability_zones"],
            nat_gateways=0,
            subnet_configuration=[ec2.SubnetConfiguration(
                name="public", subnet_type=ec2.SubnetType.PUBLIC, cidr_mask=net["subnet_prefix"],
                map_public_ip_on_launch=True)],  # no NAT: a node reaches the internet with its own address (L5)
            restrict_default_security_group=True,
        )
        rejected = logs.LogGroup(self, "RejectedFlows", removal_policy=cdk.RemovalPolicy.DESTROY)
        # logs.RetentionDays is a named enum (TWO_WEEKS, ...); the schema allows only CloudWatch's day counts, so
        # the count is set on the CloudFormation resource directly.
        rejected.node.default_child.retention_in_days = net["flow_log_retention_days"]
        self.vpc.add_flow_log("Rejected", traffic_type=ec2.FlowLogTrafficType.REJECT,
                              destination=ec2.FlowLogDestination.to_cloud_watch_logs(rejected))
        self.subnets = self.vpc.public_subnets

        self.s3_endpoint = self.vpc.add_gateway_endpoint("S3", service=ec2.GatewayVpcEndpointAwsService.S3)
        platform = naming.platform_bucket_names(ctx)
        self.s3_endpoint.add_to_policy(iam.PolicyStatement(
            sid="PlatformBuckets", principals=[iam.AnyPrincipal()], actions=["s3:*"],
            resources=[f"arn:aws:s3:::{n}" for n in platform] + [f"arn:aws:s3:::{n}/*" for n in platform],
            # The name alone could be squatted in another account; the owner must be this one (s3:ResourceAccount
            # is the key AWS's S3 gateway-endpoint page documents).
            conditions={"StringEquals": {"s3:ResourceAccount": cdk.Aws.ACCOUNT_ID}}))
        self.s3_endpoint.add_to_policy(iam.PolicyStatement(
            sid="AwsManagedBuckets", principals=[iam.AnyPrincipal()], actions=["s3:GetObject"],
            resources=[f"arn:aws:s3:::{n}/*" for n in naming.aws_bucket_names(ctx)]))

        self.node_sg = ec2.SecurityGroup(self, "NodeSg", vpc=self.vpc, description=NODE_SG_DESCRIPTION,
                                         allow_all_outbound=True)
        self.node_sg.add_ingress_rule(self.node_sg, ec2.Port.all_traffic(), "node to node, inside the group")

