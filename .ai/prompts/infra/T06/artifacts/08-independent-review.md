# infra · T06 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T06 — Network stack |
| **Reviewed** | `infra/platform/cdk/stacks/network.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/cdk/tests/test_t06_network.py`, `infra/platform/cdk/tests/harness.py`, `infra/platform/tools/replacement_guard.py`, `infra/platform/tools/render.py`, `infra/platform/config/{prod,rehearsal}.yaml`, `infra/platform/config/schema.json`, `infra/platform/tools/cost_model.py`, `infra/platform/tools/prices.py`, `infra/platform/cdk/exports.{prod,rehearsal}.json`, `.ai/prompts/infra/T06/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/T06/artifacts/07-self-review.md` |
| **Date** | 2026-12-28 |

Fresh, adversarial review of the completed T06 implementation. No code changes proposed. The full test suite and a manual `cdk synth` were run before writing this review.

---

## Findings

### T6-IR01 — `s3:ResourceAccount` in the gateway endpoint policy is unproven against AWS (Medium)

- **Issue**: The `PlatformBuckets` statement in the S3 gateway endpoint policy uses `s3:ResourceAccount` to limit access to buckets owned by the platform account. The implementation notes cite AWS's S3 endpoint documentation for this key, but the self-review notes it has not been exercised in an endpoint policy. A service-side rejection or subtle syntax mismatch would only surface at first deploy.
- **Evidence**: `infra/platform/cdk/stacks/network.py:47-52`; `infra/platform/cdk/stacks/naming.py:16-17`; `.ai/prompts/infra/T06/artifacts/07-self-review.md` SR1.
- **Recommendation**: Before task 11's first production deploy, run a drill in a sandbox account that (1) deploys the network stack, (2) creates a platform bucket and a cross-account bucket, and (3) proves from a node that the allowed bucket is reachable while the cross-account bucket is refused through the endpoint. Record the result.
- **Confidence**: High.

### T6-IR02 — The `PlatformBuckets` statement allows `s3:*` from any principal in the VPC (Medium)

- **Issue**: The endpoint policy grants `s3:*` with `Principal: *` (via `iam.AnyPrincipal()`), relying entirely on bucket policies to restrict actions. If a bucket policy is ever misconfigured or temporarily relaxed, any code running in the VPC can perform any S3 action on any platform bucket in the account.
- **Evidence**: `infra/platform/cdk/stacks/network.py:47-52`.
- **Recommendation**: Narrow the action list to the minimum the nodes need (e.g., `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`, `s3:ListBucket`) and document why each is required. Keep the `s3:ResourceAccount` condition. Add a test that asserts the rendered policy does not contain `s3:*`.
- **Confidence**: Medium.

### T6-IR03 — The flow-log log group is destroyed with the stack (Low)

- **Issue**: `RejectedFlows` uses `RemovalPolicy.DESTROY`. If the network stack is ever replaced or deleted, the REJECT flow logs — security evidence for R15 — disappear.
- **Evidence**: `infra/platform/cdk/stacks/network.py:37`.
- **Recommendation**: Change the removal policy to `RETAIN` and add a test that the log group template carries `DeletionPolicy: Retain`. Document the manual cleanup procedure for retained log groups.
- **Confidence**: Medium.

### T6-IR04 — The default-SG cleanup Lambda is pinned only to `aws-cdk-lib` (Low)

- **Issue**: The `restrict_default_security_group=True` feature adds a Lambda-backed custom resource whose code asset is bundled inside `aws-cdk-lib`. A library upgrade can change the asset hash, causing the Lambda and the custom resource to be replaced. During that replacement the default security group could briefly retain its default rules.
- **Evidence**: `infra/platform/cdk/stacks/network.py:35`; `.ai/prompts/infra/T06/artifacts/07-self-review.md` SR5.
- **Recommendation**: Either record the expected Lambda asset hash for `aws-cdk-lib 2.279.0` and add a test that fails loudly on upgrade, or document in `cdk/README.md` that this replacement is expected and that the custom resource is idempotent.
- **Confidence**: Low.

