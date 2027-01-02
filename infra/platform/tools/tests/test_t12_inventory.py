"""T12 D07: the inventory from deploy outputs, refused unless the deployed stacks agree with config."""
import copy
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_t02_tools import ConfigSandbox, render  # noqa: E402

TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, TOOLS)
import inventory  # noqa: E402

# Typed here, not computed by the code under test: rehearsal's VPC 10.21.0.0/16 (config), /20 per zone, offset 10.
ADDRESSES = ["10.21.0.10", "10.21.16.10", "10.21.32.10"]
ZONES = ["eu-west-1a", "eu-west-1b", "eu-west-1c"]
IDS = ["i-0123456789abcdef0", "i-0123456789abcdef1", "i-0123456789abcdef2"]
BUCKET = "themistra-rehearsal-ssm-transfer-123456789012"
ETCD_BUCKET = "themistra-rehearsal-etcd-snapshots-123456789012"  # T15 D03
BACKUPS_BUCKET = "themistra-rehearsal-backups-123456789012"  # T20 D05
KEY_ARN = "arn:aws:kms:eu-west-1:123456789012:key/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"  # T17 D07
ATTESTATION_ARN = "arn:aws:kms:eu-west-1:123456789012:key/1a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"  # T22 D09
MFA_KEK_ARN = "arn:aws:kms:eu-west-1:123456789012:key/2a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"
RECEIPTS_BUCKET = "themistra-rehearsal-receipts-123456789012"
OBSERVATIONS_BUCKET = "themistra-rehearsal-observations-123456789012"
REGISTRY = "123456789012.dkr.ecr.eu-west-1.amazonaws.com"
OIDC_BUCKET = "themistra-rehearsal-oidc-discovery-123456789012"  # T14: the issuer is its regional name
ISSUER = f"https://{OIDC_BUCKET}.s3.eu-west-1.amazonaws.com"


def outputs():
    cluster = {}
    for i in range(3):
        cluster.update({f"Node{i}InstanceId": IDS[i], f"Node{i}AvailabilityZone": ZONES[i],
                        f"Node{i}PrivateIp": ADDRESSES[i]})
    return {"themistra-rehearsal-cluster": {**cluster, "ServiceAccountIssuer": ISSUER},
            "themistra-rehearsal-data": {"SsmTransferBucketName": BUCKET, "EtcdSnapshotsBucketName": ETCD_BUCKET,
                                         "BackupsBucketName": BACKUPS_BUCKET,
                                         "ReceiptsBucketName": RECEIPTS_BUCKET,
                                         "ObservationsBucketName": OBSERVATIONS_BUCKET,
                                         "EcrRegistry": REGISTRY},
            "themistra-rehearsal-network": {},
            "themistra-rehearsal-security": {"PlatformKeyArn": KEY_ARN, "AttestationKeyArn": ATTESTATION_ARN,
                                             "MfaKekArn": MFA_KEK_ARN}}  # T17 D07, T22 D09


