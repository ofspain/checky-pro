"""T02: config schema, renderer, duplicate-literal check, workflow pin check, replacement guard."""
import copy
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
PLATFORM = os.path.dirname(TOOLS)
REPO = os.path.dirname(os.path.dirname(PLATFORM))
FIX = os.path.join(HERE, "fixtures")
sys.path.insert(0, TOOLS)

import check_literals  # noqa: E402
import check_workflow_pins  # noqa: E402
import render  # noqa: E402
import replacement_guard  # noqa: E402


def quiet(fn, *a, **kw):
    with redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()) as err:
        return fn(*a, **kw), err.getvalue()


class ConfigSandbox(unittest.TestCase):
    """Each test edits a copy of config/ and points the renderer at it."""

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        shutil.copytree(render.CONFIG, os.path.join(self.tmp, "config"))
        self.orig = render.CONFIG
        render.CONFIG = os.path.join(self.tmp, "config")

    def tearDown(self):
        render.CONFIG = self.orig
        shutil.rmtree(self.tmp)

    def edit(self, env, fn):
        path = os.path.join(render.CONFIG, f"{env}.yaml")
        with open(path, encoding="utf-8") as f:
            cfg = yaml.safe_load(f)
        fn(cfg)
        with open(path, "w", encoding="utf-8") as f:
            yaml.safe_dump(cfg, f)

    def refused(self, env, contains):
        with self.assertRaises(render.RenderError) as e:
            render.render(env)
        self.assertIn(contains, str(e.exception))


