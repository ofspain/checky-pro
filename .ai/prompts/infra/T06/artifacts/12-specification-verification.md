# infra · T06 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Test fixes: commit 0d293dbb.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 least-privilege actions | **Rejected** | It restates IR02, rejected in phase 9 against frozen D02. The test pins `s3:*` on purpose, so that a change to the action set is a deliberate edit to the test |
| T02 log-group removal policy | **Accepted** | `test_the_log_group_goes_with_the_stack` pins `Delete` for both `DeletionPolicy` and `UpdateReplacePolicy` (D05; K1 killed) |
| T03 pin the Lambda's asset hash | **Rejected** | Measured in phase 9: an upgrade changes only the Lambda's `Code`, which updates in place, and an Update with the same group id does nothing. The real hazard, replacing the custom resource, is now blocked by the guard. A hash pin would fail on every library upgrade and protect nothing |
| T04 empty-exports assertion | **Already fixed** | Kimi reviewed a stale copy: the assertion was removed in phase 9 (IR06, e4d976c7) |
| T05 no-NAT check only for prod | **Accepted** | It loops over both environments (K2, a rehearsal-only NAT, killed) |
| T06 a malformed AWS bucket entry | **Accepted** | `test_an_aws_bucket_must_be_a_regional_name`: `*`, a wildcard region, and a name without a region are all refused (K3 killed) |
| T07 the flow-log role's trust | **Accepted** | `test_the_delivery_role_is_trusted_by_flow_logs_and_writes_only_that_group` checks the trust and the write scope (K5, a role trusted by EC2 instead, killed) |
| T08 the flow-log cost line | **Accepted** | `test_flow_logs_are_ingestion_plus_storage_for_the_config_retention`: it is computed from the card's two rates and the config retention, with basis `estimate` (K4, storage dropped, killed) |
| T09, T10 live behaviour | **Deferred to task 11 [L]** | Both are in `cdk/README.md` ("Proven only at task 11") |

**Mutation K1–K5:** all killed, each by its own case, with clean controls.

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| Task 6: VPC over three AZs, public subnets only, no NAT | Yes | `stacks/network.py` `ec2.Vpc`; `network.vpc_cidr` and `subnet_prefix` | VpcTest |
| S3 gateway endpoint (R48 v0.3.6) | Yes | the two statements; `stacks/naming.py`; `network.s3_endpoint_aws_buckets` | S3EndpointTest, NamingTest, SchemaTest |
| Node security group, intra-group only (L5) | Yes | `node_sg`; `NODE_SG_DESCRIPTION` | NodeSecurityGroupTest |
| R14 in every stack | Yes | `harness.internet_ingress` | R14Test; cdk-nag EC23 also refuses it (N3) |
| Never edit an SG description (agents.md) | Yes | the pinned text | `test_the_description_is_the_pinned_text` |
| Default security group allows nothing | Yes (in the template) | `restrict_default_security_group`; guarded | FlowLogAndDefaultGroupTest; live check at task 11 |
| Every type classified (T05 §8) | Yes | `replacement_guard.py` | ClassifiedTest |
| Cost within the ceiling (R51) | Yes | flow-log line; total 240.28 | CostModelTest |

## Principal-engineer answers

1. **Complete?** Yes.
2. **Every acceptance criterion?** AC1–AC8 are met in the template. AC5's account condition and AC6's empty
   default group are proven only on AWS, at task 11.
3. **LOCKED decisions?** None violated. R48 was amended by the owner (v0.3.6) before it was implemented.
4. **Remaining risks:**
   - The `s3:ResourceAccount` condition is unexercised (SR1, IR01).
   - The node OS's package bucket, if it has one, still has to be added (SR2; the task that chooses the OS).
   - A logical-id rename of a guarded resource shows as a removal plus an addition (FU-T05-1, the owner's).
