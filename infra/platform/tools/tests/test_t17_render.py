"""T17 D04, D07: the base layer's values in platform-values."""
from __future__ import annotations

import os
import sys
import unittest

import yaml

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import render  # noqa: E402


def values(env):
    return yaml.safe_load(render.render(env)[f"gitops/clusters/{env}/generated/platform-values.yaml"])["data"]


class BaseLayerValuesTest(unittest.TestCase):
    def test_role_names(self):
        self.assertEqual({k: v for k, v in values("prod").items() if k.startswith("roles_")}, {
            "roles_auth": "themistra-prod-auth", "roles_crypto": "themistra-prod-crypto",
            "roles_payment": "themistra-prod-payment", "roles_notification": "themistra-prod-notification",
            "roles_external_secrets": "themistra-prod-external-secrets",
            "roles_postgres_backup": "themistra-prod-postgres-backup"})

    def test_region_and_an_image(self):
        v = values("rehearsal")
        self.assertEqual(v["aws_region"], "eu-west-1")
        self.assertEqual(v["versions_base_images_pod_identity_webhook_repository"],
                         "public.ecr.aws/eks/amazon-eks-pod-identity-webhook")
        self.assertRegex(v["versions_base_images_pod_identity_webhook_digest"], r"^sha256:[0-9a-f]{64}$")
