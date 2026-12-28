# infra · T06 · Phase 9 — Review Resolution

Every finding was checked against the source before it was decided. Fixes: commit e4d976c7.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Medium | True (it is SR1) | **Defer to task 11 [L]** | Only a deployed endpoint can prove it. It is in `cdk/README.md` ("Proven only at task 11"). Task 11's live scan (R46) includes it: from a node, reading a bucket of another account through the endpoint must be refused |
| IR02 | Medium | Partly true | **Reject** | D02 (frozen, from R48 as the owner amended it) fixes the action at `s3:*`. An endpoint policy is a ceiling, not a grant: every call still needs the caller's IAM permission, and task 8's bucket policies and Block Public Access limit what is done to each bucket. "Any code in the VPC can do anything" holds only for a caller that already has the account's credentials. A list of actions written now would guess at what tasks 8, 18 and 20 need (CloudNativePG's backups use multipart uploads and versions), and a wrong guess fails at runtime with an opaque 403 |
| IR03 | Low | True as described | **Reject** | D05 (frozen): the log group holds REJECT flow logs for 14 days and is not evidence that must survive. R15's evidence is the live port scan (task 11), not flow logs. A retained group would outlive every stack delete and keep charging for storage |
| IR04 | Low | **False as stated; a different hazard is real** | **Fix (different change)** | Measured from CDK's handler (`custom-resource-handlers/dist/aws-ec2/restrict-default-security-group-handler/index.js`, aws-cdk-lib 2.279.0). A library upgrade changes only the Lambda's `Code`, which updates in place. An Update with the same group id does nothing, so no window opens. But **Delete authorizes the default rules again**. A replacement creates the new resource and then deletes the old one, which leaves the default group open. `Custom::VpcRestrictDefaultSG` moves from `UNGUARDED` to `GUARDED`, with that reason in a comment. A rename of its logical id shows as a removal plus an addition, which is FU-T05-1 (the owner's) |
| IR05 | Low | Mostly false | **Partly accept** | The two-step rule for removing an export is already in `cdk/README.md` (T05, cited by D06). Added a network-stack section to `cdk/README.md`: what the stack gives the cluster stack, the fixed description, the endpoint lists, and what is proven only at task 11. Task 9's export test is task 9's |
| IR06 | Low | True | **Accept** | The empty-exports assertion is removed. T05's `ExportsTest` owns the exports file against the synth |
| IR07 | Low | **Partly true** | **Accept** | Measured: `10.999.0.0/16` was already refused, but as an `ipaddress` traceback from render, not as a config error. The pattern now allows only octets 0–255, and render turns any unparsable CIDR into a `RenderError`. Two tests: a non-network CIDR, and subnets that do not fit |
| IR08 | Info | True, but harmless | **Reject** | Mapping the day count to `logs.RetentionDays` names would need a recited table, and recited tables have been wrong four times in this pipeline. `FlowLogAndDefaultGroupTest` pins the rendered `RetentionInDays` to the config value (mutation N9), so any L2 change shows up there |
| IR09 | Info | True (same as IR01) | **Defer to task 11 [L]** | Covered with IR01 |

## Mutation (new checks)

| Row | Mutant | Killed by |
|---|---|---|
| P1 | the old `vpc_cidr` pattern | `SchemaTest.test_a_vpc_cidr_that_is_not_a_network_is_refused` |
| P2 | the subnet-fit rule disabled | `SchemaTest.test_subnets_that_do_not_fit_the_vpc_are_refused` |
| P3 | `Custom::VpcRestrictDefaultSG` dropped from `GUARDED` | `ClassifiedTest.test_every_synthesized_type_is_guarded_or_has_a_reason` |

All rows had clean controls. **P3 limit:** it catches the type being unclassified, not the type being moved to
`UNGUARDED`. That choice is a judgement, and it is recorded in the comment beside the entry.

**Suites:** 115 tool tests pass and 9 are skipped; the 69 cdk tests pass. Render and check_literals are both 0.
