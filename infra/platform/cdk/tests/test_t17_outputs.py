"""T17 D07: the platform key's ARN is an output, and render's role names are the stacks' own."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "..", "tools"))
import harness  # noqa: E402
import render  # noqa: E402
from stacks import naming  # noqa: E402
from test_t08_data import ctx  # noqa: E402


class PlatformKeyOutputTest(unittest.TestCase):
    def test_the_platform_key_arn_is_an_output(self):
        t = harness.template("rehearsal", "security")
        keys = {k: r for k, r in t["Resources"].items() if r["Type"] == "AWS::KMS::Key"}
        platform = [k for k, r in keys.items() if r["Properties"]["Description"].endswith(" platform (design §4c)")]
        self.assertEqual(len(platform), 1)
        self.assertEqual(t["Outputs"]["PlatformKeyArn"]["Value"], {"Fn::GetAtt": [platform[0], "Arn"]})


class RoleNamesTest(unittest.TestCase):
    def test_render_names_each_role_as_the_stacks_do(self):
        for env in ("prod", "rehearsal"):
            c = ctx(env)
            with self.subTest(env):
                self.assertEqual(render.role_names(render.load(env)),
                                 {w.replace("-", "_"): naming.role_name(c, w) for w in c["identities"]})


class BackupsBucketOutputTest(unittest.TestCase):  # T20 D05
    def test_the_backups_bucket_name_is_an_output(self):
        t = harness.template("rehearsal", "data")
        self.assertEqual(t["Outputs"]["BackupsBucketName"]["Value"]["Ref"][:len("Backups")], "Backups")
        self.assertNotIn("Export", t["Outputs"]["BackupsBucketName"])

    def test_render_s_ssm_path_is_the_stacks_own(self):  # T20 D04
        for env in ("prod", "rehearsal"):
            with self.subTest(env):
                v = render.render(env)[f"gitops/clusters/{env}/generated/platform-values.yaml"]
                self.assertIn(f"ssm_parameter_path: {naming.parameter_path(ctx(env))}\n", v)
