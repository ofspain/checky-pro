"""T02: the CDK wiring. Assertion tests on the synthesized stub, and proof that cdk-nag can fail."""
import copy
import json
import os
import sys
import unittest

import aws_cdk as cdk
from aws_cdk import aws_s3 as s3
from aws_cdk.assertions import Template
from cdk_nag import AwsSolutionsChecks

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)

import app as platform_app  # noqa: E402


def synth(env="prod"):
    a = platform_app.build(env)
    stack = a.node.find_child(f"themistra-{env}-stub")
    return a.synth(), stack


class StubTest(unittest.TestCase):
    def test_reads_the_rendered_context_for_each_environment(self):
        for env in ("prod", "rehearsal"):
            _, stack = synth(env)
            self.assertEqual(stack.region, "eu-west-1")
            Template.from_stack(stack).has_output("Environment", {"Value": env})

    def test_carries_the_r39_tags(self):
        asm, stack = synth()
        tags = asm.get_stack_artifact(stack.artifact_id).tags
        self.assertEqual(tags, {"project": "themistra", "environment": "prod", "owner-stack": "themistra-prod-stub"})

    def test_creates_no_resources_yet(self):
        _, stack = synth()
        self.assertEqual(Template.from_stack(stack).to_json().get("Resources", {}), {})

    def test_cdk_nag_passes_the_stub(self):
        synth()  # raises ValidationFailed on any finding

    def test_a_context_missing_a_key_is_refused(self):
        with open(os.path.join(HERE, "generated", "context.prod.json"), encoding="utf-8") as f:
            ctx = json.load(f)["platform"]
        platform_app.validate_context(copy.deepcopy(ctx), "prod")
        del ctx["nodes"]["instance_type"]
        with self.assertRaises(SystemExit) as e:
            platform_app.validate_context(ctx, "prod")
        self.assertIn("instance_type", str(e.exception))


class NagCanFailTest(unittest.TestCase):
    """A deliberately bad stack (fixture): cdk-nag must fail synth, or the gate proves nothing."""

    def test_an_unencrypted_bucket_without_ssl_enforcement_fails_synth(self):
        a = cdk.App()
        st = cdk.Stack(a, "nag-fixture")
        s3.CfnBucket(st, "Bad")
        cdk.Validations.of(a).add_plugins(AwsSolutionsChecks(a))
        with self.assertRaises(Exception) as e:
            a.synth()
        self.assertIn("ValidationFailed", str(e.exception))


if __name__ == "__main__":
    unittest.main()
