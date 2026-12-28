"""T09: the cluster stack (L2, L8, R13, R16's IAM half, R17's IMDS half)."""
import fnmatch
import ipaddress
import json
import os
import sys
import unittest

import aws_cdk as cdk
from aws_cdk import aws_iam as iam
from aws_cdk.assertions import Template

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import naming  # noqa: E402
from test_t08_data import buckets  # noqa: E402

# R16's own table, typed here on purpose (never read from the stack under test): who alone may call each action on
# each restricted resource. A key by its design §4c name, a bucket by its purpose. An entry restricts; it does not
# say the role holds the action (Kimi T9-IR01): auth is never granted kms:Encrypt (it wraps with GenerateDataKey),
# and the entry makes any other role's Encrypt on mfa-kek a breach, as T07's key policy denies it.
R16 = {
    ("kms:Sign", "key", "attestation"): "crypto",
    ("kms:GenerateDataKey", "key", "mfa-kek"): "auth",
    ("kms:Decrypt", "key", "mfa-kek"): "auth",
    ("kms:Encrypt", "key", "mfa-kek"): "auth",
    ("s3:PutObject", "bucket", "receipts"): "payment",
    ("s3:PutObject", "bucket", "observations"): "crypto",
}
IMDS = {"HttpEndpoint": "enabled", "HttpPutResponseHopLimit": 1, "HttpTokens": "required"}  # L2, R17


def ctx(env):
    return platform_app.platform_context(env)


def templates_of(stacks: dict) -> dict:
    return {name: Template.from_stack(st).to_json() for name, st in stacks.items()}


def exports_by_name(templates: dict) -> dict:
    """{export name: (producing stack, rendered value)} across the given templates."""
    out = {}
    for name, t in templates.items():
        for o in t.get("Outputs", {}).values():
            if "Export" in o:
                out[o["Export"]["Name"]] = (name, o["Value"])
    return out


def renderer(templates: dict, home: str):
    """A renderer for `home`'s values: Ref and GetAtt as <stack:id> / <stack:id.Attr>, imports resolved to the
    value their producer exports."""
    exports = exports_by_name(templates)

    def r(value, stack=home):
        if isinstance(value, (str, int, bool)):
            return value
        if isinstance(value, list):
            return [r(v, stack) for v in value]
        if "Ref" in value:
            return f"<{stack}:{value['Ref']}>"
        if "Fn::GetAtt" in value:
            return f"<{stack}:{value['Fn::GetAtt'][0]}.{value['Fn::GetAtt'][1]}>"
        if "Fn::Join" in value:
            return "".join(str(r(p, stack)) for p in value["Fn::Join"][1])
        if "Fn::ImportValue" in value:
            producer, v = exports[value["Fn::ImportValue"]]
            return r(v, producer)
        if not any(k.startswith("Fn::") for k in value):
            return {k: r(v, stack) for k, v in value.items()}
        raise AssertionError(f"unexpected value {value!r}")
    return r


def env_templates(env):
    return {name: harness.template(env, name) for name in harness.NAMES}


def of_type(t, type_):
    return {lid: r for lid, r in t["Resources"].items() if r["Type"] == type_}


def key_ids(templates, c):
    """{design §4c key name: its logical id in the security stack}, found by the alias the key carries."""
    out = {}
    for a in of_type(templates["security"], "AWS::KMS::Alias").values():
        for key in naming.KEYS:
            if a["Properties"]["AliasName"] == naming.key_alias(c, key):
                target = a["Properties"]["TargetKeyId"]
                out[key] = target["Ref"] if "Ref" in target else target["Fn::GetAtt"][0]
    return out


def roles(t, c, r):
    """{identity (role name without its project-env prefix): (logical id, role)} in the cluster template."""
    prefix = naming.role_name(c, "")
    return {r(x["Properties"]["RoleName"])[len(prefix):]: (lid, x) for lid, x in of_type(t, "AWS::IAM::Role").items()
            if "RoleName" in x["Properties"]}


def statements_by_role(t, r):
    """{role logical id: [statement]} from the template's AWS::IAM::Policy resources."""
    out = {}
    for p in of_type(t, "AWS::IAM::Policy").values():
        for ref in p["Properties"]["Roles"]:
            out.setdefault(ref["Ref"], []).extend(p["Properties"]["PolicyDocument"]["Statement"])
    return out


def as_list(v):
    return v if isinstance(v, list) else [v]


