"""T10: the ops stack (R38, the status-check alarms, the alert topic, the CloudTrail trail; OQ-T01-2)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness  # noqa: E402
from harness import platform_app  # noqa: E402
from stacks import naming  # noqa: E402
from test_t08_data import buckets  # noqa: E402
from test_t09_cluster import env_templates, of_type, renderer  # noqa: E402

# R38's own numbers, typed here (never read from config or the stack): USD 300 a month, alerts at 80% and 100%,
# forecast and actual.
R38_USD = 300
R38_ALERTS = {("ACTUAL", 80), ("ACTUAL", 100), ("FORECASTED", 80), ("FORECASTED", 100)}
STATUS_METRICS = {"StatusCheckFailed_System", "StatusCheckFailed"}  # frozen D04
TRAIL_PRINCIPAL = {"Service": "cloudtrail.amazonaws.com"}


def ctx(env):
    return platform_app.platform_context(env)


def setup(env):
    ts = env_templates(env)
    return ts, renderer(ts, "ops")


def the_topic(ts):
    ((lid, topic),) = of_type(ts["ops"], "AWS::SNS::Topic").items()
    return lid, topic


def trail_bucket_violations(statements, trail_arn, account_logs):
    """What breaks the frozen trail statements in a bucket policy's Allow statements (D06)."""
    found = []
    allows = [s for s in statements if s["Effect"] == "Allow"]
    if sorted(s.get("Sid") for s in allows) != ["AWSCloudTrailAclCheck", "AWSCloudTrailWrite"]:
        found.append(f"allows are {sorted(s.get('Sid') for s in allows)}")
    for s in allows:
        if s["Principal"] != TRAIL_PRINCIPAL:
            found.append(f"{s.get('Sid')}: principal {s['Principal']}")
        if s.get("Condition", {}).get("StringEquals", {}).get("aws:SourceArn") != trail_arn:
            found.append(f"{s.get('Sid')}: not limited to the trail")
        if s.get("Condition", {}).get("StringEquals", {}).get("aws:SourceAccount") != "<data:AWS::AccountId>":
            found.append(f"{s.get('Sid')}: not limited to the account")  # Kimi T10-IR01
        if s.get("Sid") == "AWSCloudTrailAclCheck" and s["Resource"] != account_logs.split("/AWSLogs")[0]:
            found.append(f"AWSCloudTrailAclCheck: reads {s['Resource']}")  # Kimi T10-IR05
        if s.get("Sid") == "AWSCloudTrailWrite":
            if s["Condition"]["StringEquals"].get("s3:x-amz-acl") != "bucket-owner-full-control":
                found.append("AWSCloudTrailWrite: no bucket-owner-full-control")
            if s["Resource"] != account_logs:
                found.append(f"AWSCloudTrailWrite: writes {s['Resource']}")
    return found


class TopicTest(unittest.TestCase):
    def test_one_named_topic_with_no_subscribers_yet(self):
        # OQ-T10-1 (owner): subscriptions wait for Q7 (FU-T10-1); until then an alert pages nobody (README).
        for env in harness.ENVS:
            c = ctx(env)
            ts, r = setup(env)
            _, topic = the_topic(ts)
            self.assertEqual(topic["Properties"]["TopicName"], f"{c['tags']['project']}-{c['environment']['name']}-alerts")
            self.assertNotIn("KmsMasterKeyId", topic["Properties"])  # D03
            self.assertNotIn("Subscription", topic["Properties"])
            for name in harness.NAMES:
                self.assertEqual(of_type(ts[name], "AWS::SNS::Subscription"), {}, name)

    def test_only_budgets_and_this_account_s_alarms_may_publish_and_only_over_tls(self):
        for env in harness.ENVS:
            c = ctx(env)
            ts, r = setup(env)
            lid, _ = the_topic(ts)
            ((_, policy),) = of_type(ts["ops"], "AWS::SNS::TopicPolicy").items()
            self.assertEqual(r(policy["Properties"]["Topics"]), [f"<ops:{lid}>"])
            sts = {s["Sid"]: r(s) for s in policy["Properties"]["PolicyDocument"]["Statement"]}
            topic = f"<ops:{lid}>"
            account = "<ops:AWS::AccountId>"
            self.assertEqual(sts["BudgetsPublish"], {
                "Action": "sns:Publish", "Effect": "Allow", "Principal": {"Service": "budgets.amazonaws.com"},
                "Resource": topic, "Condition": {"StringEquals": {"aws:SourceAccount": account},
                                                 "ArnLike": {"aws:SourceArn": f"arn:<ops:AWS::Partition>:budgets::{account}:*"}},
                "Sid": "BudgetsPublish"})
            self.assertEqual(sts["AlarmsPublish"], {
                "Action": "sns:Publish", "Effect": "Allow", "Principal": {"Service": "cloudwatch.amazonaws.com"},
                "Resource": topic, "Condition": {"StringEquals": {"aws:SourceAccount": account},
                                                 "ArnLike": {"aws:SourceArn": f"arn:<ops:AWS::Partition>:cloudwatch:"
                                                                              f"{c['aws']['region']}:{account}:alarm:*"}},
                "Sid": "AlarmsPublish"})
            (tls,) = [s for k, s in sts.items() if k not in ("BudgetsPublish", "AlarmsPublish")]
            self.assertEqual((tls["Effect"], tls["Principal"], tls["Condition"]),
                             ("Deny", "*", {"Bool": {"aws:SecureTransport": "false"}}))
            self.assertEqual(len(sts), 3)


