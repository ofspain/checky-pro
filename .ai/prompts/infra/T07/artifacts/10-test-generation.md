# infra · T07 · Phase 10 — Test Manifest

Suites:
- `cdk/tests/test_t07_security.py`.
- `tools/tests/test_t02_tools.py`: the config ranges.
- `tools/tests/test_prices_and_cost_model.py`: rotation cost.
- T05's `StatefulTest` and `ClassifiedTest`, inherited.

| Test | Verifies |
|---|---|
| `KeysTest.test_three_keys_with_design_4c_spec_usage_rotation_and_alias` | AC1, AC2, AC4, D04–D05: spec, usage, rotation and its period, pending window, `Retain`/`Retain`, no multi-Region, aliases from the helper; both environments |
| `KeysTest.test_the_stack_has_termination_protection_and_only_keys_and_aliases` | AC4, L6 |
| `R16Test.test_each_restricted_key_is_usable_only_by_its_service` | AC3, R16 [S], D01–D02: for each R16 action, one allow on the account conditioned on the role's ARN, and the deny for everyone else; no grant, no data key without plaintext, no re-encrypt or encrypt to anyone; both environments |
| `R16Test.test_the_services_are_crypto_and_auth` | R16 names crypto and auth |
| `R16Test.test_the_check_passes_the_real_policy_and_finds_each_breach` | package.md §8, D07: a second role, `kms:*` for the account, a grant for the account, another service's role, and no deny are each found |
| `AdministrationTest` | AC6, D02, D08: `PutKeyPolicy` is kept; exactly the listed administration actions; none is a use action or a grant |
| `PlatformKeyTest` | AC5, D03, IR08: three statements; use only through EC2, S3 and SSM by this account; grants only for AWS resources |
| `LaterTasksTest` (2) | IR03, IR09 |
| `NamingTest` | D06 |
| `SchemaTest` key ranges and `key_users` | D04 |
| `CostModelTest` rotation | D09 |
| `StatefulTest` (T05) | R11: a key without `Retain`, or outside security and data, fails synth |
| CLI synth of both environments, with cdk-nag | AC7 |

**Each guard removed once:** S1–S14 (phase 6) and U1–U4 (phase 9), 18 rows, all killed, with clean controls.
- S9 was killed by CDK's own refusal to rotate an asymmetric key.
- S10 was killed by T05's `Stateful` aspect.

**Not testable before deploy (task 11, [L]):**
- A real `Sign` by crypto, and a refusal for another role.
- `aws:PrincipalArn` for an assumed-role session.
- An EBS attach under the grant condition.
- The break-glass drill.
