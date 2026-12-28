# infra · T07 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T07 — Security stack |
| **Reviewed** | `.ai/prompts/infra/T07/artifacts/10-test-generation.md`, `infra/platform/cdk/tests/test_t07_security.py`, `infra/platform/cdk/stacks/security.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/tools/tests/test_prices_and_cost_model.py` |
| **Date** | 2026-12-28 |

Review of the T07 test suite against the frozen acceptance criteria and the Phase 8 independent review follow-ups. No code changes proposed. The full test suite was run before writing this review and passed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: three keys with design §4c spec/usage/alias | `KeysTest.test_three_keys_with_design_4c_spec_usage_rotation_and_alias` | Good |
| AC2: rotation on symmetric keys, none on attestation | `KeysTest` (checks `EnableKeyRotation` and `RotationPeriodInDays`) | Good |
| AC3: R16 [S] — restricted keys usable only by crypto/auth | `R16Test` (3 tests) | Good |
| AC4: `Retain`/`Retain` and termination protection | `KeysTest`, `StatefulTest` (T05), `test_the_stack_has_termination_protection...` | Good |
| AC5: platform key through EC2/S3/SSM by this account | `PlatformKeyTest` | Good |
| AC6: key administration without use/grant | `AdministrationTest` | Good |
| AC7: cdk-nag clean, classification | `CLI synth`, `ClassifiedTest` (T05) | Good |
| Phase 8 follow-ups: IR03 attribute exposure, IR09 key update in place, IR08 `GrantIsForAWSResource` | `LaterTasksTest` (2 tests), `PlatformKeyTest` | Good |
| D04: config ranges | `SchemaTest.test_key_settings_stay_inside_what_kms_allows`, `test_key_users_name_exactly_the_two_restricted_keys` | Good |
| D09: rotation cost | `CostModelTest.test_each_rotated_key_adds_a_key_month_for_its_first_two_rotations_only` | Good |

---

## Gaps

### T7-T01 — `AdministrationTest` still uses substring matching (Low)

- **Why it matters**: The test asserts no admin action contains substrings like "Sign", "Decrypt", etc. It could false-negative if AWS ever releases an administrative action whose name contains one of those strings.
- **Suggested test/fix**: Add an exact two-way check: assert `sorted(admin["Action"]) == sorted(security.ADMINISTRATION)`. The existing test already does one direction; this makes it a strict equality.
- **Evidence**: `infra/platform/cdk/tests/test_t07_security.py:176-178`.

### T7-T02 — `LaterTasksTest` does not verify a key-policy change updates in place (Low)

- **Why it matters**: The README says key-policy changes update in place, but only rotation/pending-window changes are tested. A regression that caused a policy change to replace the key would only be caught at deploy time.
- **Suggested test/fix**: Extend `LaterTasksTest.test_changing_rotation_or_the_pending_window_keeps_every_key` to also mutate a policy-related input (e.g., change `key_users.mfa-kek`) and assert the key logical ids and non-replacing properties stay the same.
- **Evidence**: `infra/platform/cdk/tests/test_t07_security.py:211-227`; `infra/platform/cdk/README.md:90-92`.

### T7-T03 — No test enforces that workload-role ARNs have no path (Low)

- **Why it matters**: The README contract says task 9 must create roles with no path. A path would change the ARN and break R16. There is no unit test pinning this.
- **Suggested test/fix**: Add a `NamingTest` case that asserts `naming.role_arn(c, "crypto")` equals `arn:<partition>:iam::<account>:role/<project>-<env>-crypto` with no extra `/` segments after `role/`.
- **Evidence**: `infra/platform/cdk/stacks/naming.py:37-38`; `infra/platform/cdk/README.md:78-79`.

### T7-T04 — No test verifies the break-glass procedure (Info)

- **Why it matters**: The README documents a break-glass `aws kms put-key-policy` command. It is not exercised by the unit-test suite.
- **Suggested test/fix**: Include the break-glass drill in task 11's live checklist ([L]): intentionally put a bad policy, restore the committed one, and confirm administration works.
- **Evidence**: `infra/platform/cdk/README.md:82-86`; `.ai/prompts/infra/T07/artifacts/10-test-generation.md:30`.

### T7-T05 — No test verifies `aws:PrincipalArn` for an assumed-role session (Info)

- **Why it matters**: The R16 policy design depends on `aws:PrincipalArn` evaluating to the role ARN when a role is assumed. The unit tests only inspect the rendered policy.
- **Suggested test/fix**: Include in task 11's live scan ([L]): assume the crypto role and call `kms:Sign`; assume a different role and confirm `AccessDenied`.
- **Evidence**: `infra/platform/cdk/stacks/security.py:50-56`; `.ai/prompts/infra/T07/artifacts/10-test-generation.md:31`.

### T7-T06 — No negative test for changing a key's spec or usage (Info)

- **Why it matters**: The README says changing `KeySpec`, `KeyUsage`, `MultiRegion` or `Origin` forces replacement and should be avoided. A test would make this guidance enforceable.
- **Suggested test/fix**: Add a test that synthesizes with a different `KeySpec` and asserts the key logical id changes or that the template carries a replacement marker. This can be done by comparing two synthesized templates.
- **Evidence**: `infra/platform/cdk/README.md:91-92`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| Substring matching in `AdministrationTest` | `test_t07_security.py:176` | Add exact equality (T7-T01) |
| `FlagsTest` depends on Node | `test_t05_app.py:107` | Skipped cleanly when unavailable |
| Live R16/assumed-role and break-glass not unit-testable | task 11 [L] | Documented in test manifest |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1: three keys, spec, usage, alias | Yes | Both environments |
| AC2: rotation on symmetric keys | Yes | Attestation explicitly non-rotating |
| AC3: R16 [S] | Yes | Multiple breach fixtures |
| AC4: Retain and termination protection | Yes | Stateful guard backs it |
| AC5: platform key through services | Yes | `GrantIsForAWSResource` added (IR08) |
| AC6: administration without lockout | Yes | `PutKeyPolicy` kept |
| AC7: cdk-nag clean, classification | Yes | No findings |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the T07 boundary and resolves the main Phase 8 findings (IR03, IR08, IR09, D09). The highest-value additions are:

- **T7-T01**: replace the substring check in `AdministrationTest` with exact equality.
- **T7-T02**: extend `LaterTasksTest` to cover key-policy updates, not only rotation/pending-window changes.

The live-only items (T7-T04, T7-T05) are correctly deferred to task 11 [L].
