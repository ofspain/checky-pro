# infra · T13 — Phase 11 — Test Review

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T13 — API proxy role (L11) |
| **Spec section** | L11, R50 |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

**Task statement (verbatim):**
> T13, API proxy role (L11).

---

## Method

Reviewed the Phase 10 test manifest for `roles/api_proxy` against the frozen T17 acceptance criteria and the Phase 8 independent-review findings. No code was rewritten.

The Phase 9/10 resolution is strong: the failover test now stops each of the three servers in turn (IR02), the liveness-probe timings are asserted and breached (IR03), and `readOnlyRootFilesystem` has its own breach (IR04). The remaining gaps are mostly about directory lifecycle and making the exact-config check less brittle.

---

## Gaps

### 1. The exact-config check is still a single hardcoded list
**Gap ·** The `checks.yml` assertion compares the rendered `nginx.conf` to a literal list of lines, including rehearsal's three upstream addresses. Every breach that touches the config expects the same check to fail. While effective, this assertion will break on any legitimate change (a new directive, a reordering, or a different rehearsal network) and must be edited in two places.  
**Why it matters ·** The suite is hard to maintain and the failure message does not say which L11 requirement was violated.  
**Suggested test ·** Decompose the single assertion into focused checks:
- The listener line contains `listen 127.0.0.1:7443`.
- Every upstream line contains `:6443 max_fails=1 fail_timeout=10s`.
- The upstream set equals `nodes_private_addresses`.
- `proxy_connect_timeout 2s` is present.
- `proxy_timeout 1h` is present.
- No access-log directive is present.
Keep the existing breaches, but have each breach target the focused check that corresponds to its property. This was the IR01 recommendation.

### 2. No test verifies the role creates `/etc/kubernetes/manifests`
**Gap ·** The role writes the static-pod manifest to `api_proxy_manifest_dir` (`/etc/kubernetes/manifests`) but only creates `api_proxy_config_dir` (`/etc/kubernetes/api-proxy`). In the Molecule environment the directory apparently exists, so the suite passes, but on a fresh node running `bootstrap.yml` before `kubeadm init`, the manifest directory may not exist and the role would fail.  
**Why it matters ·** The role is documented to run before kubeadm (task 14). It must be self-sufficient.  
**Suggested test ·** Add a Molecule prepare step or a verify step that removes `/etc/kubernetes/manifests`, runs the role, and asserts the directory and the manifest are created. Alternatively, add an assertion in `checks.yml` that `api_proxy_manifest_dir` is a directory owned by root with mode `0755`.

### 3. No test verifies the config file or directory permissions
**Gap ·** The role sets `mode: "0644"` on `nginx.conf` and `mode: "0755"` on the config directory. The checks assert the manifest is `0600` and root-owned, but they do not assert the config file or directory permissions.  
**Why it matters ·** The config contains upstream addresses but no secrets; still, its permissions are part of the role's contract and should not drift.  
**Suggested test ·** Add assertions for the config file mode (`0644`, root) and the config directory mode (`0755`, root).

### 4. No breach removes the config-checksum annotation entirely
**Gap ·** The breach "the configuration changed behind the manifest" edits `nginx.conf` while leaving the annotation untouched, causing a checksum mismatch. There is no case that removes the annotation key from the manifest while the config stays the same.  
**Why it matters ·** The annotation is the mechanism that makes config changes restart the pod. A regression that dropped the annotation would not be caught by the existing breach.  
**Suggested test ·** Add a breach that deletes the `themistra.io/config-sha256` annotation and expects "the manifest names the configuration's checksum" to fail.

### 5. The idempotence step is not proven to be load-bearing
**Gap ·** Molecule's generic idempotence step runs the role twice. The suite relies on it but does not document what would make it fail. A regression that always changed the manifest (e.g., a non-deterministic checksum or timestamp) would be caught, but only by Molecule's built-in reporting.  
**Why it matters ·** Idempotence is AC4. The suite should have a focused assertion that the second run makes no changes.  
**Suggested test ·** Optional: add a verify case that records the manifest and config checksums after converge and asserts they are unchanged after a second role application. This makes AC4 explicit in the test file, not only in Molecule's framework.

