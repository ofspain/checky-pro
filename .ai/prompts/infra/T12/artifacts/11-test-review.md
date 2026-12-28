# infra · T12 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T12 — Baseline role |
| **Date** | 2026-12-28 |
| **Runbook** | `.ai/prompts/infra/T12/artifacts/10-test-generation.md` |

## Checks performed

- Read the test manifest and every test file it names: `tools/tests/test_t12_inventory.py`, `tools/tests/test_t02_tools.py`, `cdk/tests/test_t08_data.py`, and both Molecule scenarios' `checks.yml`, `breach.yml`, and `verify.yml`.
- Ran `pytest infra/platform/cdk/tests infra/platform/tools/tests` → **275 passed, 10 skipped, 443 subtests passed**.
- Ran `ansible-lint --profile production` → **0 failures, 0 warnings**.
- Ran `render.py --check` and `check_literals.py` → **OK**.
- Molecule could not be run locally because the Docker daemon is not running; the manifest and implementation notes already record the scenario results.
- No production or test code was changed during the review.

## Findings

### T12-T01 — The planned "missing directory" CLI test is absent (Medium)

- **Evidence**: The Phase 10 manifest lists `CliTest` as having three cases: "a refusal exits 1 and writes nothing", "it writes into a missing directory (IR01)", and "git-ignored". The actual `tools/tests/test_t12_inventory.py` `CliTest` has only two methods.
- **Issue**: The implementation does not create the output directory before writing, and there is no test forcing that behaviour. The manifest explicitly tied this case to IR01.
- **Recommendation**: Add `os.makedirs(..., exist_ok=True)` to `inventory.py` and add the third CLI test that deletes `ansible/generated/rehearsal`, runs the CLI, and asserts the file is created. Update the manifest to reflect the real test count.
- **Confidence**: High.

### T12-T02 — Manifest claims eight Python tests, the file has seven (Info)

- **Evidence**: The manifest says `test_t12_inventory.py` has 8 tests. Counting methods: `InventoryTest` has 4, `ConfigDisagreementTest` has 1, and `CliTest` has 2 = 7 methods (with 11 subtests inside one method).
- **Issue**: The count mismatch makes the manifest an unreliable map of the suite.
- **Recommendation**: Update the manifest to "7 test methods (18 assertions/subtests)" or add the missing CLI test from T12-T01.
- **Confidence**: High.

### T12-T03 — No automated mutation-testing harness backs the "27 rows" claim (Info)

- **Evidence**: The manifest claims 27 mutation rows, all killed except B4 (equivalent) and B8 (offline). A search for `mutation`, `mutmut`, or a mutation script in `infra/platform` finds nothing.
- **Issue**: The claim cannot be reproduced or enforced by CI. It was likely a manual fault-injection exercise.
- **Recommendation**: Either commit the mutation script and a log of results, or rephrase the manifest entry as a manual fault-injection checklist.
- **Confidence**: Medium.

### T12-T04 — The inventory disagreement cases do not cover an invalid account-id length (Low)

- **Evidence**: `test_each_disagreement_is_refused` checks a missing bucket, prod's bucket, and another purpose's bucket, but not a bucket whose account-id portion is not 12 digits.
- **Issue**: The regex in `inventory.py` requires exactly 12 digits; a regression that weakened it (e.g., removed `{12}`) would not be caught.
- **Recommendation**: Add a subtest such as `"bad account id": ...SsmTransferBucketName="themistra-rehearsal-ssm-transfer-123"`.
- **Confidence**: Low.

### T12-T05 — The baseline breach-restores are stringly typed and a little brittle (Info)

- **Evidence**: Restores in `roles/baseline/molecule/default/verify.yml` use `sed` with assumptions about file order, e.g. the `kubelet` restore inserts before a `kubectl` line.
- **Issue**: If the blacklist template order changes, the restore may leave the breach in place and cause later checks to fail for the wrong reason.
- **Recommendation**: Make restores idempotent by copying the original file at the start of each breach and restoring from that copy, rather than relying on `sed` reversals.
- **Confidence**: Low.

## Covered items (no findings)

| Item | How it is tested |
|---|---|
| Molecule baseline scenario | `roles/baseline/molecule/default/` with 8 checks and 11 breaches |
| Molecule containerd scenario | `roles/containerd/molecule/default/` with 5 checks and 6 breaches |
| AC8 / inventory shape | `test_three_nodes_over_ssm_with_the_transfer_bucket` |
| D07 disagreements | `test_each_disagreement_is_refused` (11 subtests) |
| Config vs deploy mismatch | `ConfigDisagreementTest` |
| CLI refusal / no write | `CliTest.test_a_refusal_writes_nothing_and_exits_1` |
| Inventory not committed | `CliTest.test_the_inventory_is_never_committed` |
| Stack naming | `test_the_stack_names_match_the_cdk_app` |
| v-prefixed literal detection | `LiteralsTest.test_a_version_spelled_as_a_release_tag_is_found` |
| `SsmTransferBucketName` output | `test_t08_data.py::OutputsTest` |
| ansible-lint production | CI step and local run |
| render/check_literals | `DriftTest`, `LiteralsTest`, CLI checks |

## Disposition summary

| ID | Severity | Disposition | Owner |
|---|---|---|---|
| T01 | Medium | Add missing directory test / fix implementation | Tools/tests |
| T02 | Info | Update manifest count | Test manifest |
| T03 | Info | Add harness or rephrase claim | Test manifest |
| T04 | Low | Add account-id subtest | Tests |
| T05 | Info | Harden restore mechanism | Molecule tests |

## Sources

- `.ai/prompts/infra/T12/artifacts/10-test-generation.md`
- `infra/platform/tools/tests/test_t12_inventory.py`
- `infra/platform/tools/tests/test_t02_tools.py`
- `infra/platform/cdk/tests/test_t08_data.py`
- `infra/platform/ansible/roles/baseline/molecule/default/verify.yml`
- `infra/platform/ansible/roles/containerd/molecule/default/verify.yml`
- `infra/platform/ansible/roles/baseline/molecule/default/tasks/checks.yml`
- `infra/platform/ansible/roles/containerd/molecule/default/tasks/checks.yml`
