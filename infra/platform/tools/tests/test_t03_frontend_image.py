"""spec/infra T3 (L19, design §4c): the production static image.

Static part (needs Docker for nginx -t): every FROM is digest-pinned; both site configs pass nginx -t in the pinned
runtime image. Runtime part (T03_IMAGE_TESTS=1): build the image for linux/arm64, run each site, walk §4c's route
table. Skipped with the reason otherwise; CI wires it in T04's images.yml. Run them after any change to
frontend/Dockerfile or frontend/nginx/:  T03_IMAGE_TESTS=1 python3 -m pytest infra/platform/tools/tests/test_t03_frontend_image.py
The runtime part needs a host that runs linux/arm64: an arm64 machine or runner (GitHub's ubuntu-24.04-arm), or
QEMU/binfmt on amd64; T04 chooses.
"""
import os
import re
import shutil
import socket
import subprocess
import time
import unittest
import urllib.error
import urllib.request

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
DOCKERFILE = os.path.join(REPO, "frontend", "Dockerfile")
NGINX_DIR = os.path.join(REPO, "frontend", "nginx")
TAG = "t03-frontend:test"


def strip_comments(text):
    return "\n".join(line.split("#", 1)[0] if not line.lstrip().startswith("#") else "" for line in text.splitlines())


def from_lines(text):
    return [line.split()[1] for line in strip_comments(text).splitlines() if line.strip().upper().startswith("FROM ")]


def runtime_image(text):
    return from_lines(text)[-1]


def docker_ok():
    return shutil.which("docker") is not None and subprocess.run(
        ["docker", "info"], capture_output=True).returncode == 0


class DockerfileTest(unittest.TestCase):
    def setUp(self):
        with open(DOCKERFILE, encoding="utf-8") as f:
            self.text = f.read()

    def test_every_from_is_pinned_by_digest(self):
        images = from_lines(self.text)
        self.assertEqual(len(images), 2)
        for image in images:
            self.assertRegex(image, r"@sha256:[0-9a-f]{64}$", image)

    def test_an_unpinned_from_is_found(self):
        self.assertEqual([i for i in from_lines("FROM node:26-alpine AS build\n") if "@sha256:" not in i],
                         ["node:26-alpine"])

    def test_a_commented_from_is_not_a_from(self):
        self.assertEqual(from_lines("# FROM node:26-alpine\nFROM a@sha256:" + "0" * 64 + "\n"), ["a@sha256:" + "0" * 64])

    def test_runs_unprivileged_and_serves_the_spa_by_default(self):
        body = strip_comments(self.text)
        self.assertIn("nginx-unprivileged", runtime_image(self.text))
        self.assertRegex(body, r"(?m)^USER 101$")
        self.assertRegex(body, r"(?m)^EXPOSE 8080$")
        self.assertIn('CMD ["nginx", "-c", "/etc/nginx/frontend.conf", "-g", "daemon off;"]', body)

    def test_pnpm_is_checked_against_the_lockfile_hash(self):
        import base64
        import yaml
        with open(os.path.join(REPO, "pnpm-lock.yaml"), encoding="utf-8") as f:
            # pnpm 12 writes two documents; the first records the package manager itself.
            found = [d["packages"]["pnpm@12.14.0"]["resolution"]["integrity"] for d in yaml.safe_load_all(f)
                     if "resolution" in ((d or {}).get("packages") or {}).get("pnpm@12.14.0", {})]
        self.assertEqual(len(found), 1)
        integrity = found[0]
        self.assertTrue(integrity.startswith("sha512-"))
        self.assertIn(f'echo "{base64.b64decode(integrity[7:]).hex()}  /tmp/pnpm.tgz" | sha512sum -c -', self.text)
        self.assertIn("pnpm-12.14.0.tgz", self.text)

    def test_both_site_configs_and_the_landing_page_are_copied_in(self):
        body = strip_comments(self.text)
        self.assertIn("COPY frontend/nginx/frontend.conf frontend/nginx/landing.conf /etc/nginx/", body)
        self.assertIn("COPY infra/local/landing/index.html infra/local/landing/logo.png /usr/share/nginx/landing/", body)

    def test_labels_name_both_sites(self):
        body = strip_comments(self.text)
        self.assertIn('org.opencontainers.image.title="themistra-frontend"', body)
        self.assertRegex(body, r'org\.opencontainers\.image\.description="[^"]*/app[^"]*landing\.conf[^"]*"')

    def test_no_build_argument_carries_a_value(self):
        self.assertNotRegex(strip_comments(self.text), r"(?m)^\s*(ARG|ENV)\b")


@unittest.skipUnless(docker_ok(), "Docker is not running")
class NginxSyntaxTest(unittest.TestCase):
    def test_both_site_configs_pass_nginx_t_in_the_pinned_image(self):
        with open(DOCKERFILE, encoding="utf-8") as f:
            image = runtime_image(f.read())
        for site in ("frontend", "landing"):
            with self.subTest(site=site):
                r = subprocess.run(["docker", "run", "--rm", "-v", f"{NGINX_DIR}:/c:ro", "--entrypoint", "nginx",
                                    image, "-t", "-c", f"/c/{site}.conf"], capture_output=True, text=True)
                self.assertEqual(r.returncode, 0, r.stderr)
                self.assertIn("test is successful", r.stderr)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def get(port, path):
    opener = urllib.request.build_opener(NoRedirect)
    try:
        with opener.open(f"http://127.0.0.1:{port}{path}", timeout=5) as r:
            return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


