# infra · T04 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T04 — Images |
| **Reviewed** | `.ai/prompts/infra/T04/artifacts/10-test-generation.md`, `infra/platform/tools/tests/test_t04_images_workflow.py`, `.github/workflows/images.yml`, `infra/platform/tools/images_publish.sh`, `infra/platform/tools/images_dry_run.sh` |
| **Date** | 2026-12-27 |

Review of the T04 test suite against the frozen acceptance criteria. No code changes proposed. The non-dry-run tests and the workflow pin check were run before writing this review and passed.

---

## Coverage summary

| AC / Risk | Tests | Verdict |
|---|---|---|
| AC1: arm64 build, path triggers, push by digest | `test_triggers_watch_exactly_the_image_inputs`, `test_images_are_built_natively_for_arm64`, `test_publishing_waits_for_the_role_and_registry`, `test_digests_run_only_once_publishing_is_configured`, `test_digests_are_collected_into_one_file` | Good |
| AC2: keyless signing identity | `test_signing_identity_in_the_header_is_this_file_on_main` | Good (live half is [L]) |
| AC3: signed SBOM attestation | `DryRunTest` | Good (live half is [L]) |
| AC4: workflow commits nothing | `test_the_workflow_reads_but_never_writes_the_repository` | Good |
| AC5: action/tool pins and minimum permissions | `DockerfilePinsTest`, `test_cosign_and_syft_come_from_ci_versions`, `check_workflow_pins.py` | Good |
| AC6: frontend image tests run in workflow | `test_the_tested_frontend_image_is_the_one_published` | Good |
| AC7: every Dockerfile `FROM` pinned by digest | `DockerfilePinsTest.test_every_from_in_the_five_dockerfiles_is_pinned_by_digest` | Good |
| AC8: PRs build/test, never push/sign | `test_only_publish_may_mint_an_oidc_token_and_only_on_a_push_to_main`, `test_publishing_waits_for_the_role_and_registry` | Good |
| AC9: path filters cover every `COPY` source | `TargetsTest` (copy-source coverage, source-only changes, POM changes, tooling rebuilds, test-only inputs) | Good |
| AC10: `image-digests.json` uploaded | `test_digests_are_collected_into_one_file` | Good |
| AC11: dry run signs/attests/verifies and rejects unsigned/other key | `DryRunTest` | Good |
| Phase 8 follow-ups: duplicated steps, checkout token, timeouts, digests gating, syft socket | `test_build_and_publish_build_and_test_the_same_way`, `test_no_checkout_leaves_the_github_token_on_disk`, `test_every_job_has_a_timeout`, `test_digests_run_only_once_publishing_is_configured`, `test_syft_never_gets_the_docker_socket_and_scans_the_pushed_digest` | Good |

---

## Gaps

### T4-T01 — No test runs `check_workflow_pins.py` on `images.yml` from pytest (Low)

- **Why it matters**: The pin gate is enforced by the `config` job in `infra.yml`, not by a pytest. If the `config` job is changed to stop checking `images.yml`, the test suite would still pass while the workflow drifts to mutable pins.
- **Suggested test/fix**: Add a `PinCheckTest` that calls `check_workflow_pins.problems(WORKFLOW)` and asserts zero unpinned references. This mirrors the must-fail fixture in `infra.yml` and makes the suite self-contained.
- **Evidence**: `infra/platform/tools/check_workflow_pins.py`; `.github/workflows/infra.yml:34-35`.

### T4-T02 — No test verifies the content/schema of `image-digests.json` (Low)

- **Why it matters**: The `digests` job merges per-workload JSON files into `image-digests.json`. A bug in the inline Python (e.g., writing a list instead of a map) would only surface when T22 consumes the artifact.
- **Suggested test/fix**: Add a test that creates two sample per-workload JSON files in a temporary directory, runs the merge snippet, and asserts the output is a map keyed by workload with `repository`, `tag` and `digest` fields.
- **Evidence**: `.github/workflows/images.yml:220-231`.

### T4-T03 — `DryRunTest` only exercises one workload (Low)

- **Why it matters**: The dry run proves the publish chain for the workload it runs (default `frontend`). The service images use a different runtime base (`distroless`) and a Maven build stage; a bug specific to the Java path (e.g., syft scanning a distroless image, or the script failing on a non-frontend workload) would not be caught.
- **Suggested test/fix**: Parameterize `DryRunTest` over all five workloads, or run at least `frontend` and one Java workload (`auth`) in CI. The drill record already ran `auth`, so the test should match that.
- **Evidence**: `infra/platform/tools/tests/test_t04_images_workflow.py:225-232`; `infra/platform/drills/2026-12-27-t04-images-dry-run.md:12-13`.

### T4-T04 — No test verifies `workflow_dispatch` on `main` does not publish (Low)

- **Why it matters**: `test_only_publish_may_mint_an_oidc_token_and_only_on_a_push_to_main` checks that the publish job requires a push event, but it does not explicitly assert that `workflow_dispatch` is excluded. A regression that changed the condition to `github.ref == 'refs/heads/main'` would allow manual runs to publish.
- **Suggested test/fix**: Add an assertion that the publish job `if` condition contains `github.event_name == 'push'` and that `workflow_dispatch` is not treated as a push.
- **Evidence**: `.github/workflows/images.yml:135`; `test_t04_images_workflow.py:130-136`.

