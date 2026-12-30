"""T08: the data stack (R11, R12, R13, R16's bucket half, R48's names, L8, L19/T4)."""
import copy
import fnmatch
import json
import os
import sys
import unittest

import aws_cdk as cdk

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import data as data_stack  # noqa: E402
from stacks import naming  # noqa: E402

sys.path.insert(0, os.path.join(os.path.dirname(harness.CDK), "tools"))
import images_targets  # noqa: E402

LOCKED = ("receipts", "observations")
# R12's own list, typed here on purpose: reading it from stacks/data.py would let a mutant shorten both at once.
R12_DENIED = ("s3:BypassGovernanceRetention", "s3:PutBucketObjectLockConfiguration", "s3:DeleteObject",
              "s3:DeleteObjectVersion", "s3:DeleteBucket")


def ctx(env):
    return platform_app.platform_context(env)


def rendered(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return [rendered(v) for v in value]
    if isinstance(value, dict) and "Ref" in value:
        return f"<{value['Ref']}>"
    if isinstance(value, dict) and "Fn::GetAtt" in value:
        return f"<{value['Fn::GetAtt'][0]}.{value['Fn::GetAtt'][1]}>"
    if isinstance(value, dict) and "Fn::Join" in value:
        return "".join(rendered(p) for p in value["Fn::Join"][1])
    raise AssertionError(f"unexpected value {value!r}")


def as_list(v):
    return v if isinstance(v, list) else [v]


def buckets(t):
    """{purpose: (logical id, bucket, bucket policy statements)}, by the rendered bucket name."""
    policies = {r["Properties"]["Bucket"]["Ref"]: r["Properties"]["PolicyDocument"]["Statement"]
                for r in t["Resources"].values() if r["Type"] == "AWS::S3::BucketPolicy"}
    out = {}
    for lid, r in t["Resources"].items():
        if r["Type"] == "AWS::S3::Bucket":
            name = rendered(r["Properties"]["BucketName"])
            purpose = name.split("-", 2)[2].rsplit("-", 1)[0]
            out[purpose] = (lid, r, policies.get(lid, []))
    return out


def lock_violations(statements, lid: str, writer_arn: str) -> list[str]:
    """Everything in a locked bucket's policy that breaks R12 or R16 (frozen D03)."""
    found = []
    objects = f"<{lid}.Arn>/*"
    for s in statements:
        if s["Effect"] == "Allow":
            found.append(f"{s.get('Sid')}: an allow on a locked bucket ({s['Action']})")
    deny = [s for s in statements if s["Effect"] == "Deny" and s["Principal"] == {"AWS": "*"}]

    def denied(action, resource, condition=None):
        return any(any(fnmatch.fnmatchcase(action, a) for a in as_list(s["Action"]))
                   and resource in [rendered(r) for r in as_list(s["Resource"])]
                   and ({op: {k: rendered(v) for k, v in kv.items()} for op, kv in s.get("Condition", {}).items()}
                        == (condition or {}))
                   for s in deny)
    for action in ("s3:PutObject", "s3:PutObjectRetention", "s3:PutObjectLegalHold"):
        if not denied(action, objects, {"ArnNotEquals": {"aws:PrincipalArn": writer_arn}}):
            found.append(f"{action} is not denied to every principal but {writer_arn}")
    for action in R12_DENIED:
        resource = f"<{lid}.Arn>" if action.endswith("Bucket") or "Configuration" in action else objects
        if not denied(action, resource):
            found.append(f"{action} is not denied to every principal")
    return found


class BucketsTest(unittest.TestCase):
    def test_exactly_the_config_buckets_by_their_r48_names(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                got = buckets(harness.template(env, "data"))
                self.assertEqual(sorted(got), sorted(ctx(env)["data"]["buckets"]))
                for purpose, (_, b, _) in got.items():
                    self.assertEqual(rendered(b["Properties"]["BucketName"]),
                                     f"themistra-{env}-{purpose}-<AWS::AccountId>")
                    self.assertEqual((b["DeletionPolicy"], b["UpdateReplacePolicy"]), ("Retain", "Retain"))  # R11

    def test_every_bucket_is_encrypted_with_the_platform_key_but_the_two_that_cannot_be(self):
        # R13; L8 (anonymous readers cannot decrypt SSE-KMS) and D13 (CloudTrail) use SSE-S3.
        # Kimi T8-IR04: the platform key's export by name, not by position.
        (export,) = [e for e in harness.exports("prod")["security"] if "Platform" in e and "Arn" in e]
        for purpose, (_, b, _) in buckets(harness.template("prod", "data")).items():
            with self.subTest(purpose):
                (rule,) = b["Properties"]["BucketEncryption"]["ServerSideEncryptionConfiguration"]
                if purpose in ("oidc-discovery", "cloudtrail"):
                    self.assertEqual(rule["ServerSideEncryptionByDefault"], {"SSEAlgorithm": "AES256"})
                else:
                    self.assertEqual(rule["ServerSideEncryptionByDefault"],
                                     {"SSEAlgorithm": "aws:kms", "KMSMasterKeyID": {"Fn::ImportValue": export}})
                    self.assertIs(rule["BucketKeyEnabled"], True)  # the cost model assumes bucket keys

    def test_only_the_oidc_bucket_may_have_a_public_policy_and_no_bucket_takes_acls(self):
        for purpose, (_, b, _) in buckets(harness.template("prod", "data")).items():
            with self.subTest(purpose):
                public = purpose == "oidc-discovery"
                self.assertEqual(b["Properties"]["PublicAccessBlockConfiguration"],
                                 {"BlockPublicAcls": True, "IgnorePublicAcls": True,
                                  "BlockPublicPolicy": not public, "RestrictPublicBuckets": not public})
                self.assertEqual(b["Properties"]["OwnershipControls"],
                                 {"Rules": [{"ObjectOwnership": "BucketOwnerEnforced"}]})

    def test_every_bucket_refuses_plain_http(self):
        for purpose, (lid, _, st) in buckets(harness.template("prod", "data")).items():
            with self.subTest(purpose):
                tls = [s for s in st if s.get("Condition") == {"Bool": {"aws:SecureTransport": "false"}}]
                self.assertEqual(len(tls), 1)
                self.assertEqual((tls[0]["Effect"], tls[0]["Action"], tls[0]["Principal"]),
                                 ("Deny", "s3:*", {"AWS": "*"}))
                self.assertEqual(sorted(rendered(r) for r in tls[0]["Resource"]), [f"<{lid}.Arn>", f"<{lid}.Arn>/*"])

    def test_the_oidc_bucket_shows_exactly_its_two_documents(self):
        c = ctx("prod")
        lid, _, st = buckets(harness.template("prod", "data"))["oidc-discovery"]
        allows = [s for s in st if s["Effect"] == "Allow"]
        self.assertEqual(len(allows), 1)
        self.assertEqual((allows[0]["Action"], allows[0]["Principal"]), ("s3:GetObject", {"AWS": "*"}))
        self.assertEqual(sorted(rendered(r) for r in allows[0]["Resource"]),
                         sorted(f"<{lid}.Arn>/{o}" for o in c["data"]["oidc_discovery_objects"]))
        for purpose, (_, _, other) in buckets(harness.template("prod", "data")).items():
            if purpose not in ("oidc-discovery", "cloudtrail"):  # the trail's allows: test_t10_ops.TrailBucketTest
                self.assertEqual([s for s in other if s["Effect"] == "Allow"], [], purpose)


class ObjectLockTest(unittest.TestCase):
    def test_q5_mode_and_period_per_environment(self):
        # Q5 (design §4b): compliance, 7 years, in production; governance, 1 day, in rehearsal. Compliance retention
        # can never be shortened once an object exists, so the production value is pinned here, not only in config.
        want = {"prod": {"Mode": "COMPLIANCE", "Years": 7}, "rehearsal": {"Mode": "GOVERNANCE", "Days": 1}}
        for env in harness.ENVS:
            got = buckets(harness.template(env, "data"))
            for purpose in LOCKED:
                with self.subTest(env=env, bucket=purpose):
                    p = got[purpose][1]["Properties"]
                    self.assertIs(p["ObjectLockEnabled"], True)
                    self.assertEqual(p["ObjectLockConfiguration"],
                                     {"ObjectLockEnabled": "Enabled", "Rule": {"DefaultRetention": want[env]}})
                    self.assertEqual(p["VersioningConfiguration"], {"Status": "Enabled"})

    def test_locked_objects_move_to_glacier_ir_after_the_config_days_and_nothing_else_has_a_lifecycle(self):
        days = ctx("prod")["data"]["locked_glacier_ir_after_days"]
        for purpose, (_, b, _) in buckets(harness.template("prod", "data")).items():
            with self.subTest(purpose):
                rules = b["Properties"].get("LifecycleConfiguration")
                if purpose == "cloudtrail":  # T10, Kimi T10-IR03: no versioning, no expiry
                    self.assertEqual(rules, {"Rules": [{
                        "Id": "glacier-ir", "Status": "Enabled", "Transitions": [
                            {"StorageClass": "GLACIER_IR",
                             "TransitionInDays": ctx("prod")["data"]["trail_glacier_ir_after_days"]}]}]})
                    self.assertNotIn("VersioningConfiguration", b["Properties"])
                elif purpose == "etcd-snapshots":  # T15 D05, its own test (test_t15_etcd_snapshots.py)
                    self.assertEqual([r["Id"] for r in rules["Rules"]], ["expire"])
                    self.assertNotIn("VersioningConfiguration", b["Properties"])
                elif purpose in LOCKED:
                    self.assertEqual(rules, {"Rules": [{
                        "Id": "glacier-ir", "Status": "Enabled",
                        "Transitions": [{"StorageClass": "GLACIER_IR", "TransitionInDays": days}],
                        "NoncurrentVersionTransitions": [{"StorageClass": "GLACIER_IR", "TransitionInDays": days}]}]})
                else:
                    self.assertIsNone(rules)
                    self.assertNotIn("ObjectLockEnabled", b["Properties"])
                    self.assertNotIn("VersioningConfiguration", b["Properties"])  # Kimi T8-T05


class R12R16Test(unittest.TestCase):
    def test_each_locked_bucket_has_one_writer_and_no_delete_or_bypass(self):
        for env in harness.ENVS:
            got = buckets(harness.template(env, "data"))
            for purpose in LOCKED:
                with self.subTest(env=env, bucket=purpose):
                    lid, _, st = got[purpose]
                    service = ctx(env)["data"]["bucket_writers"][purpose]
                    writer = f"arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-{env}-{service}"
                    self.assertEqual(lock_violations(st, lid, writer), [])

    def test_the_writers_are_payment_and_crypto(self):
        for env in harness.ENVS:
            self.assertEqual(ctx(env)["data"]["bucket_writers"], {"receipts": "payment", "observations": "crypto"})

    def test_a_request_without_a_principal_arn_is_still_denied_writing(self):
        # Kimi T8-IR02, rejected as measured: IAM's condition-operator page says that when the policy "requires that
        # the key is not matched ... and the right key is not present, the condition is true". So ArnNotEquals
        # already denies a request without aws:PrincipalArn, and no ...IfExists is needed. Pin the operator.
        for purpose in LOCKED:
            _, _, st = buckets(harness.template("prod", "data"))[purpose]
            (deny,) = [s for s in st if s.get("Sid") == "DenyOtherWriters"]
            self.assertEqual(list(deny["Condition"]), ["ArnNotEquals"])

    def test_the_check_finds_each_breach(self):
        lid, _, real = buckets(harness.template("prod", "data"))["receipts"]
        writer = "arn:<AWS::Partition>:iam::<AWS::AccountId>:role/themistra-prod-payment"

        def breach(fn):
            st = copy.deepcopy(real)
            fn(st)
            return lock_violations(st, lid, writer)

        def by_sid(st, sid):
            return next(s for s in st if s.get("Sid") == sid)
        cases = {
            "a delete allowed": lambda st: st.append({"Effect": "Allow", "Principal": {"AWS": "*"},
                                                      "Action": "s3:DeleteObject", "Resource": "*"}),
            "a second writer": lambda st: by_sid(st, "DenyOtherWriters")["Condition"]["ArnNotEquals"].__setitem__(
                "aws:PrincipalArn", [by_sid(st, "DenyOtherWriters")["Condition"]["ArnNotEquals"]["aws:PrincipalArn"],
                                     "arn:aws:iam::1:role/x"]),
            "no writer deny": lambda st: st.remove(by_sid(st, "DenyOtherWriters")),
            "bypass not denied": lambda st: by_sid(st, "DenyDeleteAndBypass")["Action"].remove(
                "s3:BypassGovernanceRetention"),
            "deletes on objects only denied on the bucket": lambda st: by_sid(st, "DenyDeleteAndBypass").__setitem__(
                "Resource", [by_sid(st, "DenyDeleteAndBypass")["Resource"][0]]),
        }
        self.assertEqual(breach(lambda st: None), [])
        for what, fn in cases.items():
            with self.subTest(what):
                self.assertNotEqual(breach(fn), [])


class EcrTest(unittest.TestCase):
    def repositories(self, env="prod"):
        return {r["Properties"]["RepositoryName"]: r for r in harness.template(env, "data")["Resources"].values()
                if r["Type"] == "AWS::ECR::Repository"}

    def test_the_repositories_are_t4s_list(self):
        self.assertEqual(sorted(self.repositories()),
                         sorted(f"{images_targets.REPOSITORY_PREFIX}/{w}" for w in images_targets.WORKLOADS))

    def test_release_tags_are_immutable_and_cosigns_fallback_tag_is_not(self):
        for name, r in self.repositories().items():
            with self.subTest(name):
                p = r["Properties"]
                self.assertEqual(p["ImageTagMutability"], "IMMUTABLE_WITH_EXCLUSION")
                self.assertEqual(p["ImageTagMutabilityExclusionFilters"], [
                    {"ImageTagMutabilityExclusionFilterType": "WILDCARD",
                     "ImageTagMutabilityExclusionFilterValue": "sha256-*"}])
                self.assertEqual((r["DeletionPolicy"], r["UpdateReplacePolicy"], p["EmptyOnDelete"]),
                                 ("Retain", "Retain", False))

    def test_lifecycle_keeps_the_config_count_of_releases_and_signatures_and_never_touches_untagged(self):
        keep = ctx("prod")["ecr"]["images_kept"]
        for name, r in self.repositories().items():
            with self.subTest(name):
                rules = json.loads(r["Properties"]["LifecyclePolicy"]["LifecyclePolicyText"])["rules"]
                self.assertEqual([(x["selection"]["tagStatus"], x["selection"]["tagPatternList"],
                                   x["selection"]["countType"], x["selection"]["countNumber"], x["action"]["type"])
                                  for x in rules],
                                 [("tagged", ["sha-*"], "imageCountMoreThan", keep, "expire"),
                                  ("tagged", ["sha256-*"], "imageCountMoreThan", keep, "expire")])

    def test_a_release_tag_never_matches_the_signature_rule_and_back(self):
        # T4 tags releases sha-<40 hex>; cosign's fallback tag is sha256-<64 hex> (measured).
        release, fallback = "sha-" + "a" * 40, "sha256-" + "b" * 64
        self.assertTrue(fnmatch.fnmatchcase(release, "sha-*") and not fnmatch.fnmatchcase(release, "sha256-*"))
        self.assertTrue(fnmatch.fnmatchcase(fallback, "sha256-*") and not fnmatch.fnmatchcase(fallback, "sha-*"))


class PushRoleTest(unittest.TestCase):
    def resources(self, t, type_):
        return {k: r for k, r in t["Resources"].items() if r["Type"] == type_}

    def test_trusted_only_by_main_of_the_config_repository(self):
        for env in harness.ENVS:
            with self.subTest(env=env):
                c, t = ctx(env), harness.template(env, "data")
                (provider_lid, provider), = self.resources(t, "AWS::IAM::OIDCProvider").items()
                self.assertEqual(provider["Properties"]["Url"], "https://token.actions.githubusercontent.com")
                self.assertEqual(provider["Properties"]["ClientIdList"], ["sts.amazonaws.com"])
                # Kimi T8-T01, deliberate: IAM validates with its trusted root CAs and fetches a thumbprint itself
                # when none is given (phase 9, IR01); a pinned list would only need rotating.
                self.assertNotIn("ThumbprintList", provider["Properties"])
                (role,) = self.resources(t, "AWS::IAM::Role").values()
                self.assertEqual(role["Properties"]["RoleName"], naming.role_name(c, "image-push"))
                self.assertEqual(role["Properties"]["MaxSessionDuration"], 3600)
                gh = c["github"]
                self.assertEqual(role["Properties"]["AssumeRolePolicyDocument"]["Statement"], [{
                    "Action": "sts:AssumeRoleWithWebIdentity", "Effect": "Allow",
                    "Principal": {"Federated": {"Fn::GetAtt": [provider_lid, "Arn"]}},
                    "Condition": {"StringEquals": {
                        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
                        "token.actions.githubusercontent.com:sub":
                            f"repo:{gh['repository']}:ref:refs/heads/{gh['branch']}"}}}])

    def test_pushes_only_to_the_five_repositories(self):
        t = harness.template("prod", "data")
        repos = sorted(self.resources(t, "AWS::ECR::Repository"))
        (policy,) = self.resources(t, "AWS::IAM::Policy").values()
        token, push = policy["Properties"]["PolicyDocument"]["Statement"]
        self.assertEqual(token, {"Action": "ecr:GetAuthorizationToken", "Effect": "Allow", "Resource": "*"})
        self.assertEqual(push["Action"], sorted(data_stack.PUSH))
        self.assertEqual(sorted(r["Fn::GetAtt"][0] for r in push["Resource"]), repos)
        self.assertTrue(all(r["Fn::GetAtt"][1] == "Arn" for r in push["Resource"]))

    def test_an_existing_provider_is_used_by_its_fixed_arn_not_created(self):
        # D02: task 11 sets github.oidc_provider_exists after a read-only check. Both environments (Kimi T8-T04).
        for env in harness.ENVS:
            with self.subTest(env=env):
                c = ctx(env)
                c = {**c, "github": {**c["github"], "oidc_provider_exists": True}}
                app = cdk.App(context=platform_app.cdk_json_context())
                sec = platform_app.SecurityStack(app, env, ctx=c, deps={})
                st = data_stack.DataStack(app, env, ctx=c, deps={"security": sec})
                t = cdk.assertions.Template.from_stack(st).to_json()
                self.assertEqual(self.resources(t, "AWS::IAM::OIDCProvider"), {})
                (role,) = self.resources(t, "AWS::IAM::Role").values()
                principal = role["Properties"]["AssumeRolePolicyDocument"]["Statement"][0]["Principal"]["Federated"]
                self.assertEqual(rendered(principal), "arn:<AWS::Partition>:iam::<AWS::AccountId>:oidc-provider/"
                                                      "token.actions.githubusercontent.com")


class OutputsTest(unittest.TestCase):
    def test_the_two_repository_variables_are_plain_outputs(self):
        # The cluster stack's imports (T9) are CDK's ExportsOutput* exports, which ExportsTest pins.
        outputs = {k: o for k, o in harness.template("prod", "data")["Outputs"].items()
                   if not k.startswith("ExportsOutput")}
        self.assertEqual(sorted(outputs), ["BackupsBucketName", "EcrRegistry", "EtcdSnapshotsBucketName", "ImagesRoleArn",
                                           "ObservationsBucketName", "ReceiptsBucketName",  # T22 D09
                                           "SsmTransferBucketName"])  # T12 D07, T15 D03
        self.assertTrue(all("Export" not in o for o in outputs.values()))  # D08: task 11 reads them
        self.assertEqual(rendered(outputs["EcrRegistry"]["Value"]),
                         "<AWS::AccountId>.dkr.ecr.<AWS::Region>.<AWS::URLSuffix>")


class NoSesYetTest(unittest.TestCase):
    def test_no_email_identity_while_q6_is_not_given(self):
        # The owner, 2026-12-28 (OQ-T08-1): build without SES; FU-T08-1 adds it with Q6's domain.
        for env in harness.ENVS:
            types = {r["Type"] for r in harness.template(env, "data")["Resources"].values()}
            self.assertFalse(any(t.startswith("AWS::SES::") for t in types), types)
            self.assertNotIn("owner", ctx(env))


class StackTest(unittest.TestCase):
    def test_the_data_stack_has_termination_protection(self):
        # L6 (Kimi T8-T03): the Stateful aspect allows stateful resources here; this pins the protection itself.
        for env in harness.ENVS:
            self.assertIs(harness.stacks(env)["data"].termination_protection, True)


class LaterTasksTest(unittest.TestCase):
    def test_the_stack_gives_tasks_9_and_10_its_buckets_repositories_and_role(self):
        st = harness.stacks("prod")["data"]
        self.assertEqual(list(st.buckets), ctx("prod")["data"]["buckets"])
        self.assertEqual(list(st.repositories), ctx("prod")["ecr"]["repositories"])
        self.assertIsNotNone(st.image_push_role)


if __name__ == "__main__":
    unittest.main()
