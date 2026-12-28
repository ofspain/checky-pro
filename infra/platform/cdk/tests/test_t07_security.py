"""T07: the security stack's three KMS keys (design §4c, R16 [S], R11, L6)."""
import fnmatch
import os
import sys
import unittest

import aws_cdk as cdk
from aws_cdk import aws_iam as iam
from aws_cdk import aws_kms as kms

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import naming, security  # noqa: E402

# R16's actions per key, and every other action that would hand out the same power (a grant; data keys without
# plaintext; re-encrypting out of the key). Only the first group may be allowed, and only to the key's service.
SENSITIVE = {
    "attestation": (["kms:Sign"], ["kms:CreateGrant"]),
    "mfa-kek": (["kms:GenerateDataKey", "kms:Decrypt"],
                ["kms:CreateGrant", "kms:GenerateDataKeyWithoutPlaintext", "kms:ReEncryptFrom", "kms:Encrypt"]),
}
ROOT = {"AWS": {"Fn::Join": ["", ["arn:aws:iam::", {"Ref": "AWS::AccountId"}, ":root"]]}}
# The account principal as rendered with a known region (the real stacks) or without (a bare fixture).
ROOTS = {"arn:aws:iam::<AWS::AccountId>:root", "arn:<AWS::Partition>:iam::<AWS::AccountId>:root"}


def is_account(principal) -> bool:
    return set(principal) == {"AWS"} and not isinstance(principal["AWS"], list) and rendered(principal["AWS"]) in ROOTS


def ctx(env):
    return platform_app.platform_context(env)


def rendered(value):
    """A CloudFormation value as a string, with tokens shown as <Ref>."""
    if isinstance(value, str):
        return value
    if isinstance(value, dict) and "Ref" in value:
        return f"<{value['Ref']}>"
    if isinstance(value, dict) and "Fn::Join" in value:
        return "".join(rendered(p) for p in value["Fn::Join"][1])
    raise AssertionError(f"unexpected value {value!r}")


def as_list(v):
    return v if isinstance(v, list) else [v]


def keys_by_name(t):
    """{alias name: (logical id, resource)}, read through the aliases."""
    out = {}
    for r in t["Resources"].values():
        if r["Type"] == "AWS::KMS::Alias":
            lid = r["Properties"]["TargetKeyId"]["Fn::GetAtt"][0]
            out[r["Properties"]["AliasName"]] = (lid, t["Resources"][lid])
    return out


def statements(key, effect, action):
    return [s for s in key["Properties"]["KeyPolicy"]["Statement"]
            if s["Effect"] == effect and any(fnmatch.fnmatchcase(action, a) for a in as_list(s["Action"]))]


def r16_violations(key, role_arn: str, allowed: list[str], never: list[str]) -> list[str]:
    """Everything in a restricted key's policy that breaks R16's "only" (frozen D02)."""
    found = []
    only_role = {"ArnEquals": {"aws:PrincipalArn": role_arn}}
    for action in allowed + never:
        for s in statements(key, "Allow", action):
            cond = {op: {k: rendered(v) for k, v in kv.items()} for op, kv in s.get("Condition", {}).items()}
            if action in never or not is_account(s["Principal"]) or cond != only_role:
                found.append(f"{s.get('Sid')}: allows {action} to {s['Principal']} if {cond}")
    for action in allowed + never:
        if action == "kms:CreateGrant":
            continue
        denies = [s for s in statements(key, "Deny", action) if s["Principal"] == {"AWS": "*"}
                  and {k: rendered(v) for k, v in s.get("Condition", {}).get("ArnNotEquals", {}).items()}
                  == {"aws:PrincipalArn": role_arn}]
        if not denies:
            found.append(f"no deny of {action} to every principal but {role_arn}")
    return found