class SchemaTest(ConfigSandbox):
    def test_both_committed_files_validate(self):
        for env in ("prod", "rehearsal"):
            render.load(env)

    def test_a_missing_key_fails(self):
        self.edit("prod", lambda c: c["nodes"].pop("instance_type"))
        self.refused("prod", "'instance_type' is a required property")

    def test_an_extra_key_fails_at_any_level(self):
        self.edit("prod", lambda c: c["data"]["postgres"].__setitem__("instanse", 3))
        self.refused("prod", "Additional properties are not allowed ('instanse'")

    def test_a_wrong_type_fails(self):
        self.edit("prod", lambda c: c["data"]["kafka"].__setitem__("nodes", "three"))
        self.refused("prod", "data.kafka.nodes: 'three' is not of type 'integer'")

    def test_production_may_not_use_spot(self):
        self.edit("prod", lambda c: c["nodes"].__setitem__("spot_allowed", True))
        self.refused("prod", "nodes.spot_allowed: False was expected")

    def test_rehearsal_may_not_use_spot_either(self):
        # L18 amended 2026-12-28 (T9): AWS refuses stop and termination protection (L2) on Spot Instances.
        self.edit("rehearsal", lambda c: c["nodes"].__setitem__("spot_allowed", True))
        self.refused("rehearsal", "nodes.spot_allowed: False was expected")

    def test_spec_floors_are_enforced(self):
        self.edit("prod", lambda c: c["data"]["postgres"].__setitem__("base_backup_retention_days", 7))
        self.refused("prod", "base_backup_retention_days: 7 is less than the minimum of 30")

    def test_a_webhook_url_cannot_be_put_where_its_parameter_name_goes(self):
        self.edit("prod", lambda c: c["owner"].__setitem__("alert_webhook_ssm_parameter", "https://hooks.example/x"))
        self.refused("prod", "does not match '^/[a-z0-9/_-]+$'")

    def test_a_file_must_name_its_own_environment(self):
        self.edit("rehearsal", lambda c: (c["environment"].__setitem__("name", "prod"),
                                          c["tags"].__setitem__("environment", "prod"),
                                          c["nodes"].__setitem__("spot_allowed", False),
                                          c["data"].__setitem__("object_lock", {"mode": "COMPLIANCE", "years": 7})))
        self.refused("rehearsal", "says environment.name 'prod'")

    def test_object_lock_mode_follows_the_environment(self):
        # T8 D10, Q5: compliance in production, governance in rehearsal.
        for env, wrong, says in (("prod", {"mode": "GOVERNANCE", "years": 7}, "'COMPLIANCE' was expected"),
                                 ("rehearsal", {"mode": "COMPLIANCE", "days": 1}, "'GOVERNANCE' was expected")):
            with self.subTest(env=env):
                self.edit(env, lambda c: c["data"].__setitem__("object_lock", wrong))
                self.refused(env, f"data.object_lock.mode: {says}")

    def test_object_lock_takes_days_or_years_not_both(self):
        self.edit("rehearsal", lambda c: c["data"].__setitem__("object_lock", {"mode": "GOVERNANCE", "days": 1, "years": 1}))
        self.refused("rehearsal", "data.object_lock")

    def test_kind_must_run_the_production_minor(self):
        self.edit("prod", lambda c: c["versions"]["kind_node"].__setitem__("image", "kindest/node:v1.36.4"))
        self.refused("prod", "kind node 1.36 is not the production minor 1.37")

    def test_availability_zones_must_be_in_the_region(self):
        self.edit("prod", lambda c: c["aws"].__setitem__("availability_zones", ["eu-west-1a", "eu-west-1b", "us-east-1c"]))
        self.refused("prod", "us-east-1c is not in eu-west-1")

    def test_an_alert_email_must_be_an_email(self):
        self.edit("prod", lambda c: c["owner"].__setitem__("alert_email", "not-an-email"))
        self.refused("prod", "'not-an-email' is not a 'email'")

    def test_an_empty_owner_string_is_not_a_value(self):
        self.edit("prod", lambda c: c["owner"].__setitem__("email_domain", ""))
        self.refused("prod", "owner.email_domain: '' should be non-empty")

    def test_a_vpc_cidr_that_is_not_a_network_is_refused(self):
        # Kimi T6-IR07: 10.999.0.0/16 matched the first pattern and reached ipaddress as a traceback.
        self.edit("prod", lambda c: c["network"].__setitem__("vpc_cidr", "10.999.0.0/16"))
        self.refused("prod", "network.vpc_cidr: '10.999.0.0/16' does not match")

    def test_an_aws_bucket_must_be_a_regional_name(self):
        # Kimi T6-T06: R48 allows no wildcard region and no other bucket.
        for bad in ("*", "amazon-ssm-eu-*", "some-bucket"):
            with self.subTest(bad=bad):
                self.edit("prod", lambda c: c["network"].__setitem__("s3_endpoint_aws_buckets", [bad]))
                self.refused("prod", f"'{bad}' does not match")

    def test_key_settings_stay_inside_what_kms_allows(self):
        # T7: RotationPeriodInDays 90-2560, PendingWindowInDays 7-30 (AWS::KMS::Key).
        for key, bad, says in (("key_rotation_days", 89, "89 is less than the minimum of 90"),
                               ("key_rotation_days", 2561, "2561 is greater than the maximum of 2560"),
                               ("key_pending_window_days", 6, "6 is less than the minimum of 7"),
                               ("key_pending_window_days", 31, "31 is greater than the maximum of 30")):
            with self.subTest(key=key, bad=bad):
                self.edit("prod", lambda c: c["security"].__setitem__(key, bad))
                self.refused("prod", says)

    def test_key_users_name_exactly_the_two_restricted_keys(self):
        self.edit("prod", lambda c: c["security"]["key_users"].__setitem__("platform", "payment"))
        self.refused("prod", "Additional properties are not allowed ('platform' was unexpected)")

    def test_subnets_that_do_not_fit_the_vpc_are_refused(self):
        self.edit("prod", lambda c: c["network"].__setitem__("subnet_prefix", 17))
        self.refused("prod", "10.20.0.0/16 has no room for one /17 per availability zone")

    def test_a_yaml_file_that_is_not_a_known_environment_is_refused(self):
        shutil.copy(os.path.join(render.CONFIG, "prod.yaml"), os.path.join(render.CONFIG, "example.yaml"))
        with self.assertRaises(render.RenderError) as e:
            render.render_all()
        self.assertIn("example.yaml is not an environment the schema knows", str(e.exception))

    def test_every_owner_value_names_the_tasks_that_need_it(self):
        with open(os.path.join(render.CONFIG, "schema.json"), encoding="utf-8") as f:
            owner = json.load(f)["properties"]["owner"]["properties"]
        for key, spec in owner.items():
            self.assertIn("null", spec["type"], key)
            self.assertTrue(spec["x-required-by"], key)


