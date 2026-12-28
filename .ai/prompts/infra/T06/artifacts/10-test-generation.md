# infra · T06 · Phase 10 — Test Manifest

Suites:
- `cdk/tests/test_t06_network.py`: the network stack, and R14 over every stack.
- `cdk/tests/test_t05_app.py`: the classification and exports tests, which T06 extends.
- `tools/tests/test_t02_tools.py`: the config rules.
- `tools/tests/test_prices_and_cost_model.py`: the cost model.

| Test | Verifies |
|---|---|
| `VpcTest.test_one_public_subnet_per_az_with_the_config_cidrs` | AC1, AC2, AC8: the CIDRs derived from config, AZ order, `MapPublicIpOnLaunch`, the VPC CIDR; both environments |
| `VpcTest.test_the_two_environments_never_overlap` | D01 |
| `VpcTest.test_no_nat_no_private_subnet_no_interface_endpoint` | AC1 |
| `VpcTest.test_every_subnet_routes_the_internet_through_the_gateway` | AC1 |
| `NodeSecurityGroupTest` (3) | AC3, D08: the pinned description; the only ingress is from itself; egress open |
| `R14Test.test_no_stack_admits_the_internet` | AC4: every stack, both environments |
| `R14Test.test_the_check_finds_every_form_of_world_ingress` | D07: a fixture with an inline rule, a rule resource, IPv6 and an ACL entry; an egress ACL entry is not counted |
| `S3EndpointTest` (5) | AC5, D02: only two statements; platform buckets by exact name plus `s3:ResourceAccount`; AWS buckets read-only by regional name; no wildcard bucket; every route table |
| `NamingTest` (2) | D02: an unknown purpose is refused; regional templates |
| `FlowLogAndDefaultGroupTest` (2) | D03, AC6, D04 |
| `NetworkExposesTest` | D06 |
| `ClassifiedTest` (T05) | AC7, D05, and the IR04 fix |
| `ExportsTest` (T05) | AC7 (no network exports until task 9) |
| `SchemaTest.test_a_vpc_cidr_that_is_not_a_network_is_refused`, `…test_subnets_that_do_not_fit_the_vpc_are_refused` | AC8, IR07 |
| `check_literals` (tool suite) | AC8 |
| CLI synth of both environments, with cdk-nag | AC7: no findings, so no acknowledgements |

**Each guard removed once:** N1–N13 and N3b (phase 6), P1–P3 (phase 9): 17 rows, all killed, with clean
controls. N3 was killed by cdk-nag's EC23 failing synth; N3b acknowledged EC23 and was killed by `R14Test` in
both environments.

**Not testable before deploy (task 11, [L]):** IR01, IR09, and the default group's empty rule set on AWS.
