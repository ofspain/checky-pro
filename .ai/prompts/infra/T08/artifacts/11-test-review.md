# infra · T08 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T08 — Data stack |
| **Reviewed** | `.ai/prompts/infra/T08/artifacts/10-test-generation.md`, `infra/platform/cdk/tests/test_t08_data.py`, `infra/platform/tools/tests/test_t02_tools.py`, `infra/platform/cdk/stacks/data.py`, `infra/platform/cdk/stacks/naming.py`, `infra/platform/cdk/tests/test_t05_app.py` |
| **Date** | 2026-12-28 |

Review of the T08 test suite against the frozen acceptance criteria and the Phase 8 independent review follow-ups. No code changes proposed. The full test suite was run before writing this review and passed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: seven buckets with R48 names, `Retain`/`Retain` | `BucketsTest.test_exactly_the_config_buckets_by_their_r48_names` | Good |
| R11 stateful resources | `StatefulTest` (T05), deletion/update policies in `BucketsTest` | Good |
| R13: encryption at rest | `BucketsTest.test_every_bucket_is_encrypted...` | Good |
| D07/L8: OIDC bucket the only public one, two objects only | `BucketsTest.test_only_the_oidc_bucket_may_have_a_public_policy...`, `test_the_oidc_bucket_shows_exactly_its_two_documents` | Good |
| D03: TLS-only on every bucket | `BucketsTest.test_every_bucket_refuses_plain_http` | Good |
| R12/Q5: Object Lock mode/period per env, versioning, Glacier IR | `ObjectLockTest` (2 tests) | Good |
| R12/R16: one writer, no delete/bypass | `R12R16Test` (4 tests) | Good |
| D01/D04: ECR repos, immutable releases, cosign exclusion, lifecycle | `EcrTest` (4 tests) | Good |
| AC5/D02/D06/D09: GitHub OIDC provider and image-push role | `PushRoleTest` (3 tests) | Good |
| D08: plain outputs for task 11 | `OutputsTest` | Good |
| D05: no SES until Q6 | `NoSesYetTest` | Good |
| Later-task interface | `LaterTasksTest` | Good |
| D10: Object Lock schema constraints | `SchemaTest` Object Lock (3 tests in `test_t02_tools.py`) | Good |
| D06: replacement-guard classification | `ClassifiedTest` (T05) | Good |
| AC7: cdk-nag clean | CLI synth in harness | Good |
| Phase 8 follow-ups | IR03 noncurrent transitions, IR04 export-by-name, IR02 operator pinned | Resolved |

---

## Gaps

### T8-T01 — No test asserts the OIDC provider's `ThumbprintList` (Medium)

- **Why it matters**: The provider is synthesized without a `ThumbprintList`, relying on CloudFormation/IAM to auto-fetch the top intermediate CA thumbprint. The suite neither pins the intended list nor documents the decision. A future CA rotation or AWS behavior change could break image pushes or silently change the provider.
- **Suggested test/fix**: Once the implementation decides whether to pin or auto-fetch, add an assertion in `PushRoleTest.test_trusted_only_by_main_of_the_config_repository` that checks `provider["Properties"]["ThumbprintList"]` (or its deliberate absence) and a render/config value that carries the thumbprints.
- **Evidence**: `infra/platform/cdk/stacks/data.py:127-128`; `infra/platform/cdk/tests/test_t08_data.py:268-285`; `.ai/prompts/infra/T08/artifacts/08-independent-review.md` IR01.

### T8-T02 — No negative test for the push-role trust policy (Low)

- **Why it matters**: The test checks the exact `StringEquals` condition for the configured repo/branch, but does not verify that a different `sub` or `aud` would be rejected. A regression that accidentally widened the condition (e.g., to `StringLike` with a wildcard) would only be caught at deploy time.
- **Suggested test/fix**: Add a `PushRoleTest` case that parses the trust-policy condition and asserts `sub` is an exact `repo:<owner>/<repo>:ref:refs/heads/<branch>` and uses `StringEquals`, not `StringLike` or `StringEqualsIfExists`.
- **Evidence**: `infra/platform/cdk/tests/test_t08_data.py:279-285`.

### T8-T03 — No test asserts the data stack has termination protection (Low)

