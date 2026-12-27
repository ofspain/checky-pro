"""spec/infra T4 (R22; frozen AC1-AC11): the images workflow's properties, the image inputs it watches, and the
pins. The publish chain itself is proven by tools/images_dry_run.sh (T04_DRY_RUN=1 runs it here)."""
import os
import re
import subprocess
import sys
import tempfile
import unittest

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
REPO = os.path.abspath(os.path.join(TOOLS, "..", "..", ".."))
sys.path.insert(0, TOOLS)
import images_targets  # noqa: E402

WORKFLOW = os.path.join(REPO, ".github", "workflows", "images.yml")


def load_workflow():
    with open(WORKFLOW, encoding="utf-8") as f:
        text = f.read()
    wf = yaml.safe_load(text)
    wf["on"] = wf.pop(True, wf.get("on"))  # YAML 1.1 reads the key `on` as a boolean
    return text, wf


def versions():
    out = {}
    with open(os.path.join(TOOLS, "ci-versions.env"), encoding="utf-8") as f:
        for line in f:
            if re.match(r"^[A-Z_]+=", line):
                k, v = line.strip().split("=", 1)
                out[k] = v
    return out


def strip_comments(text):
    return "\n".join("" if l.lstrip().startswith("#") else l for l in text.splitlines())


def dockerfile_instructions(path):
    with open(os.path.join(REPO, path), encoding="utf-8") as f:
        return [l.strip() for l in strip_comments(f.read()).splitlines() if l.strip()]


def copy_sources(path):
    sources = []
    for line in dockerfile_instructions(path):
        parts = line.split()
        if parts[0].upper() != "COPY" or any(p.startswith("--from") for p in parts):
            continue
        sources += [p for p in parts[1:-1] if not p.startswith("--")]
    return sources


class DockerfilePinsTest(unittest.TestCase):
    def test_every_from_in_the_five_dockerfiles_is_pinned_by_digest(self):
        for name, spec in images_targets.WORKLOADS.items():
            froms = [l.split()[1] for l in dockerfile_instructions(spec["dockerfile"]) if l.upper().startswith("FROM ")]
            with self.subTest(workload=name):
                self.assertGreaterEqual(len(froms), 2)
                for image in froms:
                    self.assertRegex(image, r"@sha256:[0-9a-f]{64}$", image)


class TargetsTest(unittest.TestCase):
    def test_every_copy_source_is_watched_for_its_workload(self):
        for name, spec in images_targets.WORKLOADS.items():
            for src in copy_sources(spec["dockerfile"]):
                probe = src.rstrip("/") + ("/x" if os.path.isdir(os.path.join(REPO, src)) else "")
                with self.subTest(workload=name, source=src):
                    self.assertIn(name, images_targets.targets([probe]))

    def test_a_source_change_rebuilds_only_its_workload(self):
        self.assertEqual(images_targets.targets(["services/auth/src/main/java/A.java"]), ["auth"])
        self.assertEqual(images_targets.targets(["frontend/src/app/x.tsx"]), ["frontend"])

    def test_a_pom_change_rebuilds_the_four_java_images(self):
        java = ["auth", "crypto", "notification", "payment"]
        self.assertEqual(images_targets.targets(["pom.xml"]), java)
        self.assertEqual(images_targets.targets(["services/payment/pom.xml"]), java)

    def test_the_workflow_or_publish_tooling_rebuilds_all_five(self):
        for path in images_targets.EVERY_IMAGE:
            with self.subTest(path=path):
                self.assertEqual(images_targets.targets([path]), sorted(images_targets.WORKLOADS))

    def test_test_only_inputs_rebuild_nothing(self):
        for path in ("contracts/api/auth.yaml", "libs/java/README.md", "services/auth/README.md",
                     "docs/x.md", "services/auth/compose.local.yaml"):
            with self.subTest(path=path):
                self.assertEqual(images_targets.targets([path]), [])

    def test_matrix_names_the_themistra_repositories(self):
        m = images_targets.matrix(sorted(images_targets.WORKLOADS))["include"]
        self.assertEqual([r["repository"] for r in m], [f"themistra/{w}" for w in sorted(images_targets.WORKLOADS)])

    def test_cli_prints_outputs_for_github(self):
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
            f.write("docs/readme.md\n")
        try:
            out = subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "images_targets.py"), "--changed", f.name],
                                 capture_output=True, text=True, check=True).stdout
        finally:
            os.unlink(f.name)
        self.assertEqual(out, 'matrix={"include":[]}\nany=false\n')


