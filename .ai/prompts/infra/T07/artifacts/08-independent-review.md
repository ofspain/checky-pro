# infra · T07 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | T07 — Security stack |
| **Reviewed** | `infra/platform/cdk/stacks/security.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/cdk/tests/test_t07_security.py`, `infra/platform/cdk/app.py`, `infra/platform/cdk/README.md`, `infra/platform/cdk/flags.py`, `infra/platform/config/{prod,rehearsal}.yaml`, `infra/platform/config/schema.json`, `infra/platform/tools/render.py`, `infra/platform/tools/cost_model.py`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/tools/tests/test_prices_and_cost_model.py`, `.ai/prompts/infra/T07/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/T07/artifacts/07-self-review.md` |
| **Date** | 2026-12-28 |

Fresh, adversarial review of the completed T07 implementation. No code changes proposed. The full test suite and a manual `cdk synth` were run before writing this review.

---

## Findings

### T7-IR01 — `aws:PrincipalArn` matching an assumed-role session is unproven against AWS (Medium)

- **Issue**: The restricted key policies use `Principal: arn:aws:iam::<account>:root` combined with `Condition: ArnEquals: aws:PrincipalArn: <role-arn>`. This pattern relies on `aws:PrincipalArn` evaluating to the role ARN (not the session ARN) when a role is assumed. If AWS evaluates it differently in this context, crypto/auth would be denied access to their own keys.
- **Evidence**: `infra/platform/cdk/stacks/security.py:50-56`; `.ai/prompts/infra/T07/artifacts/07-self-review.md` SR3.
- **Recommendation**: Include in the task-11 live scan an assumed-role test: assume the crypto workload role and call `kms:Sign`; assume a different role and confirm `AccessDenied`. Record the result.
- **Confidence**: High.

### T7-IR02 — Key aliases are hard-coded, not configurable from config (Low)

- **Issue**: The Phase 2 brief listed aliases as config inputs, but the implementation derives them from `naming.key_alias()` (`alias/<project>-<env>-<key>`). This is consistent and avoids literals, but changing an alias name now requires a code change rather than a config change.
- **Evidence**: `infra/platform/cdk/stacks/naming.py:41-44`; `infra/platform/cdk/stacks/security.py:86`; `infra/platform/config/{prod,rehearsal}.yaml` has no alias names.
- **Recommendation**: Either document that aliases are derived by convention and not configurable, or move the alias name patterns into config if the owner wants flexibility. Add a test that asserts the alias names match the naming helper output.
- **Confidence**: Low.

### T7-IR03 — No test asserts the stack exposes `keys` attributes for later tasks (Low)

- **Issue**: `SecurityStack.keys` is the interface for tasks 8–10, but the test suite only inspects the synthesized templates. A regression that removed the attribute would not be caught until a later task's test failed.
- **Evidence**: `infra/platform/cdk/stacks/security.py:79`; `infra/platform/cdk/tests/test_t07_security.py:86-108`.
- **Recommendation**: Add a test that calls `harness.stacks("prod")["security"].keys` and asserts it contains the three expected `kms.Key` instances keyed by `naming.KEYS`.
- **Confidence**: Low.

### T7-IR04 — `AdministrationTest` uses substring matching to detect use actions (Low)

- **Issue**: The test asserts no admin action contains substrings like "Sign", "Decrypt", "Encrypt", etc. This is effective today but could false-negative if AWS introduces an administrative action whose name contains one of those strings (e.g., a future `kms:ReconfigureEncryption` or similar).
- **Evidence**: `infra/platform/cdk/tests/test_t07_security.py:176-178`.
- **Recommendation**: Replace the substring check with an explicit allow-list comparison: assert the sorted admin actions equal the sorted `security.ADMINISTRATION` constant. The test already does the reverse; adding this direction makes it a two-way check.
- **Confidence**: Low.

### T7-IR05 — Adding CloudTrail to the platform key will require editing the security stack (Low)

- **Issue**: The README states "Task 10 adds CloudTrail" to the platform key's `kms:ViaService` list. CloudTrail is in the ops stack, which is last in `ORDER`. Modifying the platform key policy means task 10 edits `stacks/security.py`, a file owned by task 7.
- **Evidence**: `infra/platform/cdk/README.md:87-89`; `infra/platform/cdk/stacks/security.py:33-35`.
- **Recommendation**: Decide now whether task 10 will (a) edit `security.py` directly, or (b) expose a method such as `SecurityStack.allow_service("cloudtrail")` that the ops stack can call. Option (b) keeps each task in its own stack file and is easier to review.
- **Confidence**: Low.

### T7-IR06 — The cost-model rotation logic is not directly tested (Low)

- **Issue**: `cost_model.py` now counts the first two rotations of each rotated key as an extra key-month. The test suite checks the total but does not assert the rotation-count helper or the rotated-key cost line directly.
- **Evidence**: `infra/platform/tools/cost_model.py:44-47`, `137-140`; `infra/platform/tools/tests/test_prices_and_cost_model.py`.
- **Recommendation**: Add a `CostModelTest` case that sets a short rotation period and asserts the "KMS keys" line increases by the expected number of rotated key-months in the months where rotations occur.
- **Confidence**: Low.

### T7-IR07 — The `DenyOtherUse` statement denies AWS service principals too (Low)

- **Issue**: `DenyOtherUse` uses `Principal: {"AWS": "*"}` with `ArnNotEquals: aws:PrincipalArn`. An AWS service acting with its own service principal (not an IAM role ARN) would also be denied the restricted actions. The self-review notes this is acceptable today because no service needs these keys.
- **Evidence**: `infra/platform/cdk/stacks/security.py:55-56`; `.ai/prompts/infra/T07/artifacts/07-self-review.md` SR4.
- **Recommendation**: Document in `cdk/README.md` that restricted keys are never intended for AWS service integrations; if one is ever needed, the deny statement must be revisited.
- **Confidence**: Low.

### T7-IR08 — The platform key allows `kms:CreateGrant` without `kms:GrantIsForAWSResource` (Low)

- **Issue**: The platform key's `UseThroughServices` statement grants `kms:CreateGrant` to any caller that uses EC2, S3 or SSM on this account's behalf. The `kms:ViaService` condition limits it to those services, but it does not include the `kms:GrantIsForAWSResource` condition that AWS's own EBS key statement uses.
- **Evidence**: `infra/platform/cdk/stacks/security.py:34-35`, `64-68`; `.ai/prompts/infra/T07/artifacts/07-self-review.md` SR5.
- **Recommendation**: Measure whether adding `kms:GrantIsForAWSResource: true` breaks EBS/S3/SSM usage. If it does not, add it to reduce grant-abuse risk. If it does, document the deviation.
- **Confidence**: Low.

### T7-IR09 — No test verifies that key-policy changes do not replace the key (Info)

- **Issue**: The README explains that key-policy, rotation and pending-window changes update in place, but no test asserts this. A regression in CDK or the stack code that caused a key replacement would only be caught by the replacement guard at deploy time.
- **Evidence**: `infra/platform/cdk/README.md:90-92`.
- **Recommendation**: Add a unit test that synthesizes the stack, changes a rotation period, and asserts the diff contains no `replace` marker for the key. This can use a small `cdk diff` fixture or parse the synthesized templates before and after.
- **Confidence**: Low.

### T7-IR10 — No test exercises the break-glass procedure (Info)

- **Issue**: The README documents a break-glass `aws kms put-key-policy` command, but it is not exercised in tests.
- **Evidence**: `infra/platform/cdk/README.md:82-86`.
- **Recommendation**: Include a break-glass drill in task 11's live tests: intentionally put a bad policy, restore the committed one via the CLI, and confirm key administration works. This is [L].
- **Confidence**: Low.

---

## Verification run

| Check | Result |
|---|---|
| `python3 -m pytest infra/platform/cdk/tests infra/platform/tools/tests -q -p no:cacheprovider` | 198 passed, 10 skipped, 267 subtests passed in 24.03s |
| `cdk synth -c env=prod` | exit 0, no warnings or error annotations |
| `python3 infra/platform/tools/render.py --check` | 0 differences |
| `python3 infra/platform/tools/check_literals.py` | 0 literals |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The implementation is clean and matches the frozen brief. The most important residual risks are:

- **IR01**: the `aws:PrincipalArn` condition for assumed roles is unproven and must be validated at task 11.
- **IR05**: task 10 will need to edit the security stack unless an extension point is added now.
- **IR08**: the platform key's `CreateGrant` permission is broader than AWS's own EBS key example.

These are acceptable for the T07 boundary, but IR01 should be at the top of the task-11 live checklist.
