"""Fixture for the replacement guard's CI must-fail step (T5 D05): one stack whose security group description
differs from deployed/themistra-fixture-network.template.json. Environment: GUARD_FIXTURE_DESCRIPTION (the committed
baseline has "nodes, v1"); GUARD_FIXTURE_NEW_RESOURCE (adds a resource); GUARD_FIXTURE_TAG (a tag change, which
replaces nothing); GUARD_FIXTURE_SECOND_STACK (a second stack, never deployed)."""
import os

import aws_cdk as cdk
from aws_cdk import aws_ec2 as ec2

app = cdk.App()
st = cdk.Stack(app, "themistra-fixture-network")
vpc = ec2.CfnVPC(st, "Vpc", cidr_block="10.0.0.0/16")
ec2.CfnSecurityGroup(st, "NodeSg", group_description=os.environ.get("GUARD_FIXTURE_DESCRIPTION", "nodes, v1"),
                     vpc_id=vpc.ref)
if os.environ.get("GUARD_FIXTURE_NEW_RESOURCE"):
    ec2.CfnSecurityGroup(st, "ExtraSg", group_description="added", vpc_id=vpc.ref)
if os.environ.get("GUARD_FIXTURE_TAG"):  # a change that does not replace anything
    cdk.Tags.of(vpc).add("purpose", os.environ["GUARD_FIXTURE_TAG"])
if os.environ.get("GUARD_FIXTURE_SECOND_STACK"):  # a stack with no deployed copy beside one with
    other = cdk.Stack(app, "themistra-fixture-cluster")
    cdk.CfnOutput(other, "Probe", value="x")
app.synth()