class RenderTest(ConfigSandbox):
    def test_every_target_path_is_declared_in_the_schema(self):
        with open(os.path.join(render.CONFIG, "schema.json"), encoding="utf-8") as f:
            schema = json.load(f)
        for target, paths in render.TARGETS.items():
            for path in paths:
                node = schema
                for part in path.split("."):
                    self.assertIn(part, node["properties"], f"{target}: {path}")
                    node = node["properties"][part]

    def test_one_value_per_section_reaches_each_target_in_its_shape(self):
        files = render.render("prod")
        cdk = json.loads(files["cdk/generated/context.prod.json"])["platform"]
        self.assertEqual(cdk["nodes"]["instance_type"], "m7g.large")
        self.assertEqual(cdk["data"]["postgres"]["volume_gb"], 20)
        ans = yaml.safe_load(files["ansible/generated/prod/group_vars/all.yml"])
        self.assertEqual(ans["data_etcd_snapshots_retention_days"], 7)
        self.assertEqual(ans["versions_kubernetes"], "1.37.4")
        cm = yaml.safe_load(files["gitops/clusters/prod/generated/platform-values.yaml"])
        self.assertEqual(cm["kind"], "ConfigMap")
        self.assertEqual(cm["data"]["data_postgres_archive_timeout_s"], "60")
        self.assertEqual(cm["data"]["versions_cnpg"], "1.31.0")
        self.assertTrue(all(isinstance(v, str) for v in cm["data"].values()))

    def test_every_generated_file_says_do_not_edit(self):
        for rel, text in render.render("prod").items():
            self.assertIn("do not edit", text.splitlines()[0] + text[:300], rel)

    def test_an_owner_value_is_refused_by_a_target_that_emits_it(self):
        # The value's absence is set here: the real config gives it since Q6 (2027-01-02).
        self.edit("prod", lambda c: c["owner"].__setitem__("email_domain", None))
        orig = list(render.TARGETS["cdk"])
        render.TARGETS["cdk"] = orig + ["owner.email_domain"]
        try:
            self.refused("prod", "cdk for prod needs values not yet given: owner.email_domain")
        finally:
            render.TARGETS["cdk"] = orig

    def test_a_given_owner_value_renders(self):
        self.edit("prod", lambda c: c["owner"].__setitem__("email_domain", "mail.example.org"))
        orig = list(render.TARGETS["cdk"])
        render.TARGETS["cdk"] = orig + ["owner.email_domain"]
        try:
            cdk = json.loads(render.render("prod")["cdk/generated/context.prod.json"])["platform"]
            self.assertEqual(cdk["owner"]["email_domain"], "mail.example.org")
        finally:
            render.TARGETS["cdk"] = orig

    def test_gateway_rates_are_divided_by_the_copies_not_typed(self):
        self.edit("prod", lambda c: c["edge"].__setitem__("gateway_limits", {
            "verifications": {"path": "/api/v1/verifications", "hosts": ["verify"], "requests_per_minute": 10, "burst": 0}}))
        cm = yaml.safe_load(render.render("prod")["gitops/clusters/prod/generated/platform-values.yaml"])
        limits = json.loads(cm["data"]["edge_gateway_limits_verifications_per_copy_requests_per_minute"])
        self.assertEqual(limits, 5)

    def test_deriving_for_flux_leaves_the_loaded_config_alone(self):
        self.edit("prod", lambda c: c["edge"].__setitem__("gateway_limits", {
            "verifications": {"path": "/api/v1/verifications", "hosts": ["verify"], "requests_per_minute": 10, "burst": 0}}))
        cfg = render.load("prod")
        flux = render.subset(cfg, render.TARGETS["flux"])
        flux["edge"]["gateway_limits"] = render.derive(cfg)
        self.assertNotIn("per_copy_requests_per_minute", cfg["edge"]["gateway_limits"]["verifications"])

    def test_a_blank_string_emitted_by_a_target_is_refused(self):
        with self.assertRaises(render.RenderError) as e:
            render.refuse_nulls("cdk", {"owner": {"app_hostname": "  "}}, "prod")
        self.assertIn("owner.app_hostname", str(e.exception))

    def test_every_configmap_value_round_trips_to_its_config_value(self):
        self.edit("prod", lambda c: c["edge"].__setitem__("gateway_limits", {
            "verifications": {"path": "/api/v1/verifications", "hosts": ["verify"], "requests_per_minute": 10, "burst": 0}}))
        # Today's Flux paths hold no boolean or list, so two are added for this test: the encoding must hold for them.
        orig = list(render.TARGETS["flux"])
        render.TARGETS["flux"] = orig + ["nodes.spot_allowed", "aws.availability_zones"]
        try:
            cfg = render.load("prod")
            flux = render.subset(cfg, render.TARGETS["flux"])
            flux["edge"]["gateway_limits"] = render.derive(cfg)
            flux["roles"] = render.role_names(cfg)  # T17 D07; its values are typed in test_t17_render.py
            flux["ssm_parameter_path"] = "/themistra/prod/"  # T20 D04, typed
            data = yaml.safe_load(render.render("prod")["gitops/clusters/prod/generated/platform-values.yaml"])["data"]
        finally:
            render.TARGETS["flux"] = orig
        expected = {render.flat_key(p): v for p, v in render.leaves(flux)}
        self.assertEqual(set(data), set(expected))
        self.assertEqual(data["nodes_spot_allowed"], "false")
        for key, value in expected.items():
            with self.subTest(key=key):
                self.assertEqual(data[key] if isinstance(value, str) else json.loads(data[key]), value)

    def test_every_ansible_var_is_a_valid_identifier_and_a_bad_one_is_refused(self):
        import re
        ans = yaml.safe_load(render.render("prod")["ansible/generated/prod/group_vars/all.yml"])
        for key in ans:
            self.assertRegex(key, r"^[a-z_][a-z0-9_]*$")
        with self.assertRaises(render.RenderError):
            render.flat_key(("edge", "gateway-limits"))

    def test_literals_registry_holds_versions_and_digests(self):
        lits = json.loads(render.render("prod")["tools/generated/config-literals.prod.json"])["literals"]
        self.assertIn("1.31.0", lits)
        self.assertIn("sha256:ab3f69f6704b134a409636e74c0f7f6c6550826511687d9ae720ff0488612da0", lits)
        self.assertIn("m7g.large", lits)
        self.assertIn("eu-west-1", lits)
        self.assertNotIn("eu-west-1a", lits)


