# infra · T06 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T06 — Network stack |
| **Reviewed** | `.ai/prompts/infra/T06/artifacts/10-test-generation.md`, `infra/platform/cdk/tests/test_t06_network.py`, `infra/platform/cdk/tests/test_t05_app.py`, `infra/platform/cdk/tests/harness.py`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/tools/tests/test_prices_and_cost_model.py`, `infra/platform/cdk/stacks/network.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/config/schema.json`, `infra/platform/tools/render.py` |
| **Date** | 2026-12-28 |

Review of the T06 test suite against the frozen acceptance criteria and the Phase 8 independent review follow-ups. No code changes proposed. The full test suite was run before writing this review and passed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: VPC, public subnets, no NAT/private/interface endpoint, IGW routes | `VpcTest` (4 tests) | Good |
| AC2: public IPv4 on launch | `VpcTest.test_one_public_subnet_per_az_with_the_config_cidrs` | Good |
| AC3: node SG description, self-only ingress, open egress | `NodeSecurityGroupTest` (3 tests) | Good |
| AC4: R14 across every stack | `R14Test` (2 tests) | Good |
| AC5: S3 gateway endpoint policy | `S3EndpointTest` (5 tests) | Good |
| AC6: default SG stripped | `FlowLogAndDefaultGroupTest.test_the_default_security_group_is_stripped` | Good (live rule state is [L]) |
| AC7: classification, cdk-nag clean, exports | `ClassifiedTest` (T05), `ExportsTest` (T05), CLI synth | Good |
| AC8: config-driven values, no literals typed | `SchemaTest.test_a_vpc_cidr_that_is_not_a_network_is_refused`, `SchemaTest.test_subnets_that_do_not_fit_the_vpc_are_refused`, `check_literals` tool suite, render tests | Good |
| Phase 8 follow-ups: IR07 CIDR validation | `SchemaTest` two tests above | Good |
| Cost model: flow-log line | `CostModelTest`, `RateCardTest`, updated `prices.py` | Good |

---

## Gaps

### T6-T01 — No test asserts the `PlatformBuckets` statement uses least-privilege actions (Medium)

- **Why it matters**: The endpoint policy currently grants `s3:*` on platform buckets. `S3EndpointTest.test_platform_buckets_by_exact_name_and_owned_by_this_account` asserts this is the action, so a future narrowing would fail the test rather than be enforced by it.
- **Suggested test/fix**: If IR02 is accepted, change the action list to the minimum required (e.g., `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`, `s3:ListBucket`) and update the test to assert that exact set. Add a negative fixture that contains `s3:*` and fails.
- **Evidence**: `infra/platform/cdk/stacks/network.py:47-52`; `infra/platform/cdk/tests/test_t06_network.py:133-143`.

### T6-T02 — No test asserts the flow-log log group survives stack replacement (Low)

- **Why it matters**: The log group uses `RemovalPolicy.DESTROY`. The Phase 8 review (IR03) recommends `RETAIN` for security evidence, but no test checks the removal policy.
- **Suggested test/fix**: Add a test in `FlowLogAndDefaultGroupTest` that the `AWS::Logs::LogGroup` resource carries `DeletionPolicy: Retain` (or `DeletionPolicy: Delete` while the current code stands). If the policy is changed, the test will enforce it.
- **Evidence**: `infra/platform/cdk/stacks/network.py:37`; `infra/platform/cdk/tests/test_t06_network.py:178-194`.

### T6-T03 — No test covers the default-SG cleanup Lambda replacement risk (Low)

- **Why it matters**: The Lambda asset hash can change with `aws-cdk-lib` upgrades, causing unexpected replacement. The test suite only checks that the custom resource exists.
- **Suggested test/fix**: Add a test that records the expected Lambda asset hash or S3 key for `aws-cdk-lib 2.279.0` and fails if it changes, so an upgrade cannot silently replace the default-group cleanup.
- **Evidence**: `infra/platform/cdk/stacks/network.py:35`; `infra/platform/cdk/tests/test_t06_network.py:190-194`.

### T6-T04 — No test documents or enforces the cross-stack export contract (Low)

- **Why it matters**: `NetworkExposesTest` asserts that the network stack currently has no exports. This will break as soon as the cluster stack references `vpc`, `subnets` or `node_sg`.
- **Suggested test/fix**: Remove the empty-export assertion from T06 and add a T09 test that asserts the expected exports are created and imported by the cluster stack.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:196-202`.

### T6-T05 — `VpcTest.test_no_nat_no_private_subnet_no_interface_endpoint` only checks prod (Low)

