# infra · T13 · Phase 9 — Review Resolution

Each finding was checked against the source. Fixes: commit 46112b86.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Low | True that a legitimate change edits the typed list | **Reject** | The exactness is the decision (D07, "exactly L11's"). Phase 6 measured that it is the only reliable guard for `max_fails`: failover row F4 (`max_fails=0`) cleared the timing checks by 225 ms. Per-requirement checks would also miss an added directive (`proxy_next_upstream off`, `proxy_bind`). A change to L11 is a spec change, and editing one typed list in the test is its intended cost |
| IR02 | Low | True: only the second server was stopped | **Accept** | `failover.sh` takes the index to stop. Verify runs it three times, and each run asserts the server it stopped (typed list) and that all ten answers came from the other two. Measured: 3.2 s, 2.9 s, 3.7 s |
| IR03 | Low | True | **Accept** | The probe check asserts `initialDelaySeconds 5`, `periodSeconds 10` and `failureThreshold 3`. Breach "a restart on one missed probe" (`failureThreshold: 1`) is caught by it |
| IR04 | Low | True: no breach targeted it | **Accept** | Breach "a writable root" (`readOnlyRootFilesystem: false`) is caught by "it runs as uid 101 with nothing it does not need" |

**One of Kimi's non-gaps is inaccurate:** the CI `nginx` job no longer checks the rendered config (D08). Molecule's
verify runs `nginx -t` on the role's real output, three times now. The job keeps only the negative fixture, with
the config's image.

**Checks:**
- Molecule from scratch: all 7 actions; 12 breaches, each caught by its named check; 4 refusals; three failover
  runs.
- Lint is clean.
