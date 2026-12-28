"""T06: the network stack (L5, R14, R48, task 6) and the R14 check every stack inherits."""
import ipaddress
import os
import sys
import unittest

import aws_cdk as cdk
from aws_cdk import aws_ec2 as ec2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import naming, network  # noqa: E402


def of_type(t, type_):
    return {k: r for k, r in t["Resources"].items() if r["Type"] == type_}


def ctx(env):
    return platform_app.platform_context(env)


class VpcTest(unittest.TestCase):
    def test_one_public_subnet_per_az_with_the_config_cidrs(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                c = ctx(env)
                vpc = ipaddress.ip_network(c["network"]["vpc_cidr"])
                want = [str(n) for n in vpc.subnets(new_prefix=c["network"]["subnet_prefix"])][:3]
                subnets = sorted(of_type(harness.template(env, "network"), "AWS::EC2::Subnet").values(),
                                 key=lambda r: r["Properties"]["CidrBlock"])
                self.assertEqual([(s["Properties"]["CidrBlock"], s["Properties"]["AvailabilityZone"]) for s in subnets],
                                 list(zip(want, c["aws"]["availability_zones"])))
                for s in subnets:
                    self.assertIs(s["Properties"]["MapPublicIpOnLaunch"], True)  # no NAT: own address (L5)
                vpcs = of_type(harness.template(env, "network"), "AWS::EC2::VPC")
                self.assertEqual([v["Properties"]["CidrBlock"] for v in vpcs.values()], [str(vpc)])

    def test_the_two_environments_never_overlap(self):
        a, b = (ipaddress.ip_network(ctx(e)["network"]["vpc_cidr"]) for e in harness.ENVS)
        self.assertFalse(a.overlaps(b))

    def test_no_nat_no_private_subnet_no_interface_endpoint(self):
        for env in harness.ENVS:  # Kimi T6-T05
            with self.subTest(env=env):
                t = harness.template(env, "network")
                self.assertEqual(of_type(t, "AWS::EC2::NatGateway"), {})
                self.assertEqual(of_type(t, "AWS::EC2::EIP"), {})
                endpoints = of_type(t, "AWS::EC2::VPCEndpoint")
                self.assertEqual([e["Properties"]["VpcEndpointType"] for e in endpoints.values()], ["Gateway"])

    def test_every_subnet_routes_the_internet_through_the_gateway(self):
        t = harness.template("prod", "network")
        routes = of_type(t, "AWS::EC2::Route").values()
        self.assertEqual(len(routes), 3)
        igw = next(iter(of_type(t, "AWS::EC2::InternetGateway")))
        for r in routes:
            self.assertEqual(r["Properties"]["DestinationCidrBlock"], "0.0.0.0/0")
            self.assertEqual(r["Properties"]["GatewayId"], {"Ref": igw})


class NodeSecurityGroupTest(unittest.TestCase):
    def setUp(self):
        self.t = harness.template("prod", "network")
        (self.lid, self.sg), = of_type(self.t, "AWS::EC2::SecurityGroup").items()

    def test_the_description_is_the_pinned_text(self):
        # Changing it replaces the group and can replace the instances and their disks (agents.md). This test
        # failing means the description was edited: put it back.
        self.assertEqual(network.NODE_SG_DESCRIPTION,
                         "Themistra nodes: intra-group traffic only; no ingress from outside the VPC (L5, R14)")
        self.assertEqual(self.sg["Properties"]["GroupDescription"], network.NODE_SG_DESCRIPTION)

    def test_the_only_ingress_is_from_the_group_itself(self):
        self.assertNotIn("SecurityGroupIngress", self.sg["Properties"])
        rules = list(of_type(self.t, "AWS::EC2::SecurityGroupIngress").values())
        self.assertEqual(len(rules), 1)
        me = {"Fn::GetAtt": [self.lid, "GroupId"]}
        self.assertEqual(rules[0]["Properties"]["GroupId"], me)
        self.assertEqual(rules[0]["Properties"]["SourceSecurityGroupId"], me)
        self.assertEqual(rules[0]["Properties"]["IpProtocol"], "-1")

    def test_egress_is_open_at_this_layer(self):
        # Narrowed in-cluster by Cilium (design §4a); nodes reach AWS APIs, ECR and RPC providers directly (L5).
        self.assertEqual(self.sg["Properties"]["SecurityGroupEgress"],
                         [{"CidrIp": "0.0.0.0/0", "Description": "Allow all outbound traffic by default",
                           "IpProtocol": "-1"}])


class R14Test(unittest.TestCase):
    def test_no_stack_admits_the_internet(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                self.assertEqual(harness.internet_ingress(harness.all_templates(env)), [])

    def test_the_check_finds_every_form_of_world_ingress(self):
        # A fixture with each form the helper reads, so its emptiness above is not vacuous.
        a = cdk.App()
        st = cdk.Stack(a, "fixture")
        vpc = ec2.CfnVPC(st, "V", cidr_block="10.0.0.0/16")
        ec2.CfnSecurityGroup(st, "Inline", group_description="x", vpc_id=vpc.ref, security_group_ingress=[
            ec2.CfnSecurityGroup.IngressProperty(ip_protocol="tcp", from_port=443, to_port=443, cidr_ip="0.0.0.0/0")])
        ec2.CfnSecurityGroupIngress(st, "Rule", ip_protocol="tcp", from_port=22, to_port=22, cidr_ipv6="::/0",
                                    group_id="sg-1")
        acl = ec2.CfnNetworkAcl(st, "Acl", vpc_id=vpc.ref)
        ec2.CfnNetworkAclEntry(st, "In", network_acl_id=acl.ref, protocol=-1, rule_action="allow", rule_number=1,
                               cidr_block="0.0.0.0/0", egress=False)
        ec2.CfnNetworkAclEntry(st, "Out", network_acl_id=acl.ref, protocol=-1, rule_action="allow", rule_number=2,
                               cidr_block="0.0.0.0/0", egress=True)
        found = harness.internet_ingress({"fixture": cdk.assertions.Template.from_stack(st).to_json()})
        self.assertEqual(sorted(found), ["fixture/In: ingress from 0.0.0.0/0", "fixture/Inline: ingress from 0.0.0.0/0",
                                         "fixture/Rule: ingress from ::/0"])


class S3EndpointTest(unittest.TestCase):
    def statements(self, env="prod"):
        (ep,) = of_type(harness.template(env, "network"), "AWS::EC2::VPCEndpoint").values()
        return {s["Sid"]: s for s in ep["Properties"]["PolicyDocument"]["Statement"]}, ep

    @staticmethod
    def arn(value):
        """A resource ARN as a string, the account token rendered as <account>."""
        if isinstance(value, str):
            return value
        return "".join("<account>" if p == {"Ref": "AWS::AccountId"} else p for p in value["Fn::Join"][1])

    def test_only_the_two_statements(self):
        st, ep = self.statements()
        self.assertEqual(sorted(st), ["AwsManagedBuckets", "PlatformBuckets"])
        self.assertTrue(all(s["Effect"] == "Allow" and s["Principal"] == {"AWS": "*"} for s in st.values()))
        self.assertEqual(ep["Properties"]["ServiceName"]["Fn::Join"][1][-1], ".s3")

    def test_platform_buckets_by_exact_name_and_owned_by_this_account(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                st, _ = self.statements(env)
                s = st["PlatformBuckets"]
                names = [f"themistra-{env}-{p}-<account>" for p in ctx(env)["data"]["buckets"]]
                self.assertEqual(sorted(self.arn(r) for r in s["Resource"]),
                                 sorted([f"arn:aws:s3:::{n}" for n in names] + [f"arn:aws:s3:::{n}/*" for n in names]))
                self.assertEqual(s["Condition"], {"StringEquals": {"s3:ResourceAccount": {"Ref": "AWS::AccountId"}}})
                self.assertEqual(s["Action"], "s3:*")

    def test_aws_managed_buckets_read_only_by_exact_regional_name(self):
        st, _ = self.statements()
        s = st["AwsManagedBuckets"]
        self.assertEqual(s["Action"], "s3:GetObject")
        self.assertNotIn("Condition", s)
        region = ctx("prod")["aws"]["region"]
        self.assertEqual(sorted(s["Resource"]), [f"arn:aws:s3:::amazon-ssm-{region}/*", f"arn:aws:s3:::aws-ssm-{region}/*",
                                                 f"arn:aws:s3:::prod-{region}-starport-layer-bucket/*"])

    def test_no_wildcard_bucket_anywhere(self):
        st, _ = self.statements()
        for s in st.values():
            for r in s["Resource"]:
                bucket = self.arn(r)[len("arn:aws:s3:::"):].split("/")[0]
                self.assertNotIn("*", bucket, r)

    def test_the_endpoint_serves_every_route_table(self):
        t = harness.template("prod", "network")
        (ep,) = of_type(t, "AWS::EC2::VPCEndpoint").values()
        self.assertEqual(sorted(r["Ref"] for r in ep["Properties"]["RouteTableIds"]),
                         sorted(of_type(t, "AWS::EC2::RouteTable")))


class NamingTest(unittest.TestCase):
    def test_a_bucket_outside_the_config_list_is_refused(self):
        with self.assertRaises(ValueError):
            naming.bucket_name(ctx("prod"), "scratch")

    def test_aws_bucket_templates_take_the_region(self):
        region = ctx("rehearsal")["aws"]["region"]
        self.assertEqual(naming.aws_bucket_names(ctx("rehearsal")),
                         [f"prod-{region}-starport-layer-bucket", f"amazon-ssm-{region}", f"aws-ssm-{region}"])


class FlowLogAndDefaultGroupTest(unittest.TestCase):
    def setUp(self):
        self.t = harness.template("prod", "network")

    def test_rejected_traffic_only_to_a_log_group_kept_for_the_config_days(self):
        (fl,) = of_type(self.t, "AWS::EC2::FlowLog").values()
        self.assertEqual(fl["Properties"]["TrafficType"], "REJECT")
        self.assertEqual(fl["Properties"]["LogDestinationType"], "cloud-watch-logs")
        (lid, lg), = of_type(self.t, "AWS::Logs::LogGroup").items()
        self.assertEqual(fl["Properties"]["LogGroupName"], {"Ref": lid})
        self.assertEqual(lg["Properties"]["RetentionInDays"], ctx("prod")["network"]["flow_log_retention_days"])

    def test_the_log_group_goes_with_the_stack(self):
        # D05 (frozen; Kimi T6-IR03 rejected): REJECT records kept 14 days are not evidence that must survive.
        (lg,) = of_type(self.t, "AWS::Logs::LogGroup").values()
        self.assertEqual((lg["DeletionPolicy"], lg["UpdateReplacePolicy"]), ("Delete", "Delete"))

    def test_the_delivery_role_is_trusted_by_flow_logs_and_writes_only_that_group(self):
        # Kimi T6-T07: a wrong trust policy would synth cleanly and deliver nothing.
        (fl,) = of_type(self.t, "AWS::EC2::FlowLog").values()
        role = fl["Properties"]["DeliverLogsPermissionArn"]["Fn::GetAtt"][0]
        self.assertEqual(self.t["Resources"][role]["Properties"]["AssumeRolePolicyDocument"]["Statement"],
                         [{"Action": "sts:AssumeRole", "Effect": "Allow",
                           "Principal": {"Service": "vpc-flow-logs.amazonaws.com"}}])
        (policy,) = [p for p in of_type(self.t, "AWS::IAM::Policy").values()
                     if p["Properties"]["Roles"] == [{"Ref": role}]]
        (lid,) = of_type(self.t, "AWS::Logs::LogGroup")
        self.assertEqual(policy["Properties"]["PolicyDocument"]["Statement"],
                         [{"Action": ["logs:CreateLogStream", "logs:DescribeLogStreams", "logs:PutLogEvents"],
                           "Effect": "Allow", "Resource": {"Fn::GetAtt": [lid, "Arn"]}}])

    def test_the_default_security_group_is_stripped(self):
        (cr,) = of_type(self.t, "Custom::VpcRestrictDefaultSG").values()
        (vpc,) = of_type(self.t, "AWS::EC2::VPC")
        self.assertEqual(cr["Properties"]["DefaultSecurityGroupId"], {"Fn::GetAtt": [vpc, "DefaultSecurityGroup"]})


class NetworkExposesTest(unittest.TestCase):
    def test_the_cluster_stack_gets_the_vpc_three_subnets_and_the_node_group(self):
        n = harness.stacks("prod")["network"]
        self.assertEqual(len(n.subnets), 3)
        self.assertIsInstance(n.node_sg, ec2.SecurityGroup)
        self.assertIsInstance(n.vpc, ec2.Vpc)
        # The exports themselves are T05's ExportsTest's (Kimi T6-IR06): task 9's references change them.


if __name__ == "__main__":
    unittest.main()