def r16_violations(templates: dict, env: str, c: dict) -> list[str]:
    """Every Allow in the cluster stack that lets a role other than R16's named one call a restricted action on its
    resource. Wildcards count: an action pattern matching the action, or a resource of '*'."""
    t = templates["cluster"]
    r = renderer(templates, "cluster")
    keys = key_ids(templates, c)
    bucket_ids = {p: lid for p, (lid, _, _) in buckets(templates["data"]).items()}
    targets = {("key", k): f"<security:{lid}.Arn>" for k, lid in keys.items()}
    targets.update({("bucket", p): f"<data:{lid}.Arn>" for p, lid in bucket_ids.items()})
    by_lid = {lid: name for name, (lid, _) in roles(t, c, r).items()}
    found = []
    for lid, statements in statements_by_role(t, r).items():
        who = by_lid.get(lid, lid)
        for st in statements:
            if st["Effect"] != "Allow":
                continue
            resources = [str(x) for x in as_list(r(st["Resource"]))]
            for (action, kind, name), allowed in R16.items():
                hits_action = any(fnmatch.fnmatch(action.lower(), a.lower()) for a in as_list(st["Action"]))
                target = targets[(kind, name)]
                hits_resource = any(x == "*" or x.startswith(target) for x in resources)
                if hits_action and hits_resource and who != allowed:
                    found.append(f"{env}: {who} may {action} on {name}")
    return found


def fixture(env, breach=None):
    """The four stacks the cluster stack is built from, with an optional change to the cluster stack."""
    c = ctx(env)
    app = cdk.App(context=platform_app.cdk_json_context())
    built = {}
    for cls, deps in platform_app.ORDER[:4]:
        built[cls.NAME] = cls(app, env, ctx=c, deps={d: built[d] for d in deps})
    if breach:
        breach(built["cluster"])
    return templates_of(built), c


class InstancesTest(unittest.TestCase):
    def nodes(self, env):
        ts = env_templates(env)
        r = renderer(ts, "cluster")
        subnets = {f"<network:{lid}>": s["Properties"] for lid, s in
                   of_type(ts["network"], "AWS::EC2::Subnet").items()}
        return ts, r, subnets, of_type(ts["cluster"], "AWS::EC2::Instance")

    def test_one_node_per_availability_zone_at_its_fixed_address(self):
        # L2, D05: the subnet's network plus the config offset, computed here from the template's own subnet.
        for env in harness.ENVS:
            c = ctx(env)
            ts, r, subnets, nodes = self.nodes(env)
            self.assertEqual(len(nodes), c["nodes"]["count"])
            seen = []
            for n in nodes.values():
                p = n["Properties"]
                subnet = subnets[r(p["SubnetId"])]
                net = ipaddress.ip_network(subnet["CidrBlock"])
                with self.subTest(env=env, az=subnet["AvailabilityZone"]):
                    self.assertEqual(p["PrivateIpAddress"], str(net.network_address + c["nodes"]["host_offset"]))
                    self.assertTrue(subnet["MapPublicIpOnLaunch"])  # L5: its own public address, no NAT
                seen.append(subnet["AvailabilityZone"])
            self.assertEqual(sorted(seen), sorted(c["aws"]["availability_zones"]))

    def test_every_node_is_the_config_image_and_type_with_imds_v2_hop_one_and_no_way_in(self):
        for env in harness.ENVS:
            c = ctx(env)
            ts, r, _, nodes = self.nodes(env)
            (sg,) = of_type(ts["network"], "AWS::EC2::SecurityGroup")
            for lid, n in nodes.items():
                p = n["Properties"]
                with self.subTest(env=env, node=lid):
                    self.assertEqual(p["ImageId"], c["nodes"]["ami_id"])
                    self.assertEqual(p["InstanceType"], c["nodes"]["instance_type"])
                    self.assertEqual(p["MetadataOptions"], IMDS)
                    self.assertIs(p["DisableApiTermination"], True)
                    self.assertEqual(r(p["SecurityGroupIds"]), [f"<network:{sg}.GroupId>"])
                    for absent in ("KeyName", "UserData", "NetworkInterfaces", "SecurityGroups"):
                        self.assertNotIn(absent, p)  # R15: no key pair, no SSH, no second group

    def test_stop_protection_and_automatic_recovery_come_from_the_one_launch_template(self):
        # L2: CloudFormation's instance has no DisableApiStop (measured); the template holds only these two.
        for env in harness.ENVS:
            ts, r, _, nodes = self.nodes(env)
            (lid, lt), = of_type(ts["cluster"], "AWS::EC2::LaunchTemplate").items()
            self.assertEqual(lt["Properties"]["LaunchTemplateData"],
                             {"DisableApiStop": True, "MaintenanceOptions": {"AutoRecovery": "default"}})
            for n in nodes.values():
                self.assertEqual(r(n["Properties"]["LaunchTemplate"]),
                                 {"LaunchTemplateId": f"<cluster:{lid}>",
                                  "Version": f"<cluster:{lid}.LatestVersionNumber>"})

    def test_root_volumes_are_gp3_on_the_platform_key_and_go_with_the_node(self):
        # R13; L6: nothing stateful in this stack (a node's etcd member is rebuilt from the others, R41).
        for env in harness.ENVS:
            c = ctx(env)
            ts, r, _, nodes = self.nodes(env)
            platform = key_ids(ts, c)["platform"]
            for n in nodes.values():
                (bdm,) = n["Properties"]["BlockDeviceMappings"]
                self.assertEqual(bdm["DeviceName"], "/dev/sda1")
                ebs = dict(bdm["Ebs"])
                self.assertEqual(r(ebs.pop("KmsKeyId")), f"<security:{platform}.Arn>")
                self.assertEqual(ebs, {"VolumeType": "gp3", "VolumeSize": c["nodes"]["root_volume_gb"],
                                       "Encrypted": True, "DeleteOnTermination": True})
            self.assertEqual(of_type(ts["cluster"], "AWS::EC2::Volume"), {})

    def test_no_node_is_spot_in_either_environment(self):
        # L18 amended 2026-12-28: Spot takes no stop or termination protection.
        for env in harness.ENVS:
            text = json.dumps(harness.template(env, "cluster"))
            self.assertNotIn("InstanceMarketOptions", text)
            self.assertNotIn("SpotPrice", text)

    def test_the_node_profile_holds_the_node_role(self):
        for env in harness.ENVS:
            c = ctx(env)
            ts, r, _, nodes = self.nodes(env)
            (plid, profile), = of_type(ts["cluster"], "AWS::IAM::InstanceProfile").items()
            node_lid, _ = roles(ts["cluster"], c, r)["node"]
            self.assertEqual(r(profile["Properties"]["Roles"]), [f"<cluster:{node_lid}>"])
            for n in nodes.values():
                self.assertEqual(r(n["Properties"]["IamInstanceProfile"]), f"<cluster:{plid}>")


