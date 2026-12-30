# infra · T13 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Commit 49fafdfb. Each gap was checked against the source first.

| Gap | Verdict | Reason / change |
|---|---|---|
| TR01 the exact config check is one typed list | **Rejected** (IR01 again) | Phase 9's reason stands. Row F4 showed the exact check is the only reliable guard for `max_fails`. Per-requirement checks miss an added directive. A change to L11 is a spec change |
| TR02 the manifest directory is not created | **Rejected: false** | `tasks/main.yml` creates both directories in one loop (config and manifest dirs), and the Molecule platform has no `/etc/kubernetes`. The new mode check (TR03) now also asserts that both exist as root's directories |
| TR03 the config's and the directories' modes | **Accepted** | Check "the configuration and its directories are root's, and readable": 0644 for the file, 0755 for the two directories, root owner and group. Breaches: a configuration anyone may write (0666), and a manifest directory anyone may write (0777) |
| TR04 no breach removes the annotation | **Accepted** | Breach "no checksum annotation" is caught by "the manifest names the configuration's checksum". Row P3 already fixed its value, but no row had removed the key |
| TR05 idempotence not explicit | **Rejected** | Molecule's idempotence step is the AC4 test: it applies the role a second time and fails on any change. A second copy of that inside verify would test the same thing |
| TR06 the before-sample is small | **Rejected** | The assertion is equality with all three addresses, so a missed server fails it. Nine connections under round-robin reach each server three times. A per-server minimum would add a flake source, not a guard |
| TR07 container name and pull policy | **Accepted** (`sizeLimit` was already in the volumes equality) | The pod check asserts `name: nginx` and `imagePullPolicy: IfNotPresent`. Breach "a pull on every start" (`Always`) is caught by it |
| TR08 no positive case for the guard | **Accepted, with addresses that stay valid** | Verify runs the role with `10.0.0.1`, `10.255.250.199` and `192.168.100.249`, so every alternative of the octet pattern is exercised at its edge, then reapplies rehearsal's addresses before the final checks. `0.0.0.0` is not offered as valid. **Row P10** (`25[0-5]` → `25[0-4]` in the first group only) **survived:** a weak mutant, since `255` sits in an octet that the other group matches. **P10b** (both groups) is killed by this case: the role refused `10.255.250.199` |

**Checks after the fixes:**
- Molecule from scratch: 7/7 actions; 16 breaches, each caught by its named check; 4 refusals; the edge
  addresses accepted; three failover runs.
- Lint is clean.

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| L11: a local NGINX stream proxy on every node, to every API server (AC1, AC2) | Yes | `roles/api_proxy`, `bootstrap.yml` | the exact config check; the pod and security checks; 16 breaches; rows P1–P5, P8 |
| D03: a config change restarts the pod (AC3) | Yes | the `themistra.io/config-sha256` annotation | the checksum check; 2 breaches; row P3 |
| D04: the liveness probe, priority and resources | Yes | the manifest | 3 checks; 4 breaches; row P4 |
| D09: the upstreams from config | Yes | `render.node_addresses()`, the address guard | 4 refusals and the edge case; rows P6, P9b, P10b (P7 equivalent) |
| AC4: idempotent, Molecule, lint | Yes | the scenario; lint 0 | the idempotence step |
| R50, offline (AC5) | Yes | `failover.sh` | three runs, one per stopped server; rows F1–F4. **[L]:** against real API servers |
| D08: the CI nginx job (AC6) | Yes | `infra.yml`, the image from config | the negative fixture |
| R35: values from config | Yes | `versions.api_proxy_image`, `api_proxy.*` | render `--check`, check_literals |

## Principal-engineer answers

1. **Complete?** Yes, for everything that can be shown offline.
2. **Every acceptance criterion?** AC1–AC6. The kubelet-side items are [L] in `ansible/README.md`.
3. **LOCKED decisions?** None violated (L11, L19, R35).
4. **Remaining risks:**
   - Nothing has run under kubelet yet (task 14).
   - The first node's cold start, with two absent upstreams.
   - R50 against real API servers (task 14/25).
