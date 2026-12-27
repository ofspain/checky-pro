"""T05: the replacement guard as CI runs it (tools/cdk_guard.sh with the real CDK CLI from ci-versions.env), and
the commit messages it reads (tools/change_messages.sh)."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.join(os.path.dirname(os.path.dirname(HERE)), "tools")
FIXTURE = os.path.join(HERE, "fixtures", "guard")
GUARD = os.path.join(TOOLS, "cdk_guard.sh")
STACK = "themistra-fixture-network"
# The CI environment has no AWS credentials; neither does this (measured: cdk diff --template needs none).
NO_AWS = {k: v for k, v in os.environ.items() if not k.startswith("AWS_")} | {
    "AWS_CONFIG_FILE": os.devnull, "AWS_SHARED_CREDENTIALS_FILE": os.devnull}


def synth_fixture(out, **env):
    subprocess.run([sys.executable, "-I", "-B", os.path.join(FIXTURE, "app.py")], check=True,
                   env={**NO_AWS, "CDK_OUTDIR": out, **env}, capture_output=True)


@unittest.skipUnless(shutil.which("npx"), "the CDK CLI needs npx")
class GuardDriverTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.same = os.path.join(cls.tmp, "same")
        cls.changed = os.path.join(cls.tmp, "changed")
        cls.added = os.path.join(cls.tmp, "added")
        synth_fixture(cls.same)
        synth_fixture(cls.changed, GUARD_FIXTURE_DESCRIPTION="nodes, v2")
        synth_fixture(cls.added, GUARD_FIXTURE_NEW_RESOURCE="1")

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp)

    def guard(self, assembly, message="change\n", deployed=os.path.join(FIXTURE, "deployed"), **env):
        msg = os.path.join(self.tmp, "messages")
        with open(msg, "w", encoding="utf-8") as f:
            f.write(message)
        r = subprocess.run([GUARD, assembly, msg, deployed], capture_output=True, text=True, env={**NO_AWS, **env})
        return r.returncode, r.stdout + r.stderr

    def test_the_committed_baseline_is_the_fixture_unchanged(self):
        code, out = self.guard(self.same)
        self.assertEqual(code, 0, out)
        self.assertIn("There were no differences", out)  # a drifted baseline fails here (Kimi T5-IR05)
        self.assertIn("0 blocked replacement(s)", out)

    def test_a_replaced_security_group_is_blocked(self):
        code, out = self.guard(self.changed)
        self.assertEqual(code, 1, out)
        self.assertIn("AWS::EC2::SecurityGroup NodeSg would be replaced", out)

    def test_allow_replace_for_that_id_lets_it_through_and_another_id_does_not(self):
        self.assertEqual(self.guard(self.changed, "fix\n\nAllow-Replace: NodeSg\n")[0], 0)
        self.assertEqual(self.guard(self.changed, "fix\n\nAllow-Replace: Vpc\n")[0], 1)

    def test_a_new_resource_is_not_a_replacement(self):
        code, out = self.guard(self.added)
        self.assertEqual(code, 0, out)
        self.assertIn("0 blocked replacement(s)", out)

    def test_a_stack_never_deployed_has_nothing_to_replace(self):
        code, out = self.guard(self.changed, deployed=os.path.join(self.tmp, "nothing-deployed"))
        self.assertEqual(code, 0, out)
        self.assertIn(f"cdk_guard: {STACK}: not deployed, nothing to replace", out)

    def test_a_diff_that_is_not_about_the_stack_is_refused(self):
        code, out = self.guard(self.changed, CDK="echo")
        self.assertEqual(code, 2, out)
        self.assertIn(f"cdk diff printed no 'Stack {STACK}' section", out)

    def test_colour_forced_by_the_environment_does_not_hide_a_replacement(self):
        # Kimi T5-IR01: the driver asks for --no-color, which wins over FORCE_COLOR (measured below).
        code, out = self.guard(self.changed, FORCE_COLOR="1")
        self.assertEqual(code, 1, out)
        self.assertIn("NodeSg would be replaced", out)

    def test_a_failing_cdk_command_fails_the_guard(self):
        code, out = self.guard(self.changed, CDK="false")
        self.assertNotEqual(code, 0, out)


class ChangeMessagesTest(unittest.TestCase):
    def setUp(self):
        self.repo = tempfile.mkdtemp()
        git = ["git", "-C", self.repo, "-c", "user.name=t", "-c", "user.email=t@example.invalid"]
        subprocess.run(git + ["init", "-q"], check=True)
        self.shas = []
        for msg in ("first", "second\n\nAllow-Replace: NodeSg", "third"):
            subprocess.run(git + ["commit", "-q", "--allow-empty", "-m", msg], check=True)
            self.shas.append(subprocess.run(git + ["rev-parse", "HEAD"], capture_output=True, text=True,
                                            check=True).stdout.strip())

    def tearDown(self):
        shutil.rmtree(self.repo)

    def messages(self, base, head):
        return subprocess.run([os.path.join(TOOLS, "change_messages.sh"), base, head], cwd=self.repo,
                              capture_output=True, text=True, check=True).stdout

    def test_a_range_gives_every_commit_after_base(self):
        out = self.messages(self.shas[0], self.shas[2])
        self.assertIn("Allow-Replace: NodeSg", out)
        self.assertIn("third", out)
        self.assertNotIn("first", out)

    def test_a_new_branch_gives_the_head_commit_only(self):
        for base in ("", "0" * 40):
            with self.subTest(base=base):
                r = subprocess.run([os.path.join(TOOLS, "change_messages.sh"), base, self.shas[2]], cwd=self.repo,
                                   capture_output=True, text=True, check=True)
                self.assertEqual(r.stdout.strip(), "third")
                self.assertIn("a new branch", r.stderr)


if __name__ == "__main__":
    unittest.main()
