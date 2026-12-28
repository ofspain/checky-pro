"""T09: the config the cluster stack reads (D01, D02, D05, D07, D10)."""
import ipaddress
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_t02_tools import ConfigSandbox, render  # noqa: E402


class NodeAddressTest(ConfigSandbox):
    def addresses(self, env):
        return json.loads(render.render(env)[f"cdk/generated/context.{env}.json"])["platform"]["nodes"][
            "private_addresses"]

    def test_each_address_is_its_subnet_network_plus_the_offset_in_zone_order(self):
        for env in render.envs():
            cfg = render.load(env)
            vpc = ipaddress.ip_network(cfg["network"]["vpc_cidr"])
            blocks = list(vpc.subnets(new_prefix=cfg["network"]["subnet_prefix"]))
            got = self.addresses(env)
            self.assertEqual(len(got), len(cfg["aws"]["availability_zones"]))
            for block, address in zip(blocks, got):
                self.assertEqual(ipaddress.ip_address(address), block.network_address + cfg["nodes"]["host_offset"])

    def test_the_offset_follows_the_config(self):
        self.edit("prod", lambda c: c["nodes"].__setitem__("host_offset", 77))
        self.assertTrue(all(a.endswith(".77") for a in self.addresses("prod")))

    def test_an_address_aws_reserves_is_refused(self):
        self.edit("prod", lambda c: c["nodes"].__setitem__("host_offset", 3))
        self.refused("prod", "host_offset: 3 is less than the minimum of 4")

    def test_an_offset_past_the_last_usable_address_is_refused(self):
        # a /20 has 4096 addresses; AWS reserves the last one
        self.edit("prod", lambda c: c["nodes"].__setitem__("host_offset", 4095))
        self.refused("prod", "nodes.host_offset 4095 is not a usable address")

    def test_the_last_usable_address_is_allowed(self):
        self.edit("prod", lambda c: c["nodes"].__setitem__("host_offset", 4094))
        self.assertTrue(all(a.endswith(".254") for a in self.addresses("prod")))


class ImageTest(ConfigSandbox):
    def test_the_image_is_a_pinned_ami_id(self):
        self.edit("prod", lambda c: c["nodes"].__setitem__("ami_id", "/aws/service/canonical/ubuntu"))
        self.refused("prod", "does not match '^ami-[0-9a-f]{17}$'")


class IdentitiesTest(ConfigSandbox):
    def test_a_key_user_must_be_an_identity(self):
        self.edit("prod", lambda c: c["identities"].pop("crypto"))
        self.refused("prod", "security.key_users.attestation names 'crypto', which is not in identities")

    def test_a_bucket_writer_must_be_an_identity(self):
        self.edit("prod", lambda c: c["identities"].pop("payment"))
        self.refused("prod", "data.bucket_writers.receipts names 'payment', which is not in identities")

    def test_a_role_a_stack_creates_cannot_be_an_identity(self):
        for reserved in ("node", "image-push"):
            with self.subTest(name=reserved):
                self.edit("prod", lambda c: c["identities"].__setitem__(reserved, {"namespace": "x",
                                                                                   "service_account": "x"}))
                self.refused("prod", f"identities.{reserved} is a role a stack already creates")
                self.edit("prod", lambda c: c["identities"].pop(reserved))

    def role_of_length(self, n):
        # <project>-prod-<identity>, with the schema's longest identity (31) and the project padding the rest
        identity = "a" * 31
        project = "p" * (n - len("-prod-") - len(identity))
        self.edit("prod", lambda c: c["tags"].__setitem__("project", project))
        self.edit("prod", lambda c: c["identities"].__setitem__(identity, {"namespace": "x", "service_account": "x"}))

    def test_a_role_name_one_past_iam_s_64_characters_is_refused(self):
        self.role_of_length(65)
        self.refused("prod", "is longer than IAM's 64 characters")

    def test_a_role_name_of_exactly_64_characters_is_allowed(self):
        self.role_of_length(64)
        render.render("prod")

    def test_a_service_account_must_be_a_kubernetes_name(self):
        self.edit("prod", lambda c: c["identities"]["auth"].__setitem__("service_account", "Auth_SA"))
        self.refused("prod", "does not match")


class SpotTest(ConfigSandbox):
    def test_neither_environment_runs_on_spot(self):
        for env in render.envs():
            self.assertIs(render.load(env)["nodes"]["spot_allowed"], False)


if __name__ == "__main__":
    unittest.main()