class AlarmsTest(unittest.TestCase):
    def test_two_status_check_alarms_per_node_to_the_topic(self):
        # D04: Maximum >= 1 in 2 of 2 one-minute periods; alarm and OK both notify.
        for env in harness.ENVS:
            ts, r = setup(env)
            lid, _ = the_topic(ts)
            nodes = sorted(f"<cluster:{n}>" for n in of_type(ts["cluster"], "AWS::EC2::Instance"))
            alarms = of_type(ts["ops"], "AWS::CloudWatch::Alarm").values()
            seen = set()
            for a in alarms:
                p = r(a["Properties"])
                (dim,) = p["Dimensions"]
                self.assertEqual(dim["Name"], "InstanceId")
                seen.add((dim["Value"], p["MetricName"]))
                with self.subTest(env=env, alarm=p["AlarmDescription"]):
                    self.assertEqual({k: p[k] for k in ("Namespace", "Statistic", "Period", "Threshold",
                                                        "ComparisonOperator", "EvaluationPeriods", "DatapointsToAlarm",
                                                        "TreatMissingData", "AlarmActions", "OKActions")}, {
                        "Namespace": "AWS/EC2", "Statistic": "Maximum", "Period": 60, "Threshold": 1,
                        "ComparisonOperator": "GreaterThanOrEqualToThreshold", "EvaluationPeriods": 2,
                        "DatapointsToAlarm": 2, "TreatMissingData": "missing",
                        "AlarmActions": [f"<ops:{lid}>"], "OKActions": [f"<ops:{lid}>"]})
            self.assertEqual(seen, {(n, m) for n in nodes for m in STATUS_METRICS})
            self.assertEqual(len(alarms), 6)  # T01 prices six (design §4d)


class BudgetTest(unittest.TestCase):
    def test_prod_has_the_r38_budget_to_the_topic(self):
        c = ctx("prod")
        ts, r = setup("prod")
        lid, _ = the_topic(ts)
        ((_, b),) = of_type(ts["ops"], "AWS::Budgets::Budget").items()
        p = r(b["Properties"])
        self.assertEqual(p["Budget"], {"BudgetName": f"{c['tags']['project']}-prod-monthly", "BudgetType": "COST",
                                       "TimeUnit": "MONTHLY", "BudgetLimit": {"Amount": R38_USD, "Unit": "USD"}})
        got = set()
        for n in p["NotificationsWithSubscribers"]:
            # GREATER_THAN by necessity: Budgets offers GREATER_THAN, LESS_THAN, EQUAL_TO only (phase 9, IR02).
            self.assertEqual((n["Notification"]["ComparisonOperator"], n["Notification"]["ThresholdType"]),
                             ("GREATER_THAN", "PERCENTAGE"))
            self.assertEqual(n["Subscribers"], [{"SubscriptionType": "SNS", "Address": f"<ops:{lid}>"}])
            got.add((n["Notification"]["NotificationType"], n["Notification"]["Threshold"]))
        self.assertEqual(got, R38_ALERTS)
        self.assertEqual(len(p["NotificationsWithSubscribers"]), len(R38_ALERTS))

    def test_rehearsal_has_none_because_prod_s_budget_counts_the_whole_account(self):
        ts, _ = setup("rehearsal")
        self.assertEqual(of_type(ts["ops"], "AWS::Budgets::Budget"), {})
        # Kimi T10-T05: by structure, on prod's budget itself.
        ((_, b),) = of_type(harness.template("prod", "ops"), "AWS::Budgets::Budget").items()
        self.assertNotIn("CostFilters", b["Properties"]["Budget"])
        self.assertNotIn("FilterExpression", b["Properties"]["Budget"])