### 6. The `before` traffic sample in the failover test is small
**Gap ·** `failover.sh` sends nine "before" connections and asserts the unique set of responses equals all three upstreams. With round-robin, nine connections should hit each three times, but the test does not assert the *order* or a minimum count per backend. A fluke could miss one backend and still pass if the other two produce unique responses? No, the assertion is equality to the full set, so missing one backend would fail. Still, the sample is just large enough.  
**Why it matters ·** A larger sample reduces the chance that the before-phase assertion is the reason a flaky failover run fails.  
**Suggested test ·** Increase the before-phase sample to at least 12 connections (a multiple of three) and assert each backend is hit at least twice.

### 7. No test verifies the container name, image pull policy, or emptyDir size limit
**Gap ·** The checks assert the volume list equality, which includes `sizeLimit: 16Mi`. They do not assert the container `name: nginx` or `imagePullPolicy: IfNotPresent`. These are part of the manifest and could drift without failing the suite.  
**Why it matters ·** `imagePullPolicy: IfNotPresent` is important for a digest-pinned image (avoids unnecessary pulls) and the container name is referenced implicitly.  
**Suggested test ·** Add small assertions: `api_proxy_t_c.name == 'nginx'` and `api_proxy_t_c.imagePullPolicy == 'IfNotPresent'`.

### 8. No negative control for the address guard's regex
**Gap ·** `refuse.yml` tests four bad address lists and asserts the role fails at the address-guard task. It does not test that the guard's regex itself works by feeding it a borderline valid address (e.g., `0.0.0.0` or `255.255.255.255`) and asserting the role accepts it.  
**Why it matters ·** The guard could be too restrictive (rejecting valid addresses) and the current tests would not notice.  
**Suggested test ·** Add a positive case to `refuse.yml` (or a separate task) that runs the role with the valid rehearsal addresses and asserts it succeeds — but this is already covered by the main converge. More specifically, add a case with valid but edge-case addresses like `0.0.0.0` or `10.0.0.1` and assert acceptance.

---

## Non-gaps (acknowledged, no change needed)

- **Molecule sequence** runs destroy, syntax, create, converge, idempotence, verify, destroy.
- **`tasks/checks.yml`** covers AC1–AC3 and the security/resource/probe requirements.
- **12 breach tests** catch listening on every interface, missing connect timeout, missing `fail_timeout`, unpinned image, root user, probe on node address, `failureThreshold: 1`, writable root, no memory limit, writable config, config changed behind manifest, and readable manifest.
- **Liveness probe timings** are now asserted and breached (initialDelaySeconds 5, periodSeconds 10, failureThreshold 3).
- **`readOnlyRootFilesystem`** has its own breach.
- **Failover test runs three times**, stopping each server in turn, proving no position assumption.
- **Failover assertions** check syntax, pre-stop coverage of all three backends, post-stop success of 10 connections within 10 s, no single connection over 4 s.
- **Address guard** refuses wrong count, loopback, hostname, and invalid octet.
- **CI `nginx` job** checks the rendered config with the pinned image.
- **`ansible-lint --profile production`** is clean.
- **Mutation rows P1–P6, P8, P9b, F1–F4** are killed; P7 is equivalent; P9 was weak and replaced.

---

## Summary

T13's test suite is very strong after Phase 10: all Phase 8 IR findings are addressed, the breach matrix is comprehensive, and the offline failover test is robust. The remaining gaps are about maintainability and lifecycle completeness: split the brittle exact-config assertion, ensure the manifest directory is created and permissioned, add a checksum-annotation removal breach, make idempotence explicit, increase the pre-stop sample slightly, and assert a few manifest details (container name, pull policy). Adding these would make the suite both safer and easier to evolve.
