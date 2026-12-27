# infra · T04 · Phase 10 — Test Manifest

Suite: `infra/platform/tools/tests/test_t04_images_workflow.py`, 23 tests. `DryRunTest` runs behind
`T04_DRY_RUN=1`. [L]: AC2 and AC3 (keyless identity, ECR) are recorded at the first `main` run after task 8.

| Test | Verifies |
|---|---|
| `DockerfilePinsTest.test_every_from_in_the_five_dockerfiles_is_pinned_by_digest` | AC7, D01 (L19 as amended) |
| `TargetsTest.test_every_copy_source_is_watched_for_its_workload` | AC9, D06 |
| `…a_source_change_rebuilds_only_its_workload`, `…a_pom_change_rebuilds_the_four_java_images`, `…the_workflow_or_publish_tooling_rebuilds_all_five`, `…test_only_inputs_rebuild_nothing` | D06 boundaries |
| `…matrix_names_the_themistra_repositories`, `…cli_prints_outputs_for_github` | D14; the `targets` job's interface |
| `WorkflowTest.test_triggers_watch_exactly_the_image_inputs` | AC1, D06 |
| `…the_workflow_reads_but_never_writes_the_repository` | AC4, F28 |
| `…only_publish_may_mint_an_oidc_token_and_only_on_a_push_to_main` | AC5, AC8, D07 |
| `…publishing_waits_for_the_role_and_registry`, `…digests_run_only_once_publishing_is_configured` | OQ-T04-2, R01 |
| `…images_are_built_natively_for_arm64` | AC1 |
| `…the_tested_frontend_image_is_the_one_published`, `…build_and_publish_build_and_test_the_same_way` | AC6, D10, R04 |
| `…signing_identity_in_the_header_is_this_file_on_main` | AC2 (static half), D04 |
| `…cosign_and_syft_come_from_ci_versions` | AC5, D08 |
| `…no_checkout_leaves_the_github_token_on_disk`, `…every_job_has_a_timeout` | R05, R06 |
| `…syft_never_gets_the_docker_socket_and_scans_the_pushed_digest` | R02, R07 |
| `…digests_are_collected_into_one_file` | AC10, D09 |
| `DryRunTest` (five checks: registry digest = signed digest; signature; SPDX attestation; unsigned refused; other key refused) | AC11, AC3 (mechanics) |
| actionlint with shellcheck; `check_workflow_pins.py` over both workflows | AC5 |

**Each guard removed once:** M1–M9 and the dry-run row (phase 6), and N1–N5 (phase 9): 15 rows, all killed, with
clean controls.