@unittest.skipUnless(os.environ.get("T03_IMAGE_TESTS") == "1" and docker_ok(), "set T03_IMAGE_TESTS=1 (builds the image)")
class ImageRuntimeTest(unittest.TestCase):
    containers = []

    @classmethod
    def setUpClass(cls):
        with open(DOCKERFILE, encoding="utf-8") as f:
            probe = subprocess.run(["docker", "run", "--rm", "--platform", "linux/arm64", "--entrypoint", "true",
                                    runtime_image(f.read())], capture_output=True)
        if probe.returncode != 0:
            raise unittest.SkipTest("this host cannot run linux/arm64 containers (needs arm64 or QEMU/binfmt)")
        # images.yml sets T03_IMAGE_TAG to the image it is about to publish, so the tests run on that image.
        global TAG
        TAG = os.environ.get("T03_IMAGE_TAG", TAG)
        if "T03_IMAGE_TAG" not in os.environ:
            subprocess.run(["docker", "buildx", "build", "--platform", "linux/arm64", "--load", "-f", DOCKERFILE,
                            "-t", TAG, REPO], check=True, capture_output=True)
        cls.ports = {}
        for site, cmd in (("frontend", []), ("landing", ["nginx", "-c", "/etc/nginx/landing.conf", "-g", "daemon off;"])):
            port = free_port()
            cid = subprocess.run(["docker", "run", "-d", "--rm", "-p", f"127.0.0.1:{port}:8080", TAG, *cmd],
                                 check=True, capture_output=True, text=True).stdout.strip()
            cls.containers.append(cid)
            cls.ports[site] = port
        for port in cls.ports.values():
            for _ in range(50):
                try:
                    get(port, "/")
                    break
                except OSError:
                    time.sleep(0.1)
        cls.spa_marker = b'<div id="root">'
        with open(os.path.join(REPO, "infra", "local", "landing", "index.html"), "rb") as f:
            cls.landing = f.read()

    @classmethod
    def tearDownClass(cls):
        for cid in cls.containers:
            subprocess.run(["docker", "rm", "-f", cid], capture_output=True)

    def test_the_image_is_arm64(self):
        arch = subprocess.run(["docker", "image", "inspect", "-f", "{{.Architecture}}", TAG],
                              check=True, capture_output=True, text=True).stdout.strip()
        self.assertEqual(arch, "arm64")

    def test_the_process_runs_as_uid_101(self):
        for cid in self.containers:
            uid = subprocess.run(["docker", "exec", cid, "id", "-u"], check=True, capture_output=True, text=True)
            self.assertEqual(uid.stdout.strip(), "101")

    def test_frontend_serves_the_spa_and_its_deep_links(self):
        p = self.ports["frontend"]
        for path in ("/app/", "/app/invoices/42", "/app/settings/security"):
            with self.subTest(path=path):
                status, headers, body = get(p, path)
                self.assertEqual(status, 200)
                self.assertIn(self.spa_marker, body)
                self.assertEqual(headers.get("Cache-Control"), "no-cache")

    def test_frontend_redirects_bare_app_relatively(self):
        status, headers, _ = get(self.ports["frontend"], "/app")
        self.assertEqual((status, headers.get("Location")), (301, "/app/"))

    def test_frontend_serves_hashed_assets_and_404s_a_missing_one(self):
        p = self.ports["frontend"]
        # The image's own build, not the host's frontend/dist (its hashes differ).
        asset = subprocess.run(["docker", "exec", self.containers[0], "ls", "/usr/share/nginx/app/app/assets"],
                               check=True, capture_output=True, text=True).stdout.split()[0]
        status, headers, _ = get(p, f"/app/assets/{asset}")
        self.assertEqual(status, 200)
        self.assertIn("immutable", headers.get("Cache-Control", ""))
        self.assertEqual(get(p, "/app/assets/missing-0000.js")[0], 404)

    def test_frontend_answers_nothing_outside_app(self):
        p = self.ports["frontend"]
        for path in ("/", "/r/abc", "/logo.png", "/api/v1/verifications", "/actuator/health"):
            with self.subTest(path=path):
                self.assertEqual(get(p, path)[0], 404)

    def test_landing_serves_the_page_receipts_and_logo(self):
        p = self.ports["landing"]
        for path in ("/", "/r/0b8f1c2e-1111-4222-8333-444455556666"):
            with self.subTest(path=path):
                status, _, body = get(p, path)
                self.assertEqual((status, body), (200, self.landing))
        status, headers, _ = get(p, "/logo.png")
        self.assertEqual((status, headers.get("Content-Type")), (200, "image/png"))

    def test_landing_answers_nothing_else(self):
        p = self.ports["landing"]
        for path in ("/app/", "/index.html", "/r", "/api/v1/verifications", "/README.md"):
            with self.subTest(path=path):
                self.assertEqual(get(p, path)[0], 404)


if __name__ == "__main__":
    unittest.main()
