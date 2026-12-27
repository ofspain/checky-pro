# infra · T04 · Phase 9 — Review Resolution

Frozen on the defaults (owner practice, 2026-12-27). Every finding was checked against the source first. Code in
54cb8890.

| ID | Verdict | Reason / change |
|---|---|---|
| R01 digests job red before task 8 | **Accepted** | the job now also requires both variables; until task 8 it is skipped, not red (test; N1 killed) |
| R02 Docker socket in syft | **Accepted** | syft scans `registry:<repo>@<digest>`, reading the runner's registry login read only (`SYFT_DOCKER_CONFIG`), with no daemon access. The dry run proves it on the internal network over plain HTTP. A test forbids `docker.sock` (N5 killed) |
| R03 pre-T8 smoke step | **Rejected** | "when the variables are present" is already after task 8, and then the publish path itself is the smoke test. The [L] first-run record stays |
| R04 duplicated build steps | **Accepted (test)** | a test requires `build` and `publish` to have identical checkout, pins, buildx, build and frontend-test steps. It failed at once on a real difference (`pip install` inline in one job only), which is now aligned; N2 killed. A composite action would hide the steps from the property tests |
| R05 checkout token persisted | **Accepted** | `persist-credentials: false` on every checkout; the `targets` diff needs no token (test; N3 killed) |
| R06 no timeouts | **Accepted** | 10 minutes for `targets` and `digests`, 60 for each build leg (test; N4 killed) |
| R07 SBOM from the local tag | **Accepted** = R02 | the SBOM is now read from the digest being signed |
| R08 no retry | **Accepted, documented** | the header and the script: re-run the workflow; each step is idempotent (a re-push of the same content gives the same digest) |
| R09 dry run trusts the publish script's digest | **Accepted** | the dry run re-reads the registry digest itself and compares (a fifth PASS) |
| R10 targets dependency | **Rejected** | standard library only, which the reviewer agrees with |
| R11 Python when not publishing | **Accepted** | the gate comes first; Python and pip run only for the frontend or when publishing |
| R12 dispatch never publishes | **Accepted, documented** | in the header |

**Self-review:** SR3 → R02/R07 (done); the other SR items are unchanged.

**Checks:**
- Tool suite: 103 passed, 9 skipped.
- Dry run (frontend): five PASS, exit 0.
- actionlint, the pin check and shellcheck are clean.
- Mutation: 5 new rows (N1–N5), all killed, with clean controls.