class DriftTest(unittest.TestCase):
    def test_the_committed_files_match_a_fresh_render(self):
        self.assertEqual(render.check(render.render_all()), [])

    def test_an_edited_generated_file_is_drift(self):
        rendered = render.render_all()
        rel = "ansible/generated/prod/group_vars/all.yml"
        rendered[rel] = rendered[rel] + "# hand edit\n"
        self.assertEqual(render.check(rendered), [f"differs: {rel}"])

    def test_a_generated_file_no_config_produces_is_drift(self):
        rendered = render.render_all()
        rel = "gitops/clusters/prod/generated/platform-values.yaml"
        del rendered[rel]
        self.assertIn(f"not produced by any config: {rel}", render.check(rendered))


class LiteralsTest(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.root, "tools", "generated"))
        with open(os.path.join(self.root, "tools", "generated", "config-literals.prod.json"), "w") as f:
            json.dump({"literals": ["1.31.0", "sha256:" + "a" * 64]}, f)
        os.makedirs(os.path.join(self.root, "gitops", "infrastructure"))
        os.makedirs(os.path.join(self.root, "gitops", "clusters", "prod", "generated"))

    def tearDown(self):
        shutil.rmtree(self.root)

    def write(self, rel, text):
        with open(os.path.join(self.root, rel), "w") as f:
            f.write(text)

    def test_a_version_typed_in_a_source_file_is_found(self):
        self.write("gitops/infrastructure/cnpg.yaml", "spec:\n  version: 1.31.0\n")
        self.assertEqual(len(check_literals.scan(self.root)), 1)

    def test_a_comment_citing_the_version_is_not_a_duplicate(self):
        self.write("gitops/infrastructure/cnpg.yaml", "spec:\n  version: ${versions_cnpg}  # was 1.31.0\n")
        self.assertEqual(check_literals.scan(self.root), [])

    def test_generated_files_are_exempt(self):
        self.write("gitops/clusters/prod/generated/v.yaml", "versions_cnpg: 1.31.0\n")
        self.assertEqual(check_literals.scan(self.root), [])

    def test_a_region_inside_an_availability_zone_name_is_not_a_match(self):
        with open(os.path.join(self.root, "tools", "generated", "config-literals.prod.json"), "w") as f:
            json.dump({"literals": ["eu-west-1"]}, f)
        self.write("gitops/infrastructure/z.yaml", "zone: eu-west-1a\n")
        self.assertEqual(check_literals.scan(self.root), [])
        self.write("gitops/infrastructure/r.yaml", "region: eu-west-1\n")
        self.assertEqual(len(check_literals.scan(self.root)), 1)

    def test_a_longer_version_containing_the_literal_is_not_a_match(self):
        self.write("gitops/infrastructure/x.yaml", "a: 11.31.0\nb: 1.31.01\n")
        self.assertEqual(check_literals.scan(self.root), [])

    def test_a_version_spelled_as_a_release_tag_is_found(self):
        # T12: the word-character lookbehind used to hide v1.31.0 in a URL or a task name.
        self.write("gitops/infrastructure/u.yaml", "url: https://example.com/releases/download/v1.31.0/x.tar.gz\n")
        self.assertEqual(len(check_literals.scan(self.root)), 1)
        self.write("gitops/infrastructure/u.yaml", "name: Install it (v1.31.0)\n")
        self.assertEqual(len(check_literals.scan(self.root)), 1)

    def test_a_word_ending_in_v_before_the_version_is_still_not_a_match(self):
        self.write("gitops/infrastructure/w.yaml", "a: kv1.31.0\n")
        self.assertEqual(check_literals.scan(self.root), [])

    def test_the_real_tree_is_clean(self):
        self.assertEqual(check_literals.scan(PLATFORM), [])


