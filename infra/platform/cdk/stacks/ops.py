"""The R38 budget, the nodes' status-check alarms, the alert topic and the CloudTrail trail (task 10).

Frozen brief:
- OQ-T10-1 (the owner, 2026-12-28): the topic has no subscribers until Q7's address and webhook are given
  (FU-T10-1). Until then an alert pages nobody.
- D03: the topic is not encrypted. Budgets' KMS path is undocumented and alerts carry no secret. Publishing must
  use TLS.
- D05: one multi-region trail, because a single-region trail outside us-east-1 gets no IAM or STS events
  (measured). The data stack's cloudtrail bucket allows exactly this trail, by naming.trail_arn.
"""
from __future__ import annotations

import aws_cdk as cdk
from aws_cdk import aws_budgets as budgets
from aws_cdk import aws_cloudtrail as cloudtrail
from aws_cdk import aws_cloudwatch as cw
from aws_cdk import aws_cloudwatch_actions as cw_actions
from aws_cdk import aws_iam as iam
from aws_cdk import aws_sns as sns

from . import naming
from .base import PlatformStack

# D04: per node, the system check (automatic recovery should act; this pages if it did not) and all checks, which
# include the instance and attached-EBS checks (L2's impaired volume). T01 prices six alarms.
STATUS_CHECKS = ("StatusCheckFailed_System", "StatusCheckFailed")
ALARM_MINUTES = 2  # Maximum >= 1 in 2 of 2 one-minute periods
NOTIFICATION_TYPES = ("ACTUAL", "FORECASTED")  # R38


class OpsStack(PlatformStack):
    NAME = "ops"

    def __init__(self, scope, env_name: str, *, ctx: dict, deps: dict):
        super().__init__(scope, env_name, ctx=ctx, deps=deps)
        project, env = ctx["tags"]["project"], ctx["environment"]["name"]
        self.topic = sns.Topic(self, "Alerts", topic_name=f"{project}-{env}-alerts", enforce_ssl=True,
                               display_name=f"{project} {env} alerts")
        cdk.Validations.of(self.topic).acknowledge(cdk.Acknowledgment(
            id="AwsSolutions-SNS2", reason="D03: alerts carry no secret (the webhook URL stays in SSM)"))
        account = {"aws:SourceAccount": cdk.Aws.ACCOUNT_ID}
        self.topic.add_to_resource_policy(iam.PolicyStatement(
            sid="BudgetsPublish", principals=[iam.ServicePrincipal("budgets.amazonaws.com")], actions=["sns:Publish"],
            resources=[self.topic.topic_arn], conditions={
                "StringEquals": account,
                "ArnLike": {"aws:SourceArn": f"arn:{cdk.Aws.PARTITION}:budgets::{cdk.Aws.ACCOUNT_ID}:*"}}))
        self.topic.add_to_resource_policy(iam.PolicyStatement(
            sid="AlarmsPublish", principals=[iam.ServicePrincipal("cloudwatch.amazonaws.com")],
            actions=["sns:Publish"], resources=[self.topic.topic_arn], conditions={
                "StringEquals": account,
                # Kimi T10-IR04: any alarm in this account, not the six by name; alarm payloads are AWS's own, so the
                # most another alarm can add is noise.
                "ArnLike": {"aws:SourceArn":
                            f"arn:{cdk.Aws.PARTITION}:cloudwatch:{self.region}:{cdk.Aws.ACCOUNT_ID}:alarm:*"}}))
        cdk.CfnOutput(self, "AlertTopicArn", value=self.topic.topic_arn,
                      description="the alert route; subscribers wait for Q7 (FU-T10-1)")

        self.alarms: list[cw.Alarm] = []
        action = cw_actions.SnsAction(self.topic)
        for i, node in enumerate(deps["cluster"].instances):
            for metric in STATUS_CHECKS:
                alarm = cw.Alarm(
                    self, f"Node{i}{metric.replace('_', '')}",
                    alarm_description=f"node {i} ({ctx['aws']['availability_zones'][i]}): {metric}",
                    metric=cw.Metric(namespace="AWS/EC2", metric_name=metric, statistic="Maximum",
                                     period=cdk.Duration.minutes(1), dimensions_map={"InstanceId": node.ref}),
                    threshold=1, comparison_operator=cw.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
                    evaluation_periods=ALARM_MINUTES, datapoints_to_alarm=ALARM_MINUTES,
                    treat_missing_data=cw.TreatMissingData.MISSING)
                alarm.add_alarm_action(action)
                alarm.add_ok_action(action)
                self.alarms.append(alarm)

        b = ctx["budget"]
        if b["account_wide_budget"]:
            budgets.CfnBudget(self, "Monthly", budget=budgets.CfnBudget.BudgetDataProperty(
                budget_name=f"{project}-{env}-monthly", budget_type="COST", time_unit="MONTHLY",
                budget_limit=budgets.CfnBudget.SpendProperty(amount=b["monthly_usd"], unit="USD")),
                notifications_with_subscribers=[
                    budgets.CfnBudget.NotificationWithSubscribersProperty(
                        # Budgets offers GREATER_THAN, LESS_THAN, EQUAL_TO only (Kimi T10-IR02, measured): the 100%
                        # actual alert fires above USD 300; the 100% forecast alert fires before it.
                        notification=budgets.CfnBudget.NotificationProperty(
                            notification_type=kind, comparison_operator="GREATER_THAN", threshold=pct,
                            threshold_type="PERCENTAGE"),
                        subscribers=[budgets.CfnBudget.SubscriberProperty(subscription_type="SNS",
                                                                          address=self.topic.topic_arn)])
                    for kind in NOTIFICATION_TYPES for pct in b["alert_percentages"]])

        self.trail = cloudtrail.CfnTrail(
            self, "Management", trail_name=naming.trail_name(ctx), is_logging=True,
            s3_bucket_name=naming.bucket_name(ctx, "cloudtrail"),
            is_multi_region_trail=True, include_global_service_events=True, enable_log_file_validation=True)
