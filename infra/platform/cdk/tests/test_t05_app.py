"""T05: the app's five stacks, its guards (R39, R11/L6, order, template validation, cdk-nag), committed exports,
and every resource type classified for the replacement guard. Each guard is shown to pass a compliant fixture and
to fail a broken one, so no failing case can pass vacuously."""
import json
import os
import sys
import unittest

import aws_cdk as cdk
from aws_cdk import aws_ec2 as ec2
from aws_cdk import aws_kms as kms

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app, synth_fails  # noqa: E402

sys.path.insert(0, os.path.join(os.path.dirname(harness.CDK), "tools"))
import replacement_guard  # noqa: E402

sys.path.insert(0, harness.CDK)
import write_exports  # noqa: E402


def fixture_app(env="prod"):
    """The real app, unsynthesized, to add a fixture resource to before synth."""
    a = platform_app.build(env)
    return a, {c.NAME: c for c in a.node.children if isinstance(c, cdk.Stack)}


def volume(stack, cid="Vol", retain=True):
    v = ec2.CfnVolume(stack, cid, availability_zone=stack.ctx["aws"]["availability_zones"][0], size=1,
                      encrypted=True, volume_type="gp3")
    if retain:
        v.apply_removal_policy(cdk.RemovalPolicy.RETAIN)
    return v


