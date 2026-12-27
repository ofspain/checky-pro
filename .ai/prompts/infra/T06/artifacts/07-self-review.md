# infra · T06 · Phase 7 — Self-Review

| ID | Finding | Severity | Disposition |
|---|---|---|---|
| SR1 | `s3:ResourceAccount` in a gateway endpoint policy rests on AWS's S3 endpoint page, which shows it in a bucket policy, not in an endpoint policy. It has not been exercised against AWS | Medium | [L] at task 11: from a node, reading a bucket of another account through the endpoint must be refused |
| SR2 | The node OS's package-repository bucket is not allowed yet. If the OS chosen in task 9 or 12 fetches packages from S3, they are blocked until that task adds its template to `network.s3_endpoint_aws_buckets` | Medium | handed off by R48's text (v0.3.6) |
| SR3 | Statement 1 allows `s3:*` on the platform buckets; finer limits per bucket are the bucket policies' job (task 8) | Low | the endpoint fixes *which* buckets; bucket policies fix *what* |
| SR4 | The flow-log quantity (1 GB/month) is an estimate | Low | re-measured at T27 (R51) |
| SR5 | The default-group cleanup Lambda runs CDK's handler code, which is not pinned beyond aws-cdk-lib 2.279.0 | Low | it is pinned through aws-cdk-lib; an upgrade shows in `cdk diff` |