class WorkflowPinsTest(unittest.TestCase):
    def test_the_infra_workflow_is_fully_pinned(self):
        self.assertEqual(check_workflow_pins.problems(os.path.join(REPO, ".github", "workflows", "infra.yml")), [])

    def test_the_fixture_shows_each_kind_of_unpinned_reference(self):
        found = "\n".join(check_workflow_pins.problems(os.path.join(FIX, "workflows", "unpinned.yml")))
        self.assertIn("actions/checkout@v4 is not pinned to a 40-character commit SHA", found)
        self.assertIn("actions/setup-python@6d4fd22 is not pinned", found)
        self.assertIn("docker://alpine:3 is not pinned to a digest", found)
        self.assertIn("image python:3.13 is not pinned to a digest", found)
        self.assertIn(":13: docker run without a pinned *_IMAGE variable", found)
        self.assertNotIn(":1: docker run", found)  # the fixture's comment mentions docker run


class ReplacementGuardTest(unittest.TestCase):
    """The fixture is real `cdk diff --template` output (aws-cdk 2.1152.0, 2026-12-26)."""

    def setUp(self):
        with open(os.path.join(FIX, "cdk-diff", "replace-sg-and-bucket.txt"), encoding="utf-8") as f:
            self.diff = f.read()

    def run_guard(self, message=""):
        sys.stdin = io.StringIO(self.diff)
        try:
            return quiet(replacement_guard.main, ["--message", message])
        finally:
            sys.stdin = sys.__stdin__

    def test_finds_both_replacements_and_not_the_tag_change(self):
        self.assertEqual(replacement_guard.replacements(self.diff),
                         [("AWS::EC2::SecurityGroup", "NodeSg"), ("AWS::S3::Bucket", "Receipts")])

    def test_blocks_without_allow_replace(self):
        code, err = self.run_guard()
        self.assertEqual(code, 1)
        self.assertIn("NodeSg would be replaced", err)
        self.assertIn("Receipts would be replaced", err)

    def test_allow_replace_must_name_every_replaced_resource(self):
        self.assertEqual(self.run_guard("fix\n\nAllow-Replace: NodeSg\n")[0], 1)
        self.assertEqual(self.run_guard("fix\n\nAllow-Replace: NodeSg\nAllow-Replace: Receipts\n")[0], 0)

    def test_a_replacement_named_only_on_the_property_line_is_caught(self):
        # Synthetic: a header without the marker, so the property-line rule is measured on its own. The two
        # markers are the CLI's own (aws-cdk 2.1152.0 source; T5 corrected an earlier "(may be replaced)" here,
        # which the CLI prints only on resource lines).
        for marker in ("(requires replacement)", "(may cause replacement)"):
            with self.subTest(marker=marker):
                diff = f"[~] AWS::KMS::Key probe/K Key\n └─ [~] KeySpec {marker}\n"
                self.assertEqual(replacement_guard.replacements(diff), [("AWS::KMS::Key", "Key")])

    def test_a_header_ending_may_be_replaced_is_caught(self):
        diff = "[~] AWS::KMS::Key probe/K Key may be replaced\n └─ [~] KeySpec\n"
        self.assertEqual(replacement_guard.replacements(diff), [("AWS::KMS::Key", "Key")])

    def test_a_value_that_merely_says_replace_is_not_a_replacement(self):
        # Kimi T5-IR04: a description or tag changed to text containing the words.
        diff = ("[~] AWS::EC2::SecurityGroup probe/Sg Sg\n └─ [~] Tags\n     ├─ [-] keep\n"
                "     └─ [+] replace me; requires replacement; may be replaced\n")
        self.assertEqual(replacement_guard.replacements(diff), [])

    def test_an_unguarded_type_is_not_blocked(self):
        # T10 guards SNS topics, so the example is a type the classification really leaves unguarded.
        self.assertIn("AWS::CloudWatch::Alarm", replacement_guard.UNGUARDED)
        diff = "[~] AWS::CloudWatch::Alarm probe/A Alarm replace\n └─ [~] AlarmName (requires replacement)\n"
        self.assertEqual(replacement_guard.replacements(diff), [("AWS::CloudWatch::Alarm", "Alarm")])
        sys.stdin = io.StringIO(diff)
        try:
            self.assertEqual(quiet(replacement_guard.main, [])[0], 0)
        finally:
            sys.stdin = sys.__stdin__


if __name__ == "__main__":
    unittest.main()


class ExpectFailTest(unittest.TestCase):
    """CI's negative fixtures all go through expect_fail.sh; if it lies, every one of them proves nothing."""

    SCRIPT = os.path.join(TOOLS, "expect_fail.sh")

    def run_it(self, reason, *cmd):
        import subprocess
        return subprocess.run([self.SCRIPT, reason, *cmd], capture_output=True, text=True).returncode

    def test_a_command_that_fails_for_the_stated_reason_passes(self):
        self.assertEqual(self.run_it("boom", "sh", "-c", "echo boom; exit 3"), 0)

    def test_a_command_that_passes_is_an_error(self):
        self.assertEqual(self.run_it("boom", "sh", "-c", "echo boom"), 1)

    def test_a_command_that_fails_for_another_reason_is_an_error(self):
        self.assertEqual(self.run_it("boom", "sh", "-c", "echo no such file; exit 2"), 1)