class KeysTest(unittest.TestCase):
    def test_three_keys_with_design_4c_spec_usage_rotation_and_alias(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                c, keys = ctx(env), keys_by_name(harness.template(env, "security"))
                self.assertEqual(sorted(keys), sorted(naming.key_alias(c, k) for k in naming.KEYS))
                want = {"attestation": ("ECC_NIST_P256", "SIGN_VERIFY", False),
                        "mfa-kek": ("SYMMETRIC_DEFAULT", "ENCRYPT_DECRYPT", True),
                        "platform": ("SYMMETRIC_DEFAULT", "ENCRYPT_DECRYPT", True)}
                for name, (spec, usage, rotates) in want.items():
                    _, k = keys[naming.key_alias(c, name)]
                    p = k["Properties"]
                    self.assertEqual((p["KeySpec"], p["KeyUsage"], p["EnableKeyRotation"]), (spec, usage, rotates), name)
                    self.assertEqual(p.get("RotationPeriodInDays"), c["security"]["key_rotation_days"] if rotates else None)
                    self.assertEqual(p["PendingWindowInDays"], c["security"]["key_pending_window_days"])
                    self.assertEqual((k["DeletionPolicy"], k["UpdateReplacePolicy"]), ("Retain", "Retain"))  # R11
                    self.assertNotIn("MultiRegion", p)

    def test_the_stack_has_termination_protection_and_only_keys_and_aliases(self):
        st = harness.stacks("prod")["security"]
        self.assertTrue(st.termination_protection)
        types = sorted({r["Type"] for r in harness.template("prod", "security")["Resources"].values()})
        self.assertEqual(types, ["AWS::KMS::Alias", "AWS::KMS::Key"])


class R16Test(unittest.TestCase):
    def test_each_restricted_key_is_usable_only_by_its_service(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                c, keys = ctx(env), keys_by_name(harness.template(env, "security"))
                for name, (allowed, never) in SENSITIVE.items():
                    role = f"arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-{env}-{c['security']['key_users'][name]}"
                    _, key = keys[naming.key_alias(c, name)]
                    self.assertEqual(r16_violations(key, role, allowed, never), [], name)
                    for action in allowed:  # and that service can call it
                        self.assertEqual(len(statements(key, "Allow", action)), 1, action)

    def test_the_services_are_crypto_and_auth(self):
        # R16 names them; the config only spells it out for the stack.
        for env in harness.ENVS:
            self.assertEqual(ctx(env)["security"]["key_users"], {"attestation": "crypto", "mfa-kek": "auth"})

    def fixture(self, extra=(), drop_deny=False):
        c = ctx("prod")
        doc = security.restricted_policy(c, "attestation")
        if drop_deny:
            doc = iam.PolicyDocument.from_json({**doc.to_json(), "Statement": [
                st for st in doc.to_json()["Statement"] if st.get("Sid") != "DenyOtherUse"]})
        for s in extra:
            doc.add_statements(s)
        app = cdk.App()
        st = cdk.Stack(app, "fixture", env=cdk.Environment(region=c["aws"]["region"]))
        kms.Key(st, "K", key_spec=kms.KeySpec.ECC_NIST_P256, key_usage=kms.KeyUsage.SIGN_VERIFY, policy=doc)
        (key,) = [r for r in cdk.assertions.Template.from_stack(st).to_json()["Resources"].values()
                  if r["Type"] == "AWS::KMS::Key"]
        return r16_violations(key, "arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-prod-crypto",
                              *SENSITIVE["attestation"])

    def test_the_check_passes_the_real_policy_and_finds_each_breach(self):
        # package.md §8: "kms:Sign granted to a second role" must fail. Each breach below must be found.
        c = ctx("prod")
        self.assertEqual(self.fixture(), [])
        breaches = {
            "a second role": iam.PolicyStatement(principals=[iam.ArnPrincipal("arn:aws:iam::111111111111:role/x")],
                                                 actions=["kms:Sign"], resources=["*"]),
            "kms:* for the account": iam.PolicyStatement(principals=[iam.AccountRootPrincipal()], actions=["kms:*"],
                                                         resources=["*"]),
            "a grant for the account": iam.PolicyStatement(principals=[iam.AccountRootPrincipal()],
                                                           actions=["kms:CreateGrant"], resources=["*"]),
            "another service's role": iam.PolicyStatement(
                principals=[iam.AccountRootPrincipal()], actions=["kms:Sign"], resources=["*"],
                conditions={"ArnEquals": {"aws:PrincipalArn": naming.role_arn(c, "payment")}}),
        }
        for what, s in breaches.items():
            with self.subTest(what):
                self.assertNotEqual(self.fixture(extra=[s]), [])
        self.assertEqual(self.fixture(drop_deny=True),
                         ["no deny of kms:Sign to every principal but "
                          "arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-prod-crypto"])


class AdministrationTest(unittest.TestCase):
    def test_every_key_can_be_repaired_and_administration_uses_nothing(self):
        for name, (_, key) in keys_by_name(harness.template("prod", "security")).items():
            with self.subTest(name):
                (admin,) = [s for s in key["Properties"]["KeyPolicy"]["Statement"] if s.get("Sid") == "KeyAdministration"]
                self.assertEqual(admin["Principal"], ROOT)
                self.assertIn("kms:PutKeyPolicy", admin["Action"])  # the lockout check, and break-glass (D08)
                self.assertTrue(all("*" not in a for a in admin["Action"]), admin["Action"])
                self.assertEqual(sorted(admin["Action"]), sorted(security.ADMINISTRATION))
        for a in security.ADMINISTRATION:  # no use action and no grant among them (D02)
            self.assertFalse(any(u in a for u in ("Sign", "Decrypt", "Encrypt", "GenerateDataKey", "CreateGrant",
                                                  "Verify", "GetPublicKey", "Mac")), a)


class PlatformKeyTest(unittest.TestCase):
    def test_used_only_through_ec2_s3_and_ssm_by_this_account(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                c = ctx(env)
                _, key = keys_by_name(harness.template(env, "security"))[naming.key_alias(c, "platform")]
                st = {s["Sid"]: s for s in key["Properties"]["KeyPolicy"]["Statement"]}
                self.assertEqual(sorted(st), ["GrantsForAwsResources", "KeyAdministration", "UseThroughServices"])
                region = c["aws"]["region"]
                through = {"kms:CallerAccount": {"Ref": "AWS::AccountId"},
                           "kms:ViaService": [f"ec2.{region}.amazonaws.com", f"s3.{region}.amazonaws.com",
                                              f"ssm.{region}.amazonaws.com"]}
                use, grants = st["UseThroughServices"], st["GrantsForAwsResources"]
                self.assertEqual((use["Effect"], use["Principal"]), ("Allow", ROOT))
                self.assertEqual(sorted(use["Action"]), sorted(security.PLATFORM_USE))
                self.assertNotIn("kms:CreateGrant", use["Action"])
                self.assertEqual(use["Condition"], {"StringEquals": through})
                self.assertEqual((grants["Effect"], grants["Principal"], grants["Action"]),
                                 ("Allow", ROOT, "kms:CreateGrant"))
                self.assertEqual(grants["Condition"], {"StringEquals": through,
                                                       "Bool": {"kms:GrantIsForAWSResource": "true"}})


class LaterTasksTest(unittest.TestCase):
    def test_the_stack_gives_tasks_8_to_10_the_three_keys_by_name(self):
        # Kimi T7-IR03: the Python interface, not only the template.
        keys = harness.stacks("prod")["security"].keys
        self.assertEqual(list(keys), list(naming.KEYS))
        self.assertTrue(all(isinstance(k, kms.Key) for k in keys.values()))

    def test_changing_rotation_or_the_pending_window_keeps_every_key(self):
        # Kimi T7-IR09: these settings update in place (AWS::KMS::Key), so the keys must keep their logical ids and
        # every property that would force a replacement (KeySpec, KeyUsage, MultiRegion, Origin).
        c = ctx("prod")
        # Kimi T7-T02: a policy change too (another key user).
        changed = {**c, "security": {**c["security"], "key_rotation_days": 730, "key_pending_window_days": 7,
                                     "key_users": {**c["security"]["key_users"], "mfa-kek": "payment"}}}
        app = cdk.App(context=platform_app.cdk_json_context())
        st = security.SecurityStack(app, "prod", ctx=changed, deps={})
        after = cdk.assertions.Template.from_stack(st).to_json()["Resources"]
        before = harness.template("prod", "security")["Resources"]
        replacing = ("KeySpec", "KeyUsage", "MultiRegion", "Origin")
        for lid, r in before.items():
            if r["Type"] == "AWS::KMS::Key":
                self.assertIn(lid, after)
                self.assertEqual({p: r["Properties"].get(p) for p in replacing},
                                 {p: after[lid]["Properties"].get(p) for p in replacing}, lid)
                self.assertEqual(after[lid]["Properties"]["PendingWindowInDays"], 7)  # the change did land
        self.assertIn("themistra-prod-payment", str([r["Properties"]["KeyPolicy"] for r in after.values()
                                                       if r["Type"] == "AWS::KMS::Key"]))


class NamingTest(unittest.TestCase):
    def test_role_names_and_aliases(self):
        c = ctx("rehearsal")
        self.assertEqual(naming.role_name(c, "crypto"), "themistra-rehearsal-crypto")
        self.assertEqual(naming.key_alias(c, "mfa-kek"), "alias/themistra-rehearsal-mfa-kek")
        with self.assertRaises(ValueError):
            naming.key_alias(c, "other")

    def test_a_role_arn_has_no_path(self):
        # Kimi T7-T03: task 9's roles must sit at the root path, or R16's conditions match nothing.
        st = cdk.Stack(cdk.App(), "naming")
        arn = rendered(st.resolve(naming.role_arn(ctx("prod"), "crypto")))
        self.assertEqual(arn, "arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-prod-crypto")


if __name__ == "__main__":
    unittest.main()