### T4-T05 — No test verifies the `targets` job handles a force-push or new branch (Low)

- **Why it matters**: The `targets` job falls back to `--all` when `github.event.before` is the zero sha. A test would catch a regression in that fallback logic.
- **Suggested test/fix**: Add a unit test for `images_targets.py` that calls `main(['--all'])` and asserts the matrix contains all five workloads.
- **Evidence**: `.github/workflows/images.yml:88-96`; `infra/platform/tools/images_targets.py:67-84`.

### T4-T06 — `test_signing_identity_in_the_header_is_this_file_on_main` depends on the GitHub remote origin (Low)

- **Why it matters**: The test derives the expected identity from `git remote origin.url`. In a fork or a non-GitHub checkout, the test will fail even though the workflow file is correct.
- **Suggested test/fix**: Make the test tolerant of missing or non-GitHub origins by falling back to `ofspain/checky-pro`, or assert the static string `ofspain/checky-pro/.github/workflows/images.yml@refs/heads/main` directly.
- **Evidence**: `infra/platform/tools/tests/test_t04_images_workflow.py:168-175`.

### T4-T07 — No test verifies that the published tag is `sha-<commit>` (Low)

- **Why it matters**: The frozen brief requires each image to be tagged so ECR lifecycle rules do not delete it. The tag value (`sha-$GITHUB_SHA`) is only implicit in the script and artifact.
- **Suggested test/fix**: Add a workflow test that parses the `images_publish.sh` invocation in the publish job and asserts the tag argument is `sha-$GITHUB_SHA`.
- **Evidence**: `.github/workflows/images.yml:199-200`.

### T4-T08 — No test verifies that `actions/download-artifact` will find artifacts when publishing happens (Low)

- **Why it matters**: The `digests` job downloads artifacts by pattern. A mismatch between the upload name (`image-digest-${{ matrix.workload }}`) and the download pattern (`image-digest-*`) would only fail on the first real publish.
- **Suggested test/fix**: Add a workflow test that asserts every `upload-artifact` name in the `publish` job matches the `download-artifact` pattern in the `digests` job.
- **Evidence**: `.github/workflows/images.yml:201-205`, `images.yml:215-219`.

### T4-T09 — No negative test for a malformed per-workload JSON (Low)

- **Why it matters**: `images_publish.sh` writes the digest JSON. If a refactor breaks the JSON format, the `digests` merge step will fail.
- **Suggested test/fix**: Add a shell or Python test that sources `images_publish.sh` with mocked `docker`/`cosign` commands and asserts the output JSON is valid and contains the expected fields.
- **Evidence**: `infra/platform/tools/images_publish.sh:42-43`.

### T4-T10 — No test verifies the `targets` matrix is non-empty when inputs change (Info)

- **Why it matters**: If `images_targets.py` ever returned an empty matrix for a real source change, both `build` and `publish` would be skipped silently.
- **Suggested test/fix**: Extend `TargetsTest` to assert that each workload's own source path produces a non-empty matrix.
- **Evidence**: `infra/platform/tools/tests/test_t04_images_workflow.py:76-78` already covers source paths but only checks the list, not the matrix shape.

---

## False positives / flakiness summary

| Risk | Location | Mitigation needed |
|---|---|---|
| `test_signing_identity_in_the_header_is_this_file_on_main` assumes GitHub origin | `test_t04_images_workflow.py:168-175` | Fall back to the known repo string |
| `DryRunTest` requires Docker + arm64 | `test_t04_images_workflow.py:225-232` | Skipped cleanly when unavailable |
| `test_build_and_publish_build_and_test_the_same_way` is sensitive to step order | `test_t04_images_workflow.py:187-193` | Intentional: it guards against drift |
| `check_workflow_pins` is not in pytest | `infra.yml` gate | Add pytest coverage (T4-T01) |

---

## Coverage against acceptance criteria

| AC | Covered? | Notes |
|---|---|---|
| AC1 / R22 build + push by digest | Yes | Live ECR half is [L] |
| AC2 / R22 keyless identity | Partial | Static identity test; live half is [L] |
| AC3 / R22 signed SBOM | Partial | Dry run proves mechanics; live half is [L] |
| AC4 / F28 no repo writes | Yes | |
| AC5 pins + permissions | Yes | Pin gate is CI-level, not pytest |
| AC6 frontend image tests | Yes | |
| AC7 Dockerfile FROM digests | Yes | |
| AC8 PRs never publish | Yes | Could add explicit dispatch test |
| AC9 path filters cover COPY sources | Yes | |
| AC10 image-digests.json | Yes | Could assert schema |
| AC11 dry run sign/verify | Yes | Only one workload by default |

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated. The suite is strong for the task boundary. The highest-value additions are pytest-level pin enforcement (T4-T01), schema validation of the merged digest artifact (T4-T02), and running the dry run on at least one Java workload in CI (T4-T03).