class WorkflowTest(unittest.TestCase):
    def setUp(self):
        self.text, self.wf = load_workflow()
        self.jobs = self.wf["jobs"]

    def test_triggers_watch_exactly_the_image_inputs(self):
        for event in ("push", "pull_request"):
            with self.subTest(event=event):
                self.assertEqual(sorted(self.wf["on"][event]["paths"]), images_targets.all_paths())
        self.assertEqual(self.wf["on"]["push"]["branches"], ["main"])

    def test_the_workflow_reads_but_never_writes_the_repository(self):
        self.assertEqual(self.wf["permissions"], {"contents": "read"})
        for name, job in self.jobs.items():
            with self.subTest(job=name):
                self.assertNotEqual(job.get("permissions", {}).get("contents"), "write")
        body = strip_comments(self.text)
        self.assertNotRegex(body, r"\bgit (push|commit|tag)\b")

    def test_only_publish_may_mint_an_oidc_token_and_only_on_a_push_to_main(self):
        holders = [n for n, j in self.jobs.items() if j.get("permissions", {}).get("id-token") == "write"]
        self.assertEqual(holders, ["publish"])
        cond = self.jobs["publish"]["if"]
        self.assertIn("github.event_name == 'push'", cond)
        self.assertIn("github.ref == 'refs/heads/main'", cond)
        self.assertIn("!(github.event_name == 'push' && github.ref == 'refs/heads/main')", self.jobs["build"]["if"])

    def test_publishing_waits_for_the_role_and_registry(self):
        steps = self.jobs["publish"]["steps"]
        gated = [s for s in steps if "aws-actions/" in s.get("uses", "") or "cosign-installer" in s.get("uses", "")
                 or "images_publish.sh" in s.get("run", "")]
        self.assertEqual(len(gated), 4)
        for s in gated:
            self.assertEqual(s.get("if"), "steps.gate.outputs.publish == 'true'")
        self.assertEqual(self.jobs["publish"]["env"],
                         {"AWS_IMAGES_ROLE_ARN": "${{ vars.AWS_IMAGES_ROLE_ARN }}", "ECR_REGISTRY": "${{ vars.ECR_REGISTRY }}"})

    def test_images_are_built_natively_for_arm64(self):
        for name in ("build", "publish"):
            job = self.jobs[name]
            with self.subTest(job=name):
                self.assertEqual(job["runs-on"], "ubuntu-24.04-arm")
                build = [s for s in job["steps"] if "docker/build-push-action" in s.get("uses", "")]
                self.assertEqual(len(build), 1)
                self.assertEqual(build[0]["with"]["platforms"], "linux/arm64")
                self.assertEqual(build[0]["with"]["push"], False)  # the tested image is what publish pushes
                self.assertEqual(build[0]["with"]["load"], True)

    def test_the_tested_frontend_image_is_the_one_published(self):
        for name in ("build", "publish"):
            tests = [s for s in self.jobs[name]["steps"] if "test_t03_frontend_image.py" in s.get("run", "")]
            with self.subTest(job=name):
                self.assertEqual(len(tests), 1)
                self.assertEqual(tests[0]["env"], {"T03_IMAGE_TESTS": "1", "T03_IMAGE_TAG": "local/frontend:ci"})
        publish = [s for s in self.jobs["publish"]["steps"] if "images_publish.sh" in s.get("run", "")][0]
        self.assertIn('"local/$WORKLOAD:ci"', publish["run"])

    def test_signing_identity_in_the_header_is_this_file_on_main(self):
        origin = subprocess.run(["git", "-C", REPO, "config", "--get", "remote.origin.url"],
                                capture_output=True, text=True).stdout.strip()
        repo = re.sub(r"(\.git)?$", "", re.sub(r"^.*github\.com[:/]", "", origin))
        self.assertTrue(repo, "no GitHub origin")
        rel = os.path.relpath(WORKFLOW, REPO)
        self.assertIn(f"--certificate-identity     https://github.com/{repo}/{rel}@refs/heads/main", self.text)
        self.assertIn("--certificate-oidc-issuer  https://token.actions.githubusercontent.com", self.text)

    def test_cosign_and_syft_come_from_ci_versions(self):
        v = versions()
        self.assertRegex(v["COSIGN_VERSION"], r"^v\d+\.\d+\.\d+$")
        self.assertRegex(v["SYFT_IMAGE"], r"@sha256:[0-9a-f]{64}$")
        installer = [s for s in self.jobs["publish"]["steps"] if "cosign-installer" in s.get("uses", "")][0]
        self.assertEqual(installer["with"], {"cosign-release": "${{ env.COSIGN_VERSION }}"})
        for name in ("build", "publish"):
            self.assertIn("grep -v '^#' infra/platform/tools/ci-versions.env >> \"$GITHUB_ENV\"",
                          [s.get("run", "") for s in self.jobs[name]["steps"]])

    def test_build_and_publish_build_and_test_the_same_way(self):
        def shared(job):
            return [s for s in self.jobs[job]["steps"]
                    if any(k in s.get("uses", "") for k in ("checkout", "setup-buildx", "build-push-action"))
                    or "test_t03_frontend_image.py" in s.get("run", "") or "ci-versions.env" in s.get("run", "")]
        self.assertEqual(len(shared("build")), 5)
        self.assertEqual(shared("build"), shared("publish"))

    def test_no_checkout_leaves_the_github_token_on_disk(self):
        for name, job in self.jobs.items():
            for s in job["steps"]:
                if "actions/checkout" in s.get("uses", ""):
                    with self.subTest(job=name):
                        self.assertIs(s["with"]["persist-credentials"], False)

    def test_every_job_has_a_timeout(self):
        for name, job in self.jobs.items():
            with self.subTest(job=name):
                self.assertIsInstance(job.get("timeout-minutes"), int)

    def test_digests_run_only_once_publishing_is_configured(self):
        cond = self.jobs["digests"]["if"]
        self.assertIn("vars.AWS_IMAGES_ROLE_ARN != ''", cond)
        self.assertIn("vars.ECR_REGISTRY != ''", cond)

    def test_syft_never_gets_the_docker_socket_and_scans_the_pushed_digest(self):
        with open(os.path.join(TOOLS, "images_publish.sh"), encoding="utf-8") as f:
            body = strip_comments(f.read())
        self.assertNotIn("docker.sock", body)
        self.assertIn('"registry:$cosign_repository@$digest"', body)

    def test_digests_are_collected_into_one_file(self):
        job = self.jobs["digests"]
        self.assertEqual(job["needs"], "publish")
        self.assertIn("image-digests.json", job["steps"][1]["run"])
        self.assertEqual(job["steps"][2]["with"]["name"], "image-digests")


@unittest.skipUnless(os.environ.get("T04_DRY_RUN") == "1", "set T04_DRY_RUN=1 (builds an image, runs a local registry)")
class DryRunTest(unittest.TestCase):
    def test_the_publish_chain_signs_attests_and_refuses_what_it_should(self):
        r = subprocess.run([os.path.join(TOOLS, "images_dry_run.sh"), os.environ.get("T04_DRY_RUN_WORKLOAD", "frontend")],
                           capture_output=True, text=True)
        passes = [l for l in r.stdout.splitlines() if l.startswith("PASS")]
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(len(passes), 5, r.stdout)


if __name__ == "__main__":
    unittest.main()
