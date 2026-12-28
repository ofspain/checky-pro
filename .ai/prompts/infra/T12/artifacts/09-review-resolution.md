# infra · T12 · Phase 9 — Review Resolution

Each finding was checked against the source, or measured. Fixes: commit 1d2b1572.

| ID | Sev | Verified | Decision | Reason / change |
|---|---|---|---|---|
| IR01 | Low | True in principle. In practice `generated/<env>/` always exists, since its `group_vars` are committed | **Accept** | `os.makedirs` before writing. A new case runs `main()` against a tree with no `ansible/generated/<env>`; it fails without the line (row I9 killed) |
| IR02 | Low | **The risk as stated is false:** ansible-core's default `interpreter_python = auto` discovers `/usr/bin/python3`; nothing falls back to `/usr/bin/python` | **Accept, as hardening** | `ansible_python_interpreter: /usr/bin/python3` in `all.vars`: named, not discovered over SSM. The exact-inventory test includes it |
| IR03 | Low | **False, measured:** `bin/toolbox` ran Molecule on this Mac with Docker Desktop. A `-v` source path resolves inside the Docker VM, where `/var/run/docker.sock` exists whatever the host socket is | **Reject** | No change |
| IR04 | Info | True | **Accept** | `gather_facts: true` in `bootstrap.yml`, with the reason |
| IR05 | Info | The task runs only `when` swap is active, and turning swap off is a change | **Reject** | The proposed `changed_when` equals the existing `when`; nothing would change |

**Checks:** tool tests 145 passed, 9 skipped. `ansible-lint --profile production` is clean. The roles are unchanged,
so their Molecule results from phase 6 stand.
