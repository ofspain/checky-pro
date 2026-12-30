"""T20 D04, T21 D06: tools/platform-passwords.py writes each Postgres role's and Kafka user's SecureString once,
under the platform key."""
from __future__ import annotations

import importlib.util
import os
import sys
import unittest

import boto3
from botocore.stub import ANY, Stubber

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("platform_passwords", os.path.join(HERE, "platform-passwords.py"))
pw = importlib.util.module_from_spec(spec)
sys.path.insert(0, HERE)
spec.loader.exec_module(pw)

SERVICES = ("auth", "crypto", "payment", "notification")  # typed here, not read from the manifests under test
ROLES = [f"{s}_{k}" for s in SERVICES for k in ("owner", "app")]


class PasswordsTest(unittest.TestCase):
    def test_the_names_key_and_region(self):
        region, key, names = pw.parameters("prod")
        self.assertEqual((region, key), ("eu-west-1", "alias/themistra-prod-platform"))
        self.assertEqual(names, [f"/themistra/prod/postgres/{r}" for r in ROLES]
                         + [f"/themistra/prod/kafka/{s}" for s in SERVICES]
                         + [f"/themistra/prod/auth/{n}" for n in ("jwt-kid", "jwt-private-key", "client/crypto",
                                                                  "client/payment", "client/notification")]
                         + ["/themistra/prod/grafana/admin"])

    def test_the_jwt_key_is_what_auth_reads(self):  # T22 D08: SigningKeyMaterial wants an RSA PKCS#8 PEM with CRT
        from cryptography.hazmat.primitives import serialization
        pem = pw.value("/themistra/prod/auth/jwt-private-key")
        self.assertTrue(pem.startswith("-----BEGIN PRIVATE KEY-----\n"))
        key = serialization.load_pem_private_key(pem.encode(), password=None)
        self.assertEqual((type(key).__name__, key.key_size), ("RSAPrivateKey", 2048))
        self.assertRegex(pw.value("/themistra/prod/auth/jwt-kid"), r"^k-[0-9a-f]{16}$")

    def test_creates_absent_ones_keeps_existing_ones_and_never_overwrites(self):
        ssm = boto3.client("ssm", region_name="eu-west-1", aws_access_key_id="x", aws_secret_access_key="x")
        stub = Stubber(ssm)
        names = ["/themistra/prod/postgres/auth_owner", "/themistra/prod/postgres/auth_app"]
        want = {"Name": names[0], "Type": "SecureString", "KeyId": "alias/k", "Value": ANY, "Overwrite": False,
                "Tier": "Standard"}
        stub.add_response("put_parameter", {"Version": 1}, want)
        stub.add_client_error("put_parameter", "ParameterAlreadyExists", expected_params={**want, "Name": names[1]})
        with stub:
            self.assertEqual(pw.write(ssm, "alias/k", names), ([names[0]], [names[1]]))
        stub.assert_no_pending_responses()

    def test_each_password_is_new_and_long(self):
        seen = []

        class Fake:
            class exceptions:
                ParameterAlreadyExists = KeyError

            def put_parameter(self, **kw):
                seen.append(kw["Value"])

        pw.write(Fake(), "k", ["a", "b", "c"])
        self.assertEqual(len(set(seen)), 3)
        self.assertTrue(all(len(v) >= 40 for v in seen))  # 32 random bytes, URL-safe