class InventoryTest(unittest.TestCase):
    def build(self, out):
        return inventory.build("rehearsal", out, render.load("rehearsal"))

    def test_the_fixture_addresses_are_rehearsal_s(self):
        cfg = render.load("rehearsal")
        self.assertEqual(cfg["network"]["vpc_cidr"], "10.21.0.0/16")  # what ADDRESSES was typed from
        self.assertEqual(cfg["aws"]["availability_zones"], ZONES)

    def test_three_nodes_over_ssm_with_the_transfer_bucket(self):
        self.assertEqual(self.build(outputs()), {"all": {
            "vars": {"ansible_connection": "amazon.aws.aws_ssm", "ansible_aws_ssm_region": "eu-west-1",
                     "ansible_aws_ssm_bucket_name": BUCKET, "ansible_python_interpreter": "/usr/bin/python3",
                     "etcd_snapshot_bucket": ETCD_BUCKET, "kubeadm_service_account_issuer": ISSUER,
                     "oidc_discovery_bucket": OIDC_BUCKET},
            "hosts": {f"node-{i}": {"ansible_aws_ssm_instance_id": IDS[i], "node_availability_zone": ZONES[i],
                                    "node_private_ip": ADDRESSES[i]} for i in range(3)}}})

    def test_each_disagreement_is_refused(self):
        def change(f):
            out = copy.deepcopy(outputs())
            f(out)
            return out
        c = "themistra-rehearsal-cluster"
        cases = {
            "no cluster stack": (change(lambda o: o.pop(c)), "no themistra-rehearsal-cluster stack"),
            "no data stack": (change(lambda o: o.pop("themistra-rehearsal-data")), "no themistra-rehearsal-data"),
            "prod's stacks": ({k.replace("rehearsal", "prod"): v for k, v in outputs().items()}, "no themistra-rehearsal"),
            "a fourth node": (change(lambda o: o[c].update(Node3InstanceId="i-0123456789abcdef3")), "nodes [0, 1, 2, 3]"),
            "a missing node": (change(lambda o: o[c].pop("Node2InstanceId")), "nodes [0, 1]"),
            "not an instance id": (change(lambda o: o[c].update(Node1InstanceId="i-123")), "node 1: 'i-123'"),
            "zones swapped": (change(lambda o: o[c].update(Node0AvailabilityZone=ZONES[1])), "node 0: deployed in"),
            "another address": (change(lambda o: o[c].update(Node2PrivateIp="10.21.32.11")), "node 2: address"),
            "no bucket": (change(lambda o: o["themistra-rehearsal-data"].pop("SsmTransferBucketName")), "None"),
            "prod's bucket": (change(lambda o: o["themistra-rehearsal-data"].update(
                SsmTransferBucketName=BUCKET.replace("rehearsal", "prod"))), "is not this environment's"),
            "a short account id": (change(lambda o: o["themistra-rehearsal-data"].update(  # Kimi T12-T04
                SsmTransferBucketName="themistra-rehearsal-ssm-transfer-123")), "is not this environment's"),
            "another bucket": (change(lambda o: o["themistra-rehearsal-data"].update(
                SsmTransferBucketName=ETCD_BUCKET)), "is not this environment's ssm-transfer bucket"),
            # T15 D03: the snapshot job's bucket, refused the same ways.
            "no etcd bucket": (change(lambda o: o["themistra-rehearsal-data"].pop("EtcdSnapshotsBucketName")),
                               "EtcdSnapshotsBucketName None"),
            "prod's etcd bucket": (change(lambda o: o["themistra-rehearsal-data"].update(
                EtcdSnapshotsBucketName=ETCD_BUCKET.replace("rehearsal", "prod"))),
                "is not this environment's etcd-snapshots bucket"),
            "the transfer bucket as the etcd bucket": (change(lambda o: o["themistra-rehearsal-data"].update(
                EtcdSnapshotsBucketName=BUCKET)), "is not this environment's etcd-snapshots bucket"),
            "a short account id in the etcd bucket": (change(lambda o: o["themistra-rehearsal-data"].update(
                EtcdSnapshotsBucketName="themistra-rehearsal-etcd-snapshots-1234")),
                "is not this environment's etcd-snapshots bucket"),
            # T14: the issuer, refused unless it is this environment's oidc-discovery bucket in its region.
            "no issuer": (change(lambda o: o[c].pop("ServiceAccountIssuer")), "ServiceAccountIssuer None"),
            "prod's issuer": (change(lambda o: o[c].update(ServiceAccountIssuer=ISSUER.replace("rehearsal", "prod"))),
                              "is not this environment's oidc-discovery bucket"),
            "another region": (change(lambda o: o[c].update(ServiceAccountIssuer=ISSUER.replace("eu-west-1", "us-east-1"))),
                               "ServiceAccountIssuer None"),
            "the etcd bucket as issuer": (change(lambda o: o[c].update(
                ServiceAccountIssuer=f"https://{ETCD_BUCKET}.s3.eu-west-1.amazonaws.com")),
                "is not this environment's oidc-discovery bucket"),
        }
        for name, (out, message) in cases.items():
            with self.subTest(name), self.assertRaisesRegex(inventory.InventoryError, re.escape(message)):
                self.build(out)

    def test_the_stack_names_match_the_cdk_app(self):
        with open(os.path.join(render.PLATFORM, "cdk", "stacks", "base.py"), encoding="utf-8") as f:
            self.assertIn('name = f"themistra-{env_name}-{self.NAME}"', f.read())
        self.assertEqual(inventory.STACK, "themistra-{env}-{name}")


class ConfigDisagreementTest(ConfigSandbox):
    def test_a_moved_offset_refuses_the_deployed_addresses(self):
        self.edit("rehearsal", lambda c: c["nodes"].__setitem__("host_offset", 11))
        with self.assertRaisesRegex(inventory.InventoryError, "node 0: address '10.21.0.10', config gives '10.21.0.11'"):
            inventory.build("rehearsal", outputs(), render.load("rehearsal"))


class CliTest(unittest.TestCase):
    def run_cli(self, out):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "outputs.json")
            with open(p, "w") as f:
                json.dump(out, f)
            return subprocess.run([sys.executable, "-I", "-B", os.path.join(TOOLS, "inventory.py"), "rehearsal", p],
                                  capture_output=True, text=True, timeout=60)

    def test_a_refusal_writes_nothing_and_exits_1(self):
        target = os.path.join(render.PLATFORM, "ansible", "generated", "rehearsal", "hosts.yml")
        before = os.path.exists(target)
        r = self.run_cli({})
        self.assertEqual(r.returncode, 1)
        self.assertIn("inventory: the outputs file has no themistra-rehearsal-cluster stack", r.stderr)
        self.assertEqual(os.path.exists(target), before)

    def test_it_writes_into_a_directory_that_does_not_exist_yet(self):
        # Kimi T12-IR01: main() against a platform tree with no ansible/generated/<env>.
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "outputs.json")
            with open(p, "w") as f:
                json.dump(outputs(), f)
            orig = inventory.render.PLATFORM
            inventory.render.PLATFORM = d
            try:
                self.assertEqual(inventory.main(["rehearsal", p]), 0)
            finally:
                inventory.render.PLATFORM = orig
            with open(os.path.join(d, "ansible", "generated", "rehearsal", "hosts.yml")) as f:
                self.assertIn('"node-2"', f.read())

    def test_the_inventory_is_never_committed(self):
        for p in ("ansible/generated/rehearsal/hosts.yml", "ansible/generated/prod/hosts.yml"):
            r = subprocess.run(["git", "check-ignore", "-q", p], cwd=render.PLATFORM, timeout=30)
            self.assertEqual(r.returncode, 0, f"{p} is not git-ignored")