class StacksTest(unittest.TestCase):
    def test_five_stacks_per_environment_named_and_placed_from_the_context(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                st = harness.stacks(env)
                self.assertEqual(list(st), ["network", "security", "data", "cluster", "ops"])
                region = platform_app.platform_context(env)["aws"]["region"]
                for name, s in st.items():
                    self.assertEqual(s.stack_name, f"themistra-{env}-{name}")
                    self.assertEqual(s.region, region)

    def test_each_stack_is_given_exactly_the_stacks_it_may_use(self):
        st = harness.stacks("prod")
        self.assertEqual({n: sorted(s.deps) for n, s in st.items()},
                         {"network": [], "security": [], "data": ["security"],
                          "cluster": ["data", "network", "security"], "ops": ["cluster", "data", "network", "security"]})
        for s in st.values():
            for name, dep in s.deps.items():
                self.assertIs(dep, st[name])

    def test_a_dependency_outside_the_order_fails_synth(self):
        a, st = fixture_app()
        self.assertEqual(platform_app.illegal_dependencies(a), [])
        st["security"].add_dependency(st["data"])
        self.assertIn("themistra-prod-security depends on themistra-prod-data", synth_fails(a))

    def test_only_security_and_data_have_termination_protection(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                self.assertEqual({n for n, s in harness.stacks(env).items() if s.termination_protection},
                                 {"security", "data"})

    def test_the_cli_and_the_tests_see_the_same_feature_flags(self):
        a, _ = harness.built("prod")
        with open(os.path.join(harness.CDK, "cdk.json"), encoding="utf-8") as f:
            flags = json.load(f)["context"]
        self.assertIs(flags["@aws-cdk/core:validateAgainstDefaultRules"], True)
        for key, value in flags.items():
            self.assertEqual(a.node.try_get_context(key), value, key)


class ShellTest(unittest.TestCase):
    def test_an_empty_stack_is_acknowledged_and_one_with_a_resource_is_not(self):
        a, st = fixture_app()
        self.assertTrue(platform_app.acknowledge_if_empty(st["ops"]))
        volume(st["data"])
        self.assertFalse(platform_app.acknowledge_if_empty(st["data"]))

    def test_without_the_acknowledgement_an_empty_stack_fails_synth(self):
        a = cdk.App(context=platform_app.cdk_json_context())
        platform_app.NetworkStack(a, "prod", ctx=platform_app.platform_context("prod"), deps={})
        self.assertIn("ValidationFailed", synth_fails(a))


class TagsTest(unittest.TestCase):
    def test_every_stack_carries_the_r39_tags(self):
        for env in harness.ENVS:
            _, asm = harness.built(env)
            for name, s in harness.stacks(env).items():
                with self.subTest(env=env, stack=name):
                    self.assertEqual(asm.get_stack_artifact(s.artifact_id).tags,
                                     {"project": "themistra", "environment": env, "owner-stack": s.stack_name})

    def test_a_taggable_resource_passes_with_its_tags(self):
        a, st = fixture_app()
        kms.Key(st["security"], "K", enable_key_rotation=True, removal_policy=cdk.RemovalPolicy.RETAIN)
        platform_app.synth_checked(a)
        res = cdk.assertions.Template.from_stack(st["security"]).find_resources("AWS::KMS::Key")
        tags = {t["Key"]: t["Value"] for t in next(iter(res.values()))["Properties"]["Tags"]}
        self.assertEqual(tags, {"project": "themistra", "environment": "prod", "owner-stack": "themistra-prod-security"})

    def test_a_missing_tag_fails_synth(self):
        a, st = fixture_app()
        v = volume(st["data"])
        cdk.Tags.of(v).remove("owner-stack")
        self.assertIn("R39: tag owner-stack is None, must be 'themistra-prod-data'", synth_fails(a))

    def test_a_wrong_tag_value_fails_synth(self):
        a, st = fixture_app()
        v = volume(st["data"])
        cdk.Tags.of(v).add("environment", "rehearsal", priority=500)
        self.assertIn("R39: tag environment is 'rehearsal', must be 'prod'", synth_fails(a))


class StatefulTest(unittest.TestCase):
    def test_a_retained_volume_in_the_data_stack_passes(self):
        a, st = fixture_app()
        volume(st["data"])
        platform_app.synth_checked(a)

    def test_a_stateful_resource_without_retain_fails_synth(self):
        a, st = fixture_app()
        volume(st["data"], retain=False)
        text = synth_fails(a)
        self.assertIn("R11: AWS::EC2::Volume needs DeletionPolicy Retain", text)
        self.assertIn("R11: AWS::EC2::Volume needs UpdateReplacePolicy Retain", text)

    def test_retain_on_delete_only_is_not_enough(self):
        a, st = fixture_app()
        v = volume(st["data"], retain=False)
        v.cfn_options.deletion_policy = cdk.CfnDeletionPolicy.RETAIN
        text = synth_fails(a)
        self.assertNotIn("needs DeletionPolicy", text)
        self.assertIn("needs UpdateReplacePolicy Retain", text)

    def test_a_stateful_resource_outside_security_or_data_fails_synth(self):
        for name in ("network", "cluster", "ops"):
            with self.subTest(stack=name):
                a, st = fixture_app()
                volume(st[name])
                self.assertIn(f"L6: AWS::EC2::Volume must live in the security or data stack, not {name}",
                              synth_fails(a))

    def test_the_stateful_types_are_the_four_r11_names(self):
        from stacks import guards
        self.assertEqual(guards.STATEFUL, {"AWS::S3::Bucket", "AWS::KMS::Key", "AWS::ECR::Repository",
                                           "AWS::EC2::Volume"})
        self.assertLessEqual(guards.STATEFUL, replacement_guard.GUARDED)


class ExportsTest(unittest.TestCase):
    def test_the_committed_exports_equal_the_synth(self):
        for env in harness.ENVS:
            with self.subTest(env=env), open(write_exports.path(env), encoding="utf-8") as f:
                self.assertEqual(f.read(), write_exports.render(env),
                                 "exports changed: run `python3 write_exports.py` and review what a deployed stack imports")


class ClassifiedTest(unittest.TestCase):
    @staticmethod
    def unclassified(types):
        return sorted(t for t in types if t not in replacement_guard.GUARDED and t not in replacement_guard.UNGUARDED)

    def test_every_synthesized_type_is_guarded_or_has_a_reason(self):
        types = {r["Type"] for env in harness.ENVS for r in harness.resources(env).values()}
        self.assertEqual(self.unclassified(types), [])
        self.assertEqual(self.unclassified({"AWS::Sentinel::Type"}), ["AWS::Sentinel::Type"])
        for t, why in replacement_guard.UNGUARDED.items():
            self.assertTrue(why.strip(), t)
            self.assertNotIn(t, replacement_guard.GUARDED)


class SynthCheckedTest(unittest.TestCase):
    def test_an_error_annotation_fails_synth_checked(self):
        a, st = fixture_app()
        cdk.Annotations.of(st["ops"]).add_error("probe")
        self.assertIn("probe", synth_fails(a))


if __name__ == "__main__":
    unittest.main()
