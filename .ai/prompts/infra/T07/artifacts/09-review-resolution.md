# infra · T07 · Phase 9 — Review Resolution

Every finding was checked against the source. Fixes: commit 9b65201f.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Medium | True (SR3) | **Defer to task 11 [L]** | Only a real session can prove it. It is first in `cdk/README.md`'s task-11 list |
| IR02 | Low | True, and intended | **Reject** | Frozen D04 derives aliases by convention, so there is no template to mistype. `cdk/README.md` says so ("Aliases are `naming.key_alias()`"), and `KeysTest` already asserts the aliases equal the helper's output |
| IR03 | Low | True | **Accept** | `LaterTasksTest.test_the_stack_gives_tasks_8_to_10_the_three_keys_by_name` (U3 killed) |
| IR04 | Low | **False** | **Reject** | `AdministrationTest` already does both directions: `assertEqual(sorted(admin["Action"]), sorted(security.ADMINISTRATION))`, then the substring check over the constant. A new AWS action reaches the template only by being added to the list |
| IR05 | Low | True | **Accept as a handoff; option (b) rejected** | Any statement in the platform key's policy is part of the security stack's template, whichever file writes it. A method that the ops stack calls would hide a security-stack change in another file, and would invite a reference back up the stack order. If task 10 encrypts the trail with this key, it edits `stacks/security.py` and its tests (README) |
| IR06 | Low | **False** | **Reject** | `CostModelTest.test_each_rotated_key_adds_a_key_month_for_its_first_two_rotations_only` checks months 0, 12, 13, 25 and 122 against the rates (S13 killed in phase 6) |
| IR07 | Low | True (SR4) | **Accept (documentation)** | README: the restricted keys refuse AWS services too |
| IR08 | Low | True (SR5) | **Accept** | `CreateGrant` moves to its own statement, `GrantsForAwsResources`, which adds `kms:GrantIsForAWSResource = true`. KMS's default key policy limits grants the same way (measured in phase 4). A condition applies to every action in its statement, hence the split. Live check that EBS attaches: task 11 [L] (U1, U2 killed) |
| IR09 | Info | True | **Accept** | `test_changing_rotation_or_the_pending_window_keeps_every_key` builds the stack with other settings. Every key keeps its logical id and its replacing properties, and the change lands (U4 killed) |
| IR10 | Info | True | **Defer to task 11 [L]** | A break-glass drill in rehearsal, in the README's task-11 list |

**Suites:** 81 cdk tests pass. The tool suite has 120 passed and 9 skipped. Render, check_literals and the CLI
synth of both environments are clean.