### T6-IR05 — The cross-stack contract is implicit and undocumented (Low)

- **Issue**: `NetworkStack` exposes `vpc`, `subnets` and `node_sg` as Python attributes, but it creates no explicit `CfnOutput`. When later stacks reference them, CDK will auto-generate exports with opaque names. There is no README rule for how to add, rename or remove these exports safely.
- **Evidence**: `infra/platform/cdk/stacks/network.py:27-59`; `infra/platform/cdk/exports.{prod,rehearsal}.json` shows no network exports today.
- **Recommendation**: Document in `cdk/README.md` that network values are consumed via stack attributes (CDK creates exports automatically), and that removing or renaming an export requires a two-step deploy. Add a T09 test that asserts the expected exports exist and are imported by the cluster stack.
- **Confidence**: Low.

### T6-IR06 — `NetworkExposesTest` asserts the network stack has no exports (Low)

- **Issue**: `test_the_cluster_stack_gets_the_vpc_three_subnets_and_the_node_group` asserts `exports["network"] == []`. This will fail as soon as the cluster stack references network attributes, even though the network stack code is correct.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:196-202`.
- **Recommendation**: Remove the empty-export assertion from T06, or gate it on the current absence of cross-stack references. Test the actual export shape in the task that creates the references (T09).
- **Confidence**: Low.

### T6-IR07 — The `vpc_cidr` schema accepts invalid CIDRs (Low)

- **Issue**: The JSON Schema pattern `^10\.[0-9]{1,3}\.0\.0/16$` accepts strings such as `10.999.0.0/16` and does not validate that the value is a real network.
- **Evidence**: `infra/platform/config/schema.json:593-596`.
- **Recommendation**: Add a `render.py` cross-field check that parses the CIDR with `ipaddress.ip_network` and confirms it is a `/16`. Add a test that an invalid CIDR is refused at render time.
- **Confidence**: Low.

### T6-IR08 — Flow-log retention is set by direct L1 assignment (Info)

- **Issue**: `rejected.node.default_child.retention_in_days = net["flow_log_retention_days"]` is non-idiomatic and bypasses the CDK L2 `retention` enum. It works today because the schema already restricts values to CloudWatch's allowed day counts, but it could break if the L2 starts managing the property differently.
- **Evidence**: `infra/platform/cdk/stacks/network.py:37-40`.
- **Recommendation**: Map the config day count to `logs.RetentionDays` and pass it to the `LogGroup` constructor. Remove the direct L1 assignment.
- **Confidence**: Low.

### T6-IR09 — No live test proves the endpoint allows allowed buckets and denies others (Info)

- **Issue**: `S3EndpointTest` rigorously checks the rendered policy document, but the rendered JSON cannot prove AWS will enforce it as intended. A typo in the condition key, ARN format or action list would pass synth and tests.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:115-165`.
- **Recommendation**: Include in the task-11 live scan (R15, [L]) a node-level check that `GetObject` succeeds against an allowed bucket and fails against a disallowed one. This also covers IR01.
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests -q -p no:cacheprovider` | 181 passed, 10 skipped, 239 subtests passed in 24.98s |
| `cdk synth -c env=prod` | exit 0, no warnings or error annotations |
| `python3 infra/platform/tools/render.py --check` | 0 differences |
| `python3 infra/platform/tools/check_literals.py` | 0 literals |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The implementation is clean and matches the frozen brief. The most important residual risks are:

- **IR01/IR09**: the S3 endpoint policy condition is unproven against AWS and must be validated before the first real deploy.
- **IR02**: the `s3:*` action set in the endpoint policy is broader than necessary.
- **IR03**: flow logs use `RemovalPolicy.DESTROY`, which loses security evidence on stack replacement.

These are acceptable for the T06 boundary, but IR01 and IR03 should be addressed before task 11.
