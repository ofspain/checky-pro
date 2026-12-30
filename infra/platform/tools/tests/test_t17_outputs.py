"""T17 D07: the platform-outputs ConfigMap from deploy outputs."""
from __future__ import annotations

import copy
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import inventory  # noqa: E402
import render  # noqa: E402
from tests.test_t12_inventory import BACKUPS_BUCKET, KEY_ARN, outputs  # noqa: E402


class PlatformOutputsTest(unittest.TestCase):
    def build(self, out):
        return inventory.platform_outputs("rehearsal", out, render.load("rehearsal"))

    def test_the_key_and_the_account(self):
        cm = self.build(outputs())
        self.assertEqual((cm["kind"], cm["metadata"]["name"], cm["metadata"]["namespace"]),
                         ("ConfigMap", "platform-outputs", "flux-system"))
        self.assertEqual(cm["data"], {"platform_key_arn": KEY_ARN, "aws_account_id": "123456789012",
                                      "backups_bucket": BACKUPS_BUCKET})

    def test_the_backups_bucket_must_be_this_environment_s(self):  # T20 D05
        for bad in (None, "themistra-prod-backups-123456789012", "themistra-rehearsal-receipts-123456789012"):
            with self.subTest(bad):
                out = copy.deepcopy(outputs())
                out["themistra-rehearsal-data"]["BackupsBucketName"] = bad
                with self.assertRaisesRegex(inventory.InventoryError, "is not this environment's backups bucket"):
                    self.build(out)

    def test_refused(self):
        for why, arn in {"missing": None, "another region": KEY_ARN.replace("eu-west-1", "us-east-1"),
                         "an alias": "arn:aws:kms:eu-west-1:123456789012:alias/themistra-rehearsal-platform",
                         "a short account": KEY_ARN.replace("123456789012", "12345")}.items():
            with self.subTest(why):
                out = copy.deepcopy(outputs())
                out["themistra-rehearsal-security"]["PlatformKeyArn"] = arn
                with self.assertRaisesRegex(inventory.InventoryError, "is not a KMS key in eu-west-1"):
                    self.build(out)
        out = copy.deepcopy(outputs())
        del out["themistra-rehearsal-security"]
        with self.assertRaisesRegex(inventory.InventoryError, "no themistra-rehearsal-security stack"):
            self.build(out)
