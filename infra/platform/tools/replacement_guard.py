#!/usr/bin/env python3
"""Fail when a `cdk diff` would replace a stateful or network resource (spec/infra package.md §8).

    cdk diff --template cdk/deployed/<stack>.template.json <stack> 2>&1 | python3 replacement_guard.py --message "$MSG"

`cdk diff --template` compares against a committed copy of the last deployed template, so CI needs no AWS
credentials (T05 commits the copies at each deploy). A replacement is allowed only when the commit message carries
`Allow-Replace: <logical id>` for that resource.
"""
from __future__ import annotations

import argparse
import re
import sys

GUARDED = {
    "AWS::EC2::Instance", "AWS::EC2::Volume", "AWS::EC2::SecurityGroup", "AWS::EC2::VPC", "AWS::EC2::Subnet",
    "AWS::EC2::RouteTable", "AWS::EC2::InternetGateway", "AWS::EC2::VPCEndpoint", "AWS::S3::Bucket",
    "AWS::KMS::Key", "AWS::KMS::Alias", "AWS::ECR::Repository", "AWS::IAM::OIDCProvider", "AWS::SES::EmailIdentity",
    # T6: replacing any of these is create-then-delete of a duplicate (a second 0.0.0.0/0 route, a second
    # association of the subnet, the same ingress rule twice), which fails or cuts every node's path.
    "AWS::EC2::VPCGatewayAttachment", "AWS::EC2::Route", "AWS::EC2::SubnetRouteTableAssociation",
    "AWS::EC2::SecurityGroupIngress", "AWS::EC2::SecurityGroupEgress",
    # CDK's handler (aws-cdk-lib 2.279.0) revokes the default group's rules on Create and AUTHORIZES them again on
    # Delete. A replacement creates the new resource, then deletes the old one: the default group ends up open.
    "Custom::VpcRestrictDefaultSG",
    # T8: a bucket's one policy; a replacement creates the new one, then DeleteBucketPolicy removes it (R12, R16).
    "AWS::S3::BucketPolicy",
    # T8 D06: roles are named (the push role's ARN is a repository variable; R16 conditions name task 9's roles),
    # so a replacement collides with the name or changes the ARN.
    "AWS::IAM::Role",
    # T10 D07: the alert topic is named and its subscriptions are confirmed by hand (FU-T10-1); a new one drops them
    # and changes the ARN Alertmanager uses. A replaced trail leaves a gap in the record and collides by name.
    "AWS::SNS::Topic", "AWS::CloudTrail::Trail",
}
# Every CloudFormation type the platform's stacks create is in GUARDED or here, with the reason it may be
# replaced (T5 D09; a cdk test enforces it). The task that adds a type decides, in the same commit.
UNGUARDED: dict[str, str] = {
    "AWS::EC2::FlowLog": "T6: REJECT-only flow log; a replacement loses minutes of records about refused traffic",
    "AWS::Logs::LogGroup": "T6: holds REJECT flow logs for 14 days; not evidence that must survive (D05)",
    "AWS::IAM::Policy": "T6, T9: a role's inline policy; recreated with no data, its role unchanged",
    "AWS::IAM::InstanceProfile": "T9 D09: the node profile; the instance takes a new one with no interruption",
    "AWS::EC2::LaunchTemplate": "T9 D09: holds only stop protection and auto-recovery; a new template is a new "
                                "instance LaunchTemplate value, which shows as the guarded instance's replacement",
    "AWS::Lambda::Function": "T6, T9: CDK's handlers (the default security group's rules; CfnJson); stateless",
    "AWS::SNS::TopicPolicy": "T10: the alert topic's publishers; recreated with no data",
    "AWS::CloudWatch::Alarm": "T10: a status-check alarm; a new one re-evaluates from the metric within minutes",
    "AWS::Budgets::Budget": "T10: R38's budget; Budgets recomputes spend and forecast from the bill",
    "Custom::AWSCDKCfnJson": "T9: renders a workload role's trust condition, whose keys hold the issuer's token "
                             "host; a replacement re-renders the same value",
}
# cdk diff prints e.g. "[~] AWS::EC2::SecurityGroup NodeSg NodeSg1234 replace" and, under it,
# " └─ [~] GroupDescription (requires replacement)". Both forms are caught.
RESOURCE = re.compile(r"^\[[~+-]\]\s+(AWS::\w+::\w+)\s+(\S+)\s+(\S+)(.*)$")
# The CLI's own markers (read from aws-cdk 2.1152.0's source): a resource line ends "replace" or "may be
# replaced"; a property line carries " (requires replacement)" or " (may cause replacement)". A value line that
# merely contains the word is not one of them (Kimi T5-IR04).
RESOURCE_REPLACING = re.compile(r"\s(replace|may be replaced)\s*$")
PROPERTY_REPLACING = re.compile(r"\((requires replacement|may cause replacement)\)")


def replacements(diff: str) -> list[tuple[str, str]]:
    found: list[tuple[str, str]] = []
    current = None
    for raw in diff.splitlines():
        line = raw.strip()
        m = RESOURCE.match(line)
        if m:
            current = (m.group(1), m.group(3))
            if RESOURCE_REPLACING.search(m.group(4)):
                found.append(current)
            continue
        if current and PROPERTY_REPLACING.search(line) and current not in found:
            found.append(current)
        if not line:
            current = None
    return found


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--message", default="", help="the commit message (for Allow-Replace lines)")
    a = ap.parse_args(argv)
    allowed = set(re.findall(r"^Allow-Replace:\s*(\S+)\s*$", a.message, flags=re.M))
    blocked = [(t, lid) for t, lid in replacements(sys.stdin.read()) if t in GUARDED and lid not in allowed]
    for t, lid in blocked:
        print(f"replacement_guard: {t} {lid} would be replaced; add 'Allow-Replace: {lid}' to the commit message "
              f"only after reading what it destroys", file=sys.stderr)
    print(f"replacement_guard: {len(blocked)} blocked replacement(s)")
    return 1 if blocked else 0


if __name__ == "__main__":
    sys.exit(main())
