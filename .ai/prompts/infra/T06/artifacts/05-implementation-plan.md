# infra · T06 · Phase 5 — Implementation Plan

From the frozen brief (04).

1. **Config.**
   - A `network:` section (`vpc_cidr`, `subnet_prefix`, `flow_log_retention_days`, `s3_endpoint_aws_buckets`)
     and `data.buckets`.
   - The schema covers them: CIDR pattern, CloudWatch's retention day counts, `{region}` templates.
   - The renderer's cdk target, plus a cross-field rule: the subnets must fit in the VPC.
   - `app.REQUIRED`.
2. **`stacks/naming.py`.** `bucket_name()`, shared with task 8, and the AWS-managed bucket names.
3. **`stacks/network.py`:**
   - `ec2.Vpc`: three public `/20`s with public addresses, no NAT, and `restrict_default_security_group`.
   - A REJECT flow log to a log group.
   - The S3 gateway endpoint with two statements.
   - The node security group.
4. **Classification.** The new types go in `GUARDED` or `UNGUARDED`.
5. **Cost.** Two CloudWatch Logs rates are measured from the pinned offer file. A quantity estimate and a model
   line are added, and the record, design §4d and ARCHITECTURE are updated.
6. **Tests.** `harness.internet_ingress()`, and `tests/test_t06_network.py`.
