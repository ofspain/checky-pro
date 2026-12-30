# infra · T13 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T13 — API proxy role (L11) |
| **Spec section** | L11, R50 |
| **Model** | Kimi 2.7 |
| **Consumes** | `infra/platform/ansible/roles/api_proxy/**`, `infra/platform/config/rehearsal.yaml`, `infra/platform/config/schema.json`, `artifacts/07-self-review.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

**Task statement (verbatim):**
> T13, API proxy role (L11).

---

## Review scope

Reviewed the Phase 6 T13 implementation against the frozen brief, the Phase 3 design challenge, and the Phase 7 self-review. No code was rewritten.

The implementation is solid: NGINX streams to all three control-plane nodes with L11's exact timeouts, a non-root static pod pinned by digest, a config checksum annotation for pod restart on change, a strong Molecule verify suite with breach tests, and an offline failover test using the real image. The self-review correctly identified eight operational trade-offs; this review corroborates them and adds three fresh observations.

---

## Corroborated findings (from Phase 7 self-review)

| # | Self-review finding | Independent view |
|---|---|---|
| SR1 | Nothing runs under kubelet in T13's tests | **Confirmed, acceptable.** Static-pod admission, mirror pod, and `hostPath type: File` behavior are owned by task 14 and documented in the README. The Molecule tests verify the manifest file and run the proxy as a Docker container. |
| SR2 | Failover test uses HTTP stand-ins, not real API servers | **Confirmed, acceptable.** R50's live half is [L] and owned by task 14/25. The proxy config and image are the real ones. |
| SR3 | F4 kill margin is 225 ms | **Confirmed.** The exact config check is the real guard for `max_fails`/`fail_timeout`; the 225 ms margin is operational noise. |
| SR4 | Test network `10.21.0.0/16` may collide locally | **Confirmed, acceptable.** The Docker network is created and removed per run; a collision fails loudly rather than silently. |
| SR5 | CI nginx job installs Python tooling (~1 min) | **Confirmed, acceptable.** The price of reading the pinned image from config rather than hard-coding it. |
| SR6 | First-node cold start: kubeadm may health-check through proxy before other nodes exist | **Confirmed, acceptable.** The proxy starts with dead upstreams and is tolerant; task 14 owns the live start. |
| SR7 | Verify failover script needs docker CLI and GNU date | **Confirmed, acceptable.** The toolbox and CI runner provide both; the script documents it. |
| SR8 | P7 equivalent; P9 weak, replaced by P9b | **Confirmed.** Recorded and not a defect. |

---

## New findings

### 1. The exact-config check in Molecule is brittle to any future ordering or directive change
**Issue ·** `checks.yml` asserts the rendered `nginx.conf` equals a hardcoded list of lines, including the three upstream addresses in a fixed order. This is a strong guard for L11, but it will break if a future task adds a directive (e.g., `proxy_bind`, health check, or logging) or if the rehearsal network changes. The breach tests protect against accidental changes, but legitimate changes require editing the hardcoded list in two places.  
**Severity ·** Low — the check is correct, but its maintenance cost is high.  
**Evidence ·** `infra/platform/ansible/roles/api_proxy/molecule/default/tasks/checks.yml:35-46`.  
**Recommendation ·** Keep the strong assertion, but split it into smaller assertions that each check one L11 requirement: listener is `127.0.0.1:7443`, each upstream has `max_fails=1 fail_timeout=10s`, `proxy_connect_timeout 2s` is present, `proxy_timeout 1h` is present, and the upstream set equals `nodes_private_addresses`. This preserves the safety while making intentional changes cheaper and failures easier to read.

### 2. The failover test only stops the second backend
**Issue ·** `failover.sh` always stops the backend at index 1 (`sed -n 2p`). NGINX's round-robin behavior is symmetric, so one stop is sufficient for confidence, but the test does not prove the first or third backend can be the failed one. A subtle ordering bug in the rendered config (e.g., the first upstream marked differently) would not be caught.  
**Severity ·** Low — the core R50 behavior is tested.  
**Evidence ·** `infra/platform/ansible/roles/api_proxy/molecule/default/files/failover.sh:16-17,41`.  
**Recommendation ·** Optional: parameterize the stopped backend index and run the failover case for each of the three positions, or at least stop the first and third once in addition to the second. This costs little and removes the ordering assumption.

### 3. The liveness probe timeout fields are not asserted
**Issue ·** The manifest declares `initialDelaySeconds: 5`, `periodSeconds: 10`, `failureThreshold: 3`. The breach for "probe on the node address" only removes `host: 127.0.0.1`. The Molecule checks assert the `tcpSocket` value and that readinessProbe is absent, but they do not assert the timing fields. A regression that changed `failureThreshold` to 1 would make the pod crash-loop on a brief API outage and would not fail any T13 test.  
**Severity ·** Low — timing values are config-driven and visible, but their absence from the test is a gap.  
**Evidence ·** `infra/platform/ansible/roles/api_proxy/templates/api-proxy.yaml.j2:38-44`; `infra/platform/ansible/roles/api_proxy/molecule/default/tasks/checks.yml:70-76`.  
**Recommendation ·** Add assertions for `initialDelaySeconds`, `periodSeconds`, and `failureThreshold` to the liveness-probe check, and add a breach that changes one of them and expects the check to fail.

### 4. The `readOnlyRootFilesystem` setting is not covered by a breach
**Issue ·** The security check asserts `readOnlyRootFilesystem: true` via equality in the container securityContext. However, none of the breach tests target this flag. A regression that flipped it to `false` would be caught by the check, but there is no mutation proof that the check is load-bearing for this specific property.  
**Severity ·** Low — defense in depth.  
**Evidence ·** `infra/platform/ansible/roles/api_proxy/molecule/default/tasks/checks.yml:59-68`; `infra/platform/ansible/roles/api_proxy/molecule/default/verify.yml:43-47` (breach list).  
**Recommendation ·** Add a breach that changes `readOnlyRootFilesystem: true` to `false` and expects the "uid 101 with nothing it does not need" check to fail.

---

## Non-gaps (acknowledged, no change needed)

- **L11 is exactly implemented:** `listen 127.0.0.1:7443`, three upstreams on 6443 with `max_fails=1 fail_timeout=10s`, `proxy_connect_timeout 2s`.
- **`proxy_timeout 1h` is set** for long-lived API watches, with a comment citing the 3600 s kube-apiserver watch limit.
- **No access log** is emitted, avoiding writes to the container's root filesystem.
- **The image is pinned by digest** and the schema enforces `nginx:<major>.<minor>.<patch>-alpine`.
- **The static pod runs as uid 101**, non-root, with `runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, `capabilities: drop ALL`, and `seccompProfile: RuntimeDefault`.
- **The config is mounted read-only** via `hostPath type: File`; `/tmp` is a memory-backed `emptyDir`.
- **Config changes restart the pod** via the `themistra.io/config-sha256` annotation.
- **The manifest is root-only** (`0600`) and lives in `/etc/kubernetes/manifests`.
- **The role refuses invalid upstream addresses** (wrong count, loopback, non-IPv4, hostnames).
- **The Molecule verify suite has breach tests** for listening on all interfaces, missing connect timeout, missing `fail_timeout`, unpinned image, root user, probe on node address, no memory limit, writable config, config changed behind manifest, and readable manifest.
- **The offline failover test** runs the real image with stand-in backends, stops one, and asserts 10 new connections succeed within 10 s with no single connection over 4 s.
- **The CI `nginx` job** renders the config from `config/` and checks it with `nginx -t`.
- **`priorityClassName: system-node-critical`** is used, appropriate for a control-plane static pod.
- **No kubelet is assumed** in the T13 Molecule scenario.

---

## Summary

T13's API proxy role is well-implemented and well-tested against its security and reliability goals. The highest-value Phase 9 improvement would be splitting the brittle exact-config assertion into focused L11 checks. The remaining findings are small: parameterize the failed backend in failover, assert liveness-probe timing, and add a breach for `readOnlyRootFilesystem`. None of these are blockers; the role already meets AC1–AC6 and the design challenge's resolutions for OQ-T13-1 through OQ-T13-6.