class NodeRoleTest(unittest.TestCase):
    def node(self, env):
        c = ctx(env)
        ts = env_templates(env)
        r = renderer(ts, "cluster")
        lid, role = roles(ts["cluster"], c, r)["node"]
        sts = {s["Sid"]: s for s in statements_by_role(ts["cluster"], r)[lid]}
        return c, ts, r, role, sts

    def test_trusted_by_ec2_with_only_the_ssm_agent_policy_managed(self):
        for env in harness.ENVS:
            _, _, r, role, _ = self.node(env)
            p = role["Properties"]
            self.assertEqual(p["AssumeRolePolicyDocument"]["Statement"], [{
                "Action": "sts:AssumeRole", "Effect": "Allow", "Principal": {"Service": "ec2.amazonaws.com"}}])
            self.assertEqual(r(p["ManagedPolicyArns"]),
                             ["arn:<cluster:AWS::Partition>:iam::aws:policy/AmazonSSMManagedInstanceCore"])
            self.assertNotIn("Path", p)

    def test_exactly_ecr_pull_ebs_csi_and_its_two_buckets(self):
        # L8: the node's own needs, statement by statement (frozen brief).
        for env in harness.ENVS:
            c, ts, r, _, sts = self.node(env)
            b = {p: lid for p, (lid, _, _) in buckets(ts["data"]).items()}
            platform = f"<security:{key_ids(ts, c)['platform']}.Arn>"
            repos = sorted(f"<data:{lid}.Arn>" for lid in of_type(ts["data"], "AWS::ECR::Repository"))
            instances = sorted(f"arn:<cluster:AWS::Partition>:ec2:{c['aws']['region']}:<cluster:AWS::AccountId>:"
                               f"instance/<cluster:{lid}>" for lid in of_type(ts["cluster"], "AWS::EC2::Instance"))
            volumes = f"arn:<cluster:AWS::Partition>:ec2:{c['aws']['region']}:<cluster:AWS::AccountId>:volume/*"
            via = lambda svc: {"StringEquals": {"kms:ViaService": f"{svc}.{c['aws']['region']}.<cluster:AWS::URLSuffix>"}}  # noqa: E731
            csi = "ebs.csi.aws.com/cluster"
            expected = {
                "EcrToken": (["ecr:GetAuthorizationToken"], ["*"], None),
                "EcrPull": (["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"],
                            repos, None),
                "CsiDescribe": (sorted(["ec2:DescribeAvailabilityZones", "ec2:DescribeInstances",
                                        "ec2:DescribeInstanceTypes", "ec2:DescribeTags", "ec2:DescribeVolumes",
                                        "ec2:DescribeVolumesModifications", "ec2:DescribeVolumeStatus"]), ["*"], None),
                "CsiCreateTagged": (["ec2:CreateVolume"], [volumes],
                                    {"StringEquals": {f"aws:RequestTag/{csi}": "true"}}),
                "CsiTagOnCreate": (["ec2:CreateTags"], [volumes], {"StringEquals": {"ec2:CreateAction": "CreateVolume"}}),
                "CsiOnTaggedVolumes": (sorted(["ec2:AttachVolume", "ec2:DetachVolume", "ec2:ModifyVolume",
                                               "ec2:DeleteVolume"]), [volumes],
                                       {"StringEquals": {f"ec2:ResourceTag/{csi}": "true"}}),
                "CsiAttachToTheNodes": (["ec2:AttachVolume", "ec2:DetachVolume"], instances, None),
                "EbsKeyThroughEc2": (sorted(["kms:GenerateDataKeyWithoutPlaintext", "kms:Decrypt", "kms:ReEncrypt*",
                                             "kms:DescribeKey"]), [platform], via("ec2")),
                "EbsGrantsForAwsResources": (["kms:CreateGrant"], [platform],
                                             {**via("ec2"), "Bool": {"kms:GrantIsForAWSResource": "true"}}),
                "EtcdSnapshots": (sorted(["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]),
                                  [f"<data:{b['etcd-snapshots']}.Arn>/*"], None),
                "EtcdSnapshotList": (["s3:ListBucket"], [f"<data:{b['etcd-snapshots']}.Arn>"], None),
                "AnsibleTransfer": (sorted(["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]),
                                    [f"<data:{b['ssm-transfer']}.Arn>/*"], None),
                "BucketKeyThroughS3": (sorted(["kms:GenerateDataKey", "kms:Decrypt"]), [platform], via("s3")),
                "NoPlatformParameters": (["ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"],
                                         [f"arn:<cluster:AWS::Partition>:ssm:{c['aws']['region']}:"
                                          f"<cluster:AWS::AccountId>:parameter/{c['tags']['project']}/"
                                          f"{c['environment']['name']}/*"], None),
            }
            self.assertEqual(sorted(sts), sorted(expected))
            for sid, (actions, resources, condition) in expected.items():
                st = sts[sid]
                with self.subTest(env=env, sid=sid):
                    self.assertEqual(st["Effect"], "Deny" if sid == "NoPlatformParameters" else "Allow")
                    self.assertEqual(sorted(as_list(st["Action"])), sorted(actions))
                    self.assertEqual(sorted(as_list(r(st["Resource"]))), sorted(resources))
                    self.assertEqual((r(st["Condition"]) if "Condition" in st else None), condition)


class ClusterIssuerTest(unittest.TestCase):
    def test_the_provider_is_the_oidc_bucket_regional_url_for_sts_and_is_an_output(self):
        # L8, D04, D12: the URL task 13 gives kube-apiserver; IAM validates it by its trusted CAs (no thumbprint).
        for env in harness.ENVS:
            ts = env_templates(env)
            r = renderer(ts, "cluster")
            oidc = buckets(ts["data"])["oidc-discovery"][0]
            (provider,) = of_type(ts["cluster"], "AWS::IAM::OIDCProvider").values()
            url = f"https://<data:{oidc}.RegionalDomainName>"
            self.assertEqual(r(provider["Properties"]["Url"]), url)
            self.assertEqual(provider["Properties"]["ClientIdList"], ["sts.amazonaws.com"])
            self.assertNotIn("ThumbprintList", provider["Properties"])
            out = ts["cluster"]["Outputs"]["ServiceAccountIssuer"]
            self.assertEqual(r(out["Value"]), url)


class WorkloadRolesTest(unittest.TestCase):
    def setup(self, env):
        c = ctx(env)
        ts = env_templates(env)
        r = renderer(ts, "cluster")
        return c, ts, r, roles(ts["cluster"], c, r), statements_by_role(ts["cluster"], r)

    def trust(self, t, r, role):
        """The rendered trust of a workload role: its statement, and the condition its CfnJson resource holds."""
        (st,) = role["Properties"]["AssumeRolePolicyDocument"]["Statement"]
        cond_lid = st["Condition"]["StringEquals"]["Fn::GetAtt"][0]
        value = json.loads(r(t["Resources"][cond_lid]["Properties"]["Value"]))
        return st, value

    def test_one_role_per_identity_each_trusted_by_exactly_its_service_account(self):
        # R16, L8: StringEquals on sub and aud, from the cluster's provider; named by naming.role_name, no path.
        for env in harness.ENVS:
            c, ts, r, rs, _ = self.setup(env)
            (plid,) = of_type(ts["cluster"], "AWS::IAM::OIDCProvider")
            host = f"<data:{buckets(ts['data'])['oidc-discovery'][0]}.RegionalDomainName>"
            self.assertEqual(sorted(set(rs) - {"node"}), sorted(c["identities"]))
            for name, who in c["identities"].items():
                lid, role = rs[name]
                st, condition = self.trust(ts["cluster"], r, role)
                with self.subTest(env=env, identity=name):
                    self.assertEqual(r(role["Properties"]["RoleName"]), naming.role_name(c, name))
                    self.assertNotIn("Path", role["Properties"])
                    self.assertEqual(role["Properties"]["MaxSessionDuration"], 3600)
                    self.assertEqual(st["Action"], "sts:AssumeRoleWithWebIdentity")
                    self.assertEqual(r(st["Principal"]), {"Federated": f"<cluster:{plid}.Arn>"})
                    self.assertEqual(list(st["Condition"]), ["StringEquals"])
                    self.assertEqual(condition, {
                        f"{host}:sub": f"system:serviceaccount:{who['namespace']}:{who['service_account']}",
                        f"{host}:aud": "sts.amazonaws.com"})

    def test_each_identity_has_exactly_its_permissions(self):
        for env in harness.ENVS:
            c, ts, r, rs, by_role = self.setup(env)
            k = {n: f"<security:{lid}.Arn>" for n, lid in key_ids(ts, c).items()}
            b = {p: f"<data:{lid}.Arn>" for p, (lid, _, _) in buckets(ts["data"]).items()}
            region = c["aws"]["region"]
            via = lambda svc: {"StringEquals": {"kms:ViaService": f"{svc}.{region}.<cluster:AWS::URLSuffix>"}}  # noqa: E731
            params = (f"arn:<cluster:AWS::Partition>:ssm:{region}:<cluster:AWS::AccountId>:parameter/"
                      f"{c['tags']['project']}/{c['environment']['name']}/*")
            expected = {
                "auth": {("kms:Decrypt", "kms:GenerateDataKey"): ([k["mfa-kek"]], None)},
                "crypto": {("kms:GetPublicKey", "kms:Sign"): ([k["attestation"]], None),
                           ("s3:PutObject",): ([b["observations"] + "/*"], None),
                           ("kms:GenerateDataKey",): ([k["platform"]], via("s3"))},
                "payment": {("s3:PutObject",): ([b["receipts"] + "/*"], None),
                            ("s3:GetObject",): ([b["receipts"] + "/*"], None),
                            ("s3:ListBucket",): ([b["receipts"]], None),
                            ("kms:Decrypt", "kms:GenerateDataKey"): ([k["platform"]], via("s3"))},
                "notification": {},  # D06: SES waits for FU-T08-1
                "external-secrets": {("ssm:GetParameter", "ssm:GetParameters", "ssm:GetParametersByPath"):
                                     ([params], None),
                                     ("kms:Decrypt",): ([k["platform"]], via("ssm"))},
                "postgres-backup": {("s3:DeleteObject", "s3:GetObject", "s3:PutObject"): ([b["backups"] + "/*"], None),
                                    ("s3:GetBucketLocation", "s3:ListBucket"): ([b["backups"]], None),
                                    ("kms:Decrypt", "kms:GenerateDataKey"): ([k["platform"]], via("s3"))},
            }
            self.assertEqual(sorted(expected), sorted(c["identities"]))
            for name, want in expected.items():
                lid, _ = rs[name]
                got = {}
                for st in by_role.get(lid, []):
                    self.assertEqual(st["Effect"], "Allow")
                    got[tuple(sorted(as_list(st["Action"])))] = (sorted(as_list(r(st["Resource"]))),
                                                                 (r(st["Condition"]) if "Condition" in st else None))
                with self.subTest(env=env, identity=name):
                    self.assertEqual(got, want)

    def test_notification_can_send_nothing_yet(self):
        # D06 (owner, FU-T08-1): no SES action anywhere until Q6's domain exists, and no policy at all on its role
        # (Kimi T9-IR03).
        for env in harness.ENVS:
            c, ts, r, rs, by_role = self.setup(env)
            self.assertNotIn(rs["notification"][0], by_role)
            self.assertNotIn('"ses:', json.dumps(harness.template(env, "cluster")))

    def test_every_role_name_fits_iam(self):
        for env in harness.ENVS:
            c, ts, r, rs, _ = self.setup(env)
            for name in rs:
                self.assertLessEqual(len(naming.role_name(c, name)), 64, name)


class R16Test(unittest.TestCase):
    def test_only_the_named_service_may_sign_use_the_mfa_key_or_write_a_locked_bucket(self):
        for env in harness.ENVS:
            self.assertEqual(r16_violations(env_templates(env), env, ctx(env)), [])

    def test_the_check_finds_each_breach(self):
        c = ctx("prod")
        breaches = {
            "a second signer": (lambda st: st.node_role.add_to_policy(iam.PolicyStatement(
                actions=["kms:Sign"], resources=[st.keys["attestation"].key_arn])), "prod: node may kms:Sign on attestation"),
            "a wildcard writer": (lambda st: st.workload_roles["payment"].add_to_policy(iam.PolicyStatement(
                actions=["s3:Put*"], resources=[st.buckets["observations"].arn_for_objects("*")])),
                "prod: payment may s3:PutObject on observations"),
            "a second receipts writer": (lambda st: st.workload_roles["crypto"].add_to_policy(iam.PolicyStatement(
                actions=["s3:PutObject"], resources=[st.buckets["receipts"].arn_for_objects("*")])),
                "prod: crypto may s3:PutObject on receipts"),  # Kimi T9-IR04
            "kms:* on everything": (lambda st: st.workload_roles["external-secrets"].add_to_policy(
                iam.PolicyStatement(actions=["kms:*"], resources=["*"])),
                "prod: external-secrets may kms:Decrypt on mfa-kek"),
        }
        clean, _ = fixture("prod")
        self.assertEqual(r16_violations(clean, "prod", c), [])
        for label, (breach, expected) in breaches.items():
            with self.subTest(breach=label):
                ts, _ = fixture("prod", breach)
                self.assertIn(expected, r16_violations(ts, "prod", c))


class OutputsTest(unittest.TestCase):
    def test_the_inventory_and_the_issuer_are_plain_outputs(self):
        # AC5: task 12's inventory reads each node's id, zone and address.
        for env in harness.ENVS:
            ts = env_templates(env)
            r = renderer(ts, "cluster")
            # The ops stack's imports (T10) are CDK's ExportsOutput* exports, which ExportsTest pins.
            outputs = {k: o for k, o in ts["cluster"]["Outputs"].items() if not k.startswith("ExportsOutput")}
            nodes = sorted(of_type(ts["cluster"], "AWS::EC2::Instance"))
            self.assertEqual(sorted(outputs), sorted(
                [f"Node{i}{k}" for i in range(len(nodes)) for k in ("InstanceId", "AvailabilityZone", "PrivateIp")]
                + ["ServiceAccountIssuer"]))
            self.assertTrue(all("Export" not in o for o in outputs.values()))
            for i, lid in enumerate(nodes):
                self.assertEqual(r(outputs[f"Node{i}InstanceId"]["Value"]), f"<cluster:{lid}>")
                self.assertEqual(r(outputs[f"Node{i}PrivateIp"]["Value"]), f"<cluster:{lid}.PrivateIp>")
                self.assertEqual(r(outputs[f"Node{i}AvailabilityZone"]["Value"]), f"<cluster:{lid}.AvailabilityZone>")


class LaterTasksTest(unittest.TestCase):
    def test_the_attributes_tasks_10_and_22_use(self):
        st = harness.stacks("prod")["cluster"]
        c = ctx("prod")
        self.assertEqual(len(st.instances), c["nodes"]["count"])
        self.assertEqual(sorted(st.workload_roles), sorted(c["identities"]))
        self.assertTrue(st.issuer_url.startswith("https://"))
        self.assertIsNotNone(st.node_role)


if __name__ == "__main__":
    unittest.main()
