# infra · T06 · Phase 6 — Implementation Notes

Commit 35daebcf. Spec v0.3.6: R48 was amended by the owner.

## Measured

- **The account condition key.** AWS's S3 gateway-endpoint page (vpc-endpoints-s3.html) restricts by owning
  account with **`s3:ResourceAccount`**. It never shows `aws:ResourceAccount` in an endpoint policy. The policy
  uses `s3:ResourceAccount`, and the frozen brief's "measure `aws:ResourceAccount`" resolves to that key.
  - Gateway endpoint policies require `Principal: *` (vpc-endpoints-access.html).
  - The ECR layer bucket's name and the SSM Agent buckets' names come from their AWS pages (phase 0).
- **cdk-nag.** The finished stack draws **no** finding:
  - VPC7 is satisfied by the flow log.
  - The default-group cleanup (a CDK custom resource, a Lambda and a role) draws nothing.
  - Open egress on the node group draws nothing.

  So no acknowledgement was needed (D04 and D08 allowed for some).
- **Flow-log retention.** `logs.RetentionDays` is a named enum, so the day count is set on the CloudFormation
  resource. The schema allows only CloudWatch's day counts.
- **Rates, from the pinned CloudWatch offer `20261217171758`:**
  - `EU-VendedLog-Bytes`: USD 0.57/GB, Standard class, first 10 TB.
  - `EU-TimedStorage-ByteHrs`: USD 0.03/GB-month.
  - Both were read with `prices.measure()`, under the same exactly-one-row rule as T01.
  - The 1 GB/month quantity is an estimate.
  - The line adds 0.58: the total goes 239.70 → **240.28**, and with a Savings Plan 191.52 → **192.10**. The
    rounded spec totals (≈ 240, ≈ 192) are unchanged.
- **The resources:**

  | Type | Count |
  |---|---|
  | VPC, internet gateway, gateway attachment, S3 gateway endpoint, flow log, log group, IAM policy, default-group cleanup Lambda and custom resource, node security group, its self-ingress rule | 1 each |
  | Subnets (`10.20.0.0/20`, `.16.0/20`, `.32.0/20` in a, b, c; rehearsal `10.21.…`), route tables, routes, route-table associations | 3 each |
  | IAM roles | 2 |

## Deviations

- **D05.** Routes, route-table associations and `SecurityGroupIngress`/`Egress` are **`GUARDED`**, not
  `UNGUARDED`. A replacement is create-then-delete of a duplicate (a second `0.0.0.0/0` route, a second
  association, the same rule twice), which fails or cuts every node's path. This is stricter than the brief.
- **T05 tests.** Two T05 tests assumed the network stack was empty. They now use stacks that still are.

## Results

- **cdk tests:** 69 passed. **Tool tests:** 113 passed, 9 skipped.
- **Repo checks:** render 0. `check_literals` 0, after it caught my own tests typing the region: they derive it
  from config now.
- **CLI synth:** both environments exit 0, with no warnings.
- **Mutation:** 13 rows (N1–N13), all killed, with clean controls. One row was read closely:
  - **N3** (world ingress on 443) was killed by *cdk-nag EC23* failing synth, not by R14's test.
  - So R14 has two layers. **N3b** (the same, with EC23 acknowledged) is killed by `R14Test` for both
    environments: the backstop works.