- **Why it matters**: The test is environment-specific (NAT count should be zero in every environment). Running it only on prod leaves a small window for an environment-specific regression.
- **Suggested test/fix**: Loop over `harness.ENVS` in this test, as `test_one_public_subnet_per_az_with_the_config_cidrs` already does.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:45-50`.

### T6-T06 — No negative test for an invalid `s3_endpoint_aws_buckets` entry (Low)

- **Why it matters**: The schema pattern requires a `{region}` placeholder, but there is no test that a malformed or wildcard entry is refused at render time.
- **Suggested test/fix**: Add a `SchemaTest` case that sets `network.s3_endpoint_aws_buckets` to `["*"]` or a name without `{region}` and asserts `render.load`/`render.render` fails.
- **Evidence**: `infra/platform/config/schema.json:618-626`; `infra/platform/tools/tests/test_t02_tools.py:59-134`.

### T6-T07 — No test checks the flow-log IAM role's trust policy (Low)

- **Why it matters**: The flow log creates an `AWS::IAM::Role`. If its trust policy is wrong, flow logs will not be delivered. Today this is only validated by cdk-nag passing.
- **Suggested test/fix**: Add a test that the flow-log role trusts `vpc-flow-logs.amazonaws.com` and has write permissions to the log group.
- **Evidence**: `infra/platform/cdk/stacks/network.py:41-42`; `infra/platform/cdk/tests/test_t06_network.py:182-188`.

### T6-T08 — No test asserts the CloudWatch flow-log cost line appears in the rendered table (Low)

- **Why it matters**: The cost model now includes a "CloudWatch Logs (REJECT flow logs)" line, but no test explicitly checks its presence or amount.
- **Suggested test/fix**: Add a `CostModelTest` assertion that the line exists, that its basis is "estimate", and that the amount matches the expected `flow_log_gb_per_month × vended_log_rate + storage_rate`.
- **Evidence**: `infra/platform/tools/cost_model.py:139-144`; `infra/platform/tools/tests/test_prices_and_cost_model.py:125-250`.

### T6-T09 — No test exercises the endpoint policy allow/deny behavior (Info)

- **Why it matters**: The rendered policy is correct, but only a live AWS call can prove it allows the expected buckets and blocks others.
- **Suggested test/fix**: Add this to the task-11 live scan ([L]): from a node, `aws s3 cp` an object to/from an allowed platform bucket must succeed, and the same to a disallowed bucket must fail.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:115-165`; `.ai/prompts/infra/T06/artifacts/10-test-generation.md:32`.

### T6-T10 — No test checks that the default security group is actually empty after deploy (Info)

- **Why it matters**: The template contains a custom resource that strips rules at deploy time; the synthesized template does not show the resulting empty rule set.
- **Suggested test/fix**: Add to the task-11 live scan ([L]): query the VPC's default security group and assert it has no ingress or egress rules.
- **Evidence**: `infra/platform/cdk/tests/test_t06_network.py:190-194`; `.ai/prompts/infra/T06/artifacts/10-test-generation.md:32`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| `test_the_cluster_stack_gets_the_vpc_three_subnets_and_the_node_group` asserts empty exports | `test_t06_network.py:202` | Remove or make conditional (T6-T04) |
| `test_no_nat_no_private_subnet_no_interface_endpoint` only checks prod | `test_t06_network.py:45` | Loop over environments (T6-T05) |
| `S3EndpointTest` codifies `s3:*` on platform buckets | `test_t06_network.py:142` | Replace with least-privilege assertion if IR02 is fixed (T6-T01) |
| Live allow/deny and default-SG state are not unit-testable | task 11 [L] | Document in test manifest, already done |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1: VPC, public subnets, IGW, no NAT/private/interface endpoint | Yes | Both envs for subnets/CIDR; NAT check is prod-only (T6-T05) |
| AC2: public IPv4 on launch | Yes | Per subnet |
| AC3: node SG description, self-ingress, open egress | Yes | Description pinned |
| AC4: R14 across all stacks | Yes | Fixture ensures helper is non-vacuous |
| AC5: S3 gateway endpoint policy | Yes | Action set is overly broad; test codifies it (T6-T01) |
| AC6: default SG stripped | Yes | Live state verified at task 11 [L] |
| AC7: classification, cdk-nag clean, exports | Yes | No network exports until T09 |
| AC8: config-driven, no typed literals | Yes | CIDR/subnet validation added for IR07 |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the T06 boundary. The highest-value additions are:

- **T6-T01**: decide whether to narrow the S3 endpoint action list and update the test to enforce it.
- **T6-T02**: add a removal-policy assertion for the flow-log log group.
- **T6-T04**: remove the empty-export assertion before T09 references network attributes.

The live-only items (T6-T09, T6-T10) are correctly deferred to task 11 [L].
