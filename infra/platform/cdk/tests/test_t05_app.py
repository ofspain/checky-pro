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
from aws_cdk import aws_ssm as ssm
import shutil
import subprocess
import tarfile
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from stacks.base import PlatformStack  # noqa: E402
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

    def test_an_implicit_reference_outside_the_order_fails_synth(self):
        # Kimi T5-IR02: a cross-stack reference becomes a dependency only during synthesis.
        a, st = fixture_app()
        p = ssm.StringParameter(st["ops"], "P", string_value="x")
        cdk.CfnOutput(st["network"], "UsesOps", value=p.parameter_name)
        self.assertEqual(platform_app.illegal_dependencies(a), [])
        # Since T10 the ops stack really uses network (through cluster), so CDK reports the back-reference as a cycle
        # before the order check sees it; either way synth fails on network -> ops.
        fails = synth_fails(a)
        self.assertTrue("themistra-prod-network depends on themistra-prod-ops" in fails
                        or ("DependencyCycle" in fails and "themistra-prod-network -> themistra-prod-ops" in fails),
                        fails)

    def test_an_allowed_reference_passes(self):
        a, st = fixture_app()
        p = ssm.StringParameter(st["network"], "P", string_value="x")
        cdk.CfnOutput(st["ops"], "UsesNetwork", value=p.parameter_name)
        platform_app.synth_checked(a)
        self.assertIn("network", [d.NAME for d in st["ops"].dependencies])

    def test_only_security_and_data_have_termination_protection(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                self.assertEqual({n for n, s in harness.stacks(env).items() if s.termination_protection},
                                 {"security", "data"})

    def test_the_flags_the_guards_rely_on_are_set(self):
        with open(os.path.join(harness.CDK, "cdk.json"), encoding="utf-8") as f:
            flags = json.load(f)["context"]
        self.assertIs(flags["@aws-cdk/core:explicitStackTags"], True)
        # These two make an error annotation fail app.synth() itself (measured).
        self.assertIs(flags["@aws-cdk/core:annotationsInValidationReport"], True)
        self.assertIs(flags["@aws-cdk/core:validateAgainstDefaultRules"], True)

    def test_the_cli_and_the_tests_see_the_same_feature_flags(self):
        a, _ = harness.built("prod")
        with open(os.path.join(harness.CDK, "cdk.json"), encoding="utf-8") as f:
            flags = json.load(f)["context"]
        self.assertIs(flags["@aws-cdk/core:validateAgainstDefaultRules"], True)
        for key, value in flags.items():
            self.assertEqual(a.node.try_get_context(key), value, key)


@unittest.skipUnless(shutil.which("node"), "reading the library's flag tables needs node")
class FlagsTest(unittest.TestCase):
    """cdk.json against the pinned aws-cdk-lib's own tables (cx-api/lib/features.js, evaluated by node): no
    unknown or misspelled flag, every recommended one at its recommended value, and the exceptions named in
    flags.py (Kimi T5-T01/T03/T11). Adopted at T5, before any deploy: setting a flag later can change a deployed
    template."""

    @classmethod
    def setUpClass(cls):
        import flags as decisions
        cls.decisions = decisions
        tgz = os.path.join(os.path.dirname(cdk.__file__), "_jsii", f"aws-cdk-lib@{_lib_version()}.jsii.tgz")
        cls.tmp = tempfile.mkdtemp()
        with tarfile.open(tgz) as t:
            t.extractall(cls.tmp, members=[m for m in t.getmembers() if m.name.startswith("package/cx-api/")],
                         filter="data")
        js = ('const f=require(process.argv[1]);console.log(JSON.stringify({all:Object.keys(f.FLAGS),'
              'expired:f.CURRENT_VERSION_EXPIRED_FLAGS,recommended:Object.fromEntries(Object.entries('
              'f.CURRENTLY_RECOMMENDED_FLAGS))}))')
        out = subprocess.run(["node", "-e", js, os.path.join(cls.tmp, "package", "cx-api", "lib", "features.js")],
                             capture_output=True, text=True, check=True).stdout
        cls.lib = json.loads(out)
        with open(os.path.join(harness.CDK, "cdk.json"), encoding="utf-8") as f:
            cls.flags = json.load(f)["context"]

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def test_every_flag_in_cdk_json_is_one_the_library_knows(self):
        self.assertEqual(sorted(set(self.flags) - set(self.lib["all"])), [])
        # CDK's own flag name carries the typo; the "corrected" spelling is not a flag at all.
        self.assertIn("@aws-cdk/aws-route53-patters:useCertificate", self.lib["all"])
        self.assertNotIn("@aws-cdk/aws-route53-patterns:useCertificate", self.lib["all"])

    def test_every_live_flag_is_set_except_the_named_ones(self):
        live = set(self.lib["all"]) - set(self.lib["expired"])
        self.assertEqual(sorted(live - set(self.flags)), sorted(self.decisions.UNSET))

    def test_every_recommended_value_is_used_except_the_overrides(self):
        for name, value in self.lib["recommended"].items():
            if name in self.decisions.UNSET:
                self.assertNotIn(name, self.flags)
                continue
            with self.subTest(flag=name):
                want = self.decisions.OVERRIDES[name][0] if name in self.decisions.OVERRIDES else value
                self.assertEqual(self.flags.get(name), want)
        self.assertIs(self.flags["@aws-cdk/core:enableAdditionalMetadataCollection"], False)
        for name, (_, why) in self.decisions.OVERRIDES.items():
            self.assertTrue(why.strip(), name)


def _lib_version():
    import importlib.metadata
    return importlib.metadata.version("aws-cdk-lib")


class ShellTest(unittest.TestCase):
    # Since T10 no platform stack is a shell, so a bare PlatformStack stands in for one.
    def shell(self, a):
        class Shell(PlatformStack):
            NAME = "ops"
        return Shell(a, "prod", ctx=platform_app.platform_context("prod"), deps={})

    def test_an_empty_stack_is_acknowledged_and_one_with_a_resource_is_not(self):
        a = cdk.App(context=platform_app.cdk_json_context())
        self.assertTrue(platform_app.acknowledge_if_empty(self.shell(a)))
        a, st = fixture_app()
        self.assertFalse(platform_app.acknowledge_if_empty(st["ops"]))

    def test_without_the_acknowledgement_an_empty_stack_fails_synth(self):
        a = cdk.App(context=platform_app.cdk_json_context())
        self.shell(a)
        self.assertIn("ValidationFailed", synth_fails(a))

    def test_no_platform_stack_is_a_shell_any_more(self):
        for env in harness.ENVS:
            for name, st in harness.stacks(env).items():
                self.assertTrue(cdk.assertions.Template.from_stack(st).to_json().get("Resources"), name)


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


class EntryPointTest(unittest.TestCase):
    """app.py as the CDK CLI runs it (Kimi T5-IR09)."""

    def run_app(self, env):
        with tempfile.TemporaryDirectory() as out:
            return subprocess.run([sys.executable, "-B", os.path.join(harness.CDK, "app.py")], cwd=harness.CDK,
                                  capture_output=True, text=True,
                                  env={**os.environ, "CDK_OUTDIR": out, "CDK_CONTEXT_JSON": json.dumps({"env": env})})

    def test_synthesizes_each_environment(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                r = self.run_app(env)
                self.assertEqual(r.returncode, 0, r.stderr)

    def main_with(self, breakage):
        real = platform_app.build

        def broken(env):
            a = real(env)
            breakage({c.NAME: c for c in a.node.children if isinstance(c, cdk.Stack)})
            return a
        with tempfile.TemporaryDirectory() as out:
            old = os.environ.get("CDK_OUTDIR")
            os.environ["CDK_OUTDIR"] = out
            platform_app.build = broken
            try:
                return platform_app.main()
            finally:
                platform_app.build = real
                if old is None:
                    os.environ.pop("CDK_OUTDIR")
                else:
                    os.environ["CDK_OUTDIR"] = old

    def test_a_failed_guard_makes_main_return_1(self):
        # SynthFailed: a dependency outside ORDER.
        self.assertEqual(self.main_with(lambda st: st["security"].add_dependency(st["data"])), 1)

    def test_a_cdk_nag_finding_makes_main_return_1(self):
        # ValidationFailed (jsii RuntimeError): an unencrypted bucket, retained, in the data stack.
        from aws_cdk import aws_s3 as s3
        self.assertEqual(self.main_with(
            lambda st: s3.CfnBucket(st["data"], "Bad").apply_removal_policy(cdk.RemovalPolicy.RETAIN)), 1)

    @unittest.skipUnless(shutil.which("npx"), "the CDK CLI needs npx")
    def test_the_pinned_cli_synthesizes_the_five_stacks(self):
        # Kimi T5-T02: through the real CLI, as CI runs it.
        with open(os.path.join(os.path.dirname(harness.CDK), "tools", "ci-versions.env"), encoding="utf-8") as f:
            version = next(l.split("=", 1)[1].strip() for l in f if l.startswith("CDK_CLI_VERSION="))
        with tempfile.TemporaryDirectory() as out:
            r = subprocess.run(["npx", "-y", f"aws-cdk@{version}", "synth", "-q", "-c", "env=prod", "-o", out],
                               cwd=harness.CDK, capture_output=True, text=True,
                               env={**os.environ, "PATH": os.path.dirname(sys.executable) + os.pathsep + os.environ["PATH"]})
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual(sorted(f for f in os.listdir(out) if f.endswith(".template.json")),
                             [f"themistra-prod-{n}.template.json" for n in sorted(harness.NAMES)])

    def test_an_unknown_environment_fails(self):
        r = self.run_app("nowhere")
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("context.nowhere.json", r.stderr)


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

    def test_on_real_resources_a_guarded_type_passes_and_an_unclassified_one_is_named(self):
        # Kimi T5-IR10: the shells are empty, so classify types a fixture really synthesizes.
        a, st = fixture_app()
        volume(st["data"])
        ssm.StringParameter(st["ops"], "P", string_value="x")
        platform_app.synth_checked(a)
        real = {r["Type"] for s in ("data", "ops")  # built since T8 and T10
                for r in harness.template("prod", s)["Resources"].values()}
        types = {r["Type"] for s in (st["data"], st["ops"])
                 for r in cdk.assertions.Template.from_stack(s).to_json().get("Resources", {}).values()} - real
        self.assertEqual(types, {"AWS::EC2::Volume", "AWS::SSM::Parameter"})
        self.assertEqual(self.unclassified(types), ["AWS::SSM::Parameter"])
        for t, why in replacement_guard.UNGUARDED.items():
            self.assertTrue(why.strip(), t)
            self.assertNotIn(t, replacement_guard.GUARDED)


class SynthCheckedTest(unittest.TestCase):
    def test_a_cdk_nag_finding_fails_synth_checked(self):
        # Kimi T5-T10: ValidationFailed raised inside app.synth() passes through synth_checked.
        from aws_cdk import aws_s3 as s3
        a, st = fixture_app()
        s3.CfnBucket(st["data"], "Bad").apply_removal_policy(cdk.RemovalPolicy.RETAIN)
        text = synth_fails(a)
        self.assertIn("ValidationFailed", text)
        self.assertIn("AwsSolutions-S", text)

    def test_an_error_annotation_fails_synth_checked(self):
        a, st = fixture_app()
        cdk.Annotations.of(st["ops"]).add_error("probe")
        self.assertIn("probe", synth_fails(a))

    def test_without_the_flags_the_scan_still_fails_an_error_annotation(self):
        a = cdk.App()
        s = cdk.Stack(a, "flagless")
        cdk.CfnOutput(s, "O", value="x")
        cdk.Annotations.of(s).add_error("probe")
        with self.assertRaises(platform_app.SynthFailed) as e:
            platform_app.synth_checked(a)
        self.assertIn("probe", str(e.exception))


if __name__ == "__main__":
    unittest.main()