- **Why it matters**: `DataStack.TERMINATION_PROTECTION = True` is a LOCKED decision (L6), but the suite only asserts it indirectly through the inherited `Stateful` aspect. A regression that removed the attribute would not be caught by the current tests.
- **Suggested test/fix**: Add a `StatefulTest`-style assertion, or a `DataStackTest` that checks `harness.stacks("prod")["data"].termination_protection is True`.
- **Evidence**: `infra/platform/cdk/stacks/data.py:37`.

### T8-T04 — The existing-provider path is only tested for production (Low)

- **Why it matters**: `test_an_existing_provider_is_used_by_its_fixed_arn_not_created` builds a fixture app for `prod`. The config value `github.oidc_provider_exists` is the same in `rehearsal`, but the test does not prove the path works for both environments.
- **Suggested test/fix**: Loop `harness.ENVS` in the existing-provider test, as the trust-policy test already does.
- **Evidence**: `infra/platform/cdk/tests/test_t08_data.py:297-309`.

### T8-T05 — No test verifies the public bucket is not versioned (Info)

- **Why it matters**: `ObjectLockTest` asserts non-locked buckets have no `ObjectLockEnabled`, but does not assert they have no `VersioningConfiguration`. A future change that accidentally enabled versioning on the public bucket would not be caught.
- **Suggested test/fix**: In `BucketsTest`, assert `VersioningConfiguration` is absent for the OIDC bucket.
- **Evidence**: `infra/platform/cdk/tests/test_t08_data.py:158-170`.

### T8-T06 — No test verifies the locked-bucket `R12_DENIED` list stays in sync with the implementation (Info)

- **Why it matters**: The test hard-codes its own `R12_DENIED` list for safety. If the implementation adds or removes an action, the test and code could drift.
- **Suggested test/fix**: Add a light coupling test that imports `data_stack.LOCK_DENIED` and asserts the test's list is a sorted superset (or exact match) of the implementation's list, with a clear comment explaining the choice.
- **Evidence**: `infra/platform/cdk/stacks/data.py:25-26`; `infra/platform/cdk/tests/test_t08_data.py:22-23`.

### T8-T07 — No test exercises the teardown path for rehearsal (Info)

- **Why it matters**: The README documents that an admin must delete the bucket policy, wait out governance, empty the bucket and delete it. No unit test can exercise AWS, but there is no checklist item for this in the test manifest's `[L]` list.
- **Suggested test/fix**: Add a task-11 [L] item: in rehearsal, remove the bucket policy, confirm governance retention expires after one day, empty the bucket and delete it.
- **Evidence**: `infra/platform/cdk/README.md:116-117`; `.ai/prompts/infra/T08/artifacts/10-test-generation.md:27-31`.

---

## False positives / flakiness summary

| Risk | Location | Mitigation |
|---|---|---|
| OIDC `ThumbprintList` depends on AWS auto-fetch | `stacks/data.py:127-128` | Document and test once decided (T8-T01) |
| `aws:PrincipalArn` assumed-role matching | `R12R16Test.test_each_locked_bucket_has_one_writer...` | Deferred to task 11 [L] |
| Account-level S3 Block Public Access | OIDC bucket policy | Deferred to task 11 read-only check [L] |
| ECR referrers/cosign expiry | `EcrTest` | Deferred to T4's first main publish [L] |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1: buckets, names, public/encrypted settings | Yes | Both environments |
| AC2: receipts/observations Object Lock | Yes | Mode and period pinned per env |
| AC3: bucket policies deny deletes/bypass and limit writers | Yes | Breach fixtures kill regressions |
| AC4: ECR repos, lifecycle, image-push role | Yes | T4's list, immutable releases, role trust |
| AC5: GitHub OIDC provider/role | Yes | Existing-provider path covered |
| AC6: SES identity deferred | Yes | `NoSesYetTest` asserts absence |
| AC7: cdk-nag clean, exports recorded | Yes | Inherited tests |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the T08 boundary and resolves the main Phase 8 findings (IR02, IR03, IR04). The highest-value additions before task 11 are:

- **T8-T01**: pin or explicitly assert the OIDC provider's `ThumbprintList`.
- **T8-T02**: add a negative test for the push-role trust policy.
- **T8-T03**: assert termination protection on the data stack.

The live-only items (assumed-role `PrincipalArn`, account Block Public Access, cosign in ECR, rehearsal teardown) are correctly deferred to task 11 [L] or T4's first publish.
