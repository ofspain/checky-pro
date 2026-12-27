"""spec/infra T4 (R22; frozen AC1-AC11): the images workflow's properties, the image inputs it watches, and the
pins. The publish chain itself is proven by tools/images_dry_run.sh (T04_DRY_RUN=1 runs it here)."""
import json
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
import check_workflow_pins  # noqa: E402
import images_digests  # noqa: E402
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

    def test_all_gives_the_five_workloads_for_a_new_branch_or_dispatch(self):
        out = subprocess.run([sys.executable, "-I", os.path.join(TOOLS, "images_targets.py"), "--all"],
                             capture_output=True, text=True, check=True).stdout
        matrix = json.loads(out.splitlines()[0].split("=", 1)[1])
        self.assertEqual([r["workload"] for r in matrix["include"]], sorted(images_targets.WORKLOADS))
        self.assertEqual(len(matrix["include"]), 5)
        self.assertEqual(out.splitlines()[1], "any=true")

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
        # The identity task 8's trust policy and T22's admission policy pin: this repository, not whatever a fork
        # is called. The origin is checked only when it is GitHub.
        repo = "ofspain/checky-pro"
        origin = subprocess.run(["git", "-C", REPO, "config", "--get", "remote.origin.url"],
                                capture_output=True, text=True).stdout.strip()
        if "github.com" in origin and "ofspain/checky-pro" not in origin:
            self.skipTest(f"a fork ({origin}) signs under its own identity")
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
        runs = [s.get("run", "") for s in job["steps"]]
        self.assertIn('python3 infra/platform/tools/images_digests.py digests image-digests.json "$GITHUB_STEP_SUMMARY"', runs)
        self.assertEqual(job["steps"][-1]["with"], {"name": "image-digests", "path": "image-digests.json"})

    def test_every_uploaded_digest_is_downloaded_for_the_merge(self):
        uploads = [s["with"]["name"] for s in self.jobs["publish"]["steps"] if "upload-artifact" in s.get("uses", "")]
        download = [s for s in self.jobs["digests"]["steps"] if "download-artifact" in s.get("uses", "")][0]["with"]
        self.assertEqual(uploads, ["image-digest-${{ matrix.workload }}"])
        self.assertTrue(re.fullmatch(download["pattern"].replace("*", ".*"), uploads[0].replace("${{ matrix.workload }}", "auth")))
        self.assertIs(download["merge-multiple"], True)
        self.assertEqual(download["path"], "digests")

    def test_each_image_is_tagged_with_its_commit(self):
        run = [s["run"] for s in self.jobs["publish"]["steps"] if "images_publish.sh" in s.get("run", "")][0]
        self.assertIn('"sha-$GITHUB_SHA"', run)

    def test_the_workflow_is_fully_pinned(self):
        self.assertEqual(check_workflow_pins.problems(WORKFLOW), [])


class DigestsMergeTest(unittest.TestCase):
    def record(self, workload, digest="sha256:" + "a" * 64, tag="sha-" + "b" * 40, **extra):
        return {"workload": workload, "repository": f"r/themistra/{workload}", "tag": tag, "digest": digest, **extra}

    def write(self, d, name, obj):
        with open(os.path.join(d, name), "w", encoding="utf-8") as f:
            json.dump(obj, f)

    def test_merges_by_workload_ignoring_sboms_and_writes_the_summary(self):
        with tempfile.TemporaryDirectory() as d:
            self.write(d, "auth.json", self.record("auth"))
            self.write(d, "frontend.json", self.record("frontend"))
            self.write(d, "auth.spdx.json", {"spdxVersion": "SPDX-2.3"})
            out, summary = os.path.join(d, "out.json"), os.path.join(d, "summary.md")
            self.assertEqual(images_digests.main([d, out, summary]), 0)
            with open(out, encoding="utf-8") as f:
                merged = json.load(f)
            self.assertEqual(sorted(merged), ["auth", "frontend"])
            self.assertEqual(merged["auth"], self.record("auth"))
            with open(summary, encoding="utf-8") as f:
                self.assertIn("| auth | `r/themistra/auth@sha256:" + "a" * 64 + "` |", f.read())

    def test_refuses_a_malformed_record(self):
        for bad in (self.record("auth", digest="sha256:short"), self.record("auth", tag="latest"),
                    self.record("auth", extra="x"), ["auth"]):
            with self.subTest(bad=bad), tempfile.TemporaryDirectory() as d:
                self.write(d, "auth.json", bad)
                self.assertEqual(images_digests.main([d, os.path.join(d, "out.json")]), 1)
                self.assertFalse(os.path.exists(os.path.join(d, "out.json")))

    def test_refuses_a_workload_twice(self):
        with tempfile.TemporaryDirectory() as d:
            self.write(d, "a.json", self.record("auth"))
            self.write(d, "b.json", self.record("auth"))
            self.assertEqual(images_digests.main([d, os.path.join(d, "out.json")]), 1)

    def test_nothing_published_is_not_an_error(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(images_digests.main([d, os.path.join(d, "out.json")]), 0)
            self.assertFalse(os.path.exists(os.path.join(d, "out.json")))


@unittest.skipUnless(os.environ.get("T04_DRY_RUN") == "1", "set T04_DRY_RUN=1 (builds an image, runs a local registry)")
class DryRunTest(unittest.TestCase):
    def test_the_publish_chain_signs_attests_and_refuses_what_it_should(self):
        # Both runtimes: the NGINX image and a distroless Java image (T04_DRY_RUN_WORKLOADS to choose).
        for workload in os.environ.get("T04_DRY_RUN_WORKLOADS", "frontend auth").split():
            with self.subTest(workload=workload):
                r = subprocess.run([os.path.join(TOOLS, "images_dry_run.sh"), workload], capture_output=True, text=True)
                passes = [l for l in r.stdout.splitlines() if l.startswith("PASS")]
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertEqual(len(passes), 5, r.stdout)


if __name__ == "__main__":
    unittest.main()