class TrailTest(unittest.TestCase):
    def test_one_multi_region_management_trail_with_validation_into_the_data_stack_s_bucket(self):
        # OQ-T01-2, D05: multi-region, because a single-region trail outside us-east-1 gets no IAM events.
        for env in harness.ENVS:
            c = ctx(env)
            ts, r = setup(env)
            ((_, trail),) = of_type(ts["ops"], "AWS::CloudTrail::Trail").items()
            _, bucket, _ = buckets(ts["data"])["cloudtrail"]
            p = r(trail["Properties"])
            self.assertEqual(p["S3BucketName"].replace("<ops:", "<"), r(bucket["Properties"]["BucketName"]).replace("<ops:", "<"))
            self.assertEqual({k: v for k, v in p.items() if k not in ("S3BucketName", "Tags")}, {
                "TrailName": naming.trail_name(c), "IsLogging": True, "IsMultiRegionTrail": True,
                "IncludeGlobalServiceEvents": True, "EnableLogFileValidation": True})


class TrailBucketTest(unittest.TestCase):
    def trail_arn(self, env):
        c = ctx(env)
        ts, r = setup(env)
        ((_, trail),) = of_type(ts["ops"], "AWS::CloudTrail::Trail").items()
        return (f"arn:<data:AWS::Partition>:cloudtrail:{c['aws']['region']}:<data:AWS::AccountId>:trail/"
                f"{trail['Properties']['TrailName']}")

    def statements(self, env):
        ts = env_templates(env)
        r = renderer(ts, "data")
        lid, _, st = buckets(ts["data"])["cloudtrail"]
        return [r(s) for s in st], f"<data:{lid}.Arn>/AWSLogs/<data:AWS::AccountId>/*"

    def test_the_bucket_allows_exactly_the_one_trail(self):
        # D06: the data stack names the ops stack's trail by naming.trail_arn; checked here against the real trail.
        for env in harness.ENVS:
            st, logs = self.statements(env)
            self.assertEqual(trail_bucket_violations(st, self.trail_arn(env), logs), [])

    def test_the_check_finds_each_breach(self):
        st, logs = self.statements("prod")
        arn = self.trail_arn("prod")
        write = next(s for s in st if s.get("Sid") == "AWSCloudTrailWrite")
        breaches = {
            "another trail": ([{**s, "Condition": {"StringEquals": {**s["Condition"]["StringEquals"],
                                                                    "aws:SourceArn": arn + "x"}}} for s in st
                               if s["Effect"] == "Allow"], "not limited to the trail"),
            "no owner acl": ([s for s in st if s is not write] + [{**write, "Condition": {"StringEquals": {
                "aws:SourceArn": arn}}}], "no bucket-owner-full-control"),
            "the whole bucket": ([s for s in st if s is not write] + [{**write, "Resource": logs.split("/AWSLogs")[0]
                                                                       + "/*"}], "AWSCloudTrailWrite: writes"),
            "no account": ([{**s, "Condition": {"StringEquals": {k: v for k, v in s["Condition"]["StringEquals"].items()
                                                                  if k != "aws:SourceAccount"}}} for s in st
                            if s["Effect"] == "Allow"], "not limited to the account"),
            "acl check on everything": ([s for s in st if s.get("Sid") != "AWSCloudTrailAclCheck"] + [
                {**next(s for s in st if s.get("Sid") == "AWSCloudTrailAclCheck"), "Resource": "*"}],
                "AWSCloudTrailAclCheck: reads"),
            "a third allow": (st + [{"Sid": "Extra", "Effect": "Allow", "Principal": {"AWS": "*"},
                                     "Action": "s3:GetObject", "Resource": "*"}], "allows are"),
        }
        for label, (statements, expected) in breaches.items():
            with self.subTest(breach=label):
                self.assertTrue(any(expected in v for v in trail_bucket_violations(statements, arn, logs)), label)


class OutputsTest(unittest.TestCase):
    def test_the_topic_arn_is_a_plain_output(self):
        for env in harness.ENVS:
            ts, r = setup(env)
            lid, _ = the_topic(ts)
            outputs = ts["ops"]["Outputs"]
            self.assertEqual(sorted(outputs), ["AlertTopicArn"])
            self.assertNotIn("Export", outputs["AlertTopicArn"])
            self.assertEqual(r(outputs["AlertTopicArn"]["Value"]), f"<ops:{lid}>")


if __name__ == "__main__":
    unittest.main()
