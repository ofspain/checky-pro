"""T15: the etcd-snapshots bucket keeps each snapshot 7 days (R10, D05) and names itself to the inventory (D03)."""
import copy
import os
import sys
import unittest

import aws_cdk as cdk

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import data as data_stack  # noqa: E402
from test_t08_data import buckets, ctx, rendered  # noqa: E402


class RetentionTest(unittest.TestCase):
    def test_snapshots_expire_after_seven_days_and_interrupted_uploads_after_one(self):
        for env in ("prod", "rehearsal"):
            with self.subTest(env):
                self.assertEqual(ctx(env)["data"]["etcd_snapshots"]["retention_days"], 7)  # R10, typed
                _, b, _ = buckets(harness.template(env, "data"))["etcd-snapshots"]
                self.assertEqual(b["Properties"]["LifecycleConfiguration"], {"Rules": [{
                    "Id": "expire", "Status": "Enabled", "ExpirationInDays": 7,
                    "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": 1}}]})
                # Expiry deletes only because nothing keeps old versions.
                self.assertNotIn("VersioningConfiguration", b["Properties"])
                self.assertNotIn("ObjectLockEnabled", b["Properties"])

    def test_the_expiry_follows_the_config(self):
        c = copy.deepcopy(ctx("prod"))
        c["data"]["etcd_snapshots"]["retention_days"] = 9
        app = cdk.App(context=platform_app.cdk_json_context())
        sec = platform_app.SecurityStack(app, "prod", ctx=c, deps={})
        st = data_stack.DataStack(app, "prod", ctx=c, deps={"security": sec})
        _, b, _ = buckets(cdk.assertions.Template.from_stack(st).to_json())["etcd-snapshots"]
        self.assertEqual(b["Properties"]["LifecycleConfiguration"]["Rules"][0]["ExpirationInDays"], 9)


class OutputTest(unittest.TestCase):
    def test_the_bucket_name_is_a_plain_output(self):
        t = harness.template("prod", "data")
        lid, _, _ = buckets(t)["etcd-snapshots"]
        out = t["Outputs"]["EtcdSnapshotsBucketName"]
        self.assertEqual(rendered(out["Value"]), f"<{lid}>")
        self.assertNotIn("Export", out)


if __name__ == "__main__":
    unittest.main()
