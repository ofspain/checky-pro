"""T22: the workloads. Expected values come from the services' own files, never from render.py or the manifests."""
from __future__ import annotations

import os
import re
import unittest

import yaml

PLATFORM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO = os.path.dirname(os.path.dirname(PLATFORM))
APPS = os.path.join(PLATFORM, "gitops", "apps")
SERVICES = ("auth", "crypto", "payment", "notification")
# What prod may still run on its local value, each for a reason the owner holds (task 22 builds without them).
EXEMPT = {
    "auth": {r"themistra\.auth\.jwt\.previous\..*"},  # only during a key rotation (R21)
    # FU-T22-1 (Q9): the RPC providers; FU-T22-2: the token allowlist's real contracts and signatures.
    "crypto": {r"themistra\.crypto\.providers\..*", r"themistra\.crypto\.token-allowlist\..*"},
}
LOCAL = re.compile(r"localhost|local-only|:\}$")


def resources(svc: str) -> str:
    return os.path.join(REPO, "services", svc, "src", "main", "resources")


def properties(svc: str, profile: str = "") -> dict[str, str]:
    name = f"application{'-' + profile if profile else ''}.properties"
    out = {}
    with open(os.path.join(resources(svc), name), encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip()
    return out


def relaxed(key: str) -> str:
    """Spring Boot's environment-variable form of a property key: dots to _, dashes dropped, [n] to _n_."""
    key = re.sub(r"\[(\d+)\]", r"_\1_", key).replace("-", "").replace(".", "_")
    return re.sub(r"_+", "_", key).strip("_").upper()


def docs(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        return [d for d in yaml.safe_load_all(f) if d]


def deployment(svc: str) -> dict:
    return next(d for d in docs(os.path.join(APPS, svc, "workload.yaml")) if d["kind"] == "Deployment")


class EnvTest(unittest.TestCase):
    def test_every_variable_set_is_one_the_service_reads(self):
        # T22 C07: a name the service never binds is silently ignored (THEMISTRA_CRYPTO_KMS_KEY_ID would bind to
        # kms.key.id, not kms.key-id).
        for svc in SERVICES:
            props = {**properties(svc), **properties(svc, "prod")}
            read = {m for v in props.values() for m in re.findall(r"\$\{([A-Z_]+)", v)} | {relaxed(k) for k in props}
            read |= {"SPRING_PROFILES_ACTIVE", "JAVA_TOOL_OPTIONS"}  # Spring's own and the JVM's
            if svc == "auth":
                read.add("SPRING_FLYWAY_ENABLED")  # spring.flyway.enabled, Boot's, which auth's file leaves default
            for env in deployment(svc)["spec"]["template"]["spec"]["containers"][0]["env"]:
                with self.subTest(svc=svc, env=env["name"]):
                    self.assertIn(env["name"], read)

    def test_every_local_value_is_overridden_or_exempt(self):
        for svc in SERVICES:
            prod = properties(svc, "prod")
            env = {e["name"] for e in deployment(svc)["spec"]["template"]["spec"]["containers"][0]["env"]}
            exempt_used = set()
            for key, value in properties(svc).items():
                if not LOCAL.search(value) or key in prod:
                    continue
                pattern = next((p for p in EXEMPT.get(svc, ()) if re.fullmatch(p, key)), None)
                if pattern:
                    exempt_used.add(pattern)
                    continue
                placeholders = set(re.findall(r"\$\{([A-Z_]+)", value))
                with self.subTest(svc=svc, key=key):
                    self.assertTrue(placeholders & env or relaxed(key) in env, f"{key}={value} reaches prod")
            with self.subTest(svc=svc, exemptions="all still needed"):
                self.assertEqual(exempt_used, EXEMPT.get(svc, set()))

    def test_the_port_is_the_service_s(self):
        for svc in SERVICES:
            port = re.search(r"(\d+)\}?$", properties(svc).get("server.port", "8080")).group(1)  # Spring's default
            c = deployment(svc)["spec"]["template"]["spec"]["containers"][0]
            with self.subTest(svc):
                self.assertEqual(c["ports"][0]["containerPort"], int(port))


class LayerTest(unittest.TestCase):
    def test_crypto_waits_for_its_owner_values(self):  # T22 IR01: placeholder allowlist rows would persist
        with open(os.path.join(PLATFORM, "gitops", "infrastructure", "layers", "layers.yaml"), encoding="utf-8") as f:
            layers = {d["metadata"]["name"]: d["spec"] for d in yaml.safe_load_all(f) if d}
        self.assertTrue(layers["apps-crypto"].get("suspend"))
        self.assertTrue(all(not layers[f"apps-{s}"].get("suspend") for s in ("auth", "payment", "notification")))
        self.assertTrue(all(not layers[f"apps-{s}-migrate"].get("suspend") for s in SERVICES))


class MigrationTest(unittest.TestCase):
    def test_the_migrations_are_the_service_s_and_flux_leaves_them_alone(self):
        for svc in SERVICES:
            cm, job = docs(os.path.join(APPS, svc, "migrate", "generated", "migrate.yaml"))
            src = os.path.join(resources(svc), "db", "migration")
            want = {}
            for name in os.listdir(src):
                with open(os.path.join(src, name), encoding="utf-8") as f:
                    want[name] = f.read()
            # T22 D05 (auth_app's grants), T23 D06 (the CNPG exporter's): named here, not read from which files exist.
            if svc in ("auth", "payment", "crypto"):
                with open(os.path.join(APPS, svc, "after-migrate.sql"), encoding="utf-8") as f:
                    want["afterMigrate.sql"] = f.read()
            with self.subTest(svc):
                self.assertEqual(cm["data"], want)
                self.assertEqual(cm["metadata"]["annotations"]["kustomize.toolkit.fluxcd.io/substitute"], "disabled")
                self.assertTrue(job["metadata"]["name"].startswith(f"{svc}-migrate-"))
                self.assertEqual(job["metadata"]["name"].rsplit("-", 1)[1], cm["metadata"]["name"].rsplit("-", 1)[1])

    def test_the_schema_is_the_one_the_service_migrates(self):
        with open(os.path.join(REPO, "infra", "local", "compose.yaml"), encoding="utf-8") as f:
            compose = yaml.safe_load(f)["services"]
        want = {"auth": properties("auth")["spring.flyway.schemas"]}
        for svc in ("crypto", "payment", "notification"):
            want[svc] = re.search(r"-schemas=(\S+)", str(compose[f"migrate-{svc}"]["command"])).group(1)
        for svc in SERVICES:
            job = docs(os.path.join(APPS, svc, "migrate", "generated", "migrate.yaml"))[1]
            args = job["spec"]["template"]["spec"]["containers"][0]["args"]
            with self.subTest(svc):
                self.assertIn(f"-schemas={want[svc]}", args)
                self.assertIn("migrate", args)

    def test_auth_does_not_migrate_itself(self):  # T22 D05: the Job did, as auth_owner; the service is auth_app
        env = {e["name"]: e.get("value") for e in deployment("auth")["spec"]["template"]["spec"]["containers"][0]["env"]}
        self.assertEqual(env["SPRING_FLYWAY_ENABLED"], "false")



class PinTest(unittest.TestCase):
    def setUp(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("images_pin", os.path.join(PLATFORM, "tools", "images-pin.py"))
        self.mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.mod)
        with open(os.path.join(PLATFORM, "config", "rehearsal.yaml"), encoding="utf-8") as f:
            self.text = f.read()

    def test_only_the_named_line_changes(self):
        d = "sha256:" + "ab" * 32
        out = self.mod.pin(self.text, {"payment": d})
        before, after = self.text.splitlines(), out.splitlines()
        changed = [(a, b) for a, b in zip(before, after) if a != b]
        self.assertEqual(len(before), len(after))
        self.assertEqual(len(changed), 1)
        self.assertEqual(yaml.safe_load(out)["images"]["payment"], d)
        self.assertEqual(yaml.safe_load(self.mod.pin(out, {"payment": "sha256:" + "cd" * 32}))["images"]["payment"],
                         "sha256:" + "cd" * 32)  # a later push replaces it

    def test_refused(self):
        for digests, why in (({"payments": "sha256:" + "ab" * 32}, "not a workload"),
                             ({"payment": "sha256:AB"}, "not sha256"),
                             ({"payment": "ab" * 32}, "not sha256")):
            with self.subTest(why):
                with self.assertRaisesRegex(ValueError, why):
                    self.mod.pin(self.text, digests)


if __name__ == "__main__":
    unittest.main()
