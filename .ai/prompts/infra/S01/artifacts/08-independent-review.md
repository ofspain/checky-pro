# infra · S01 · Phase 8 — Independent Code Review

| | |
|---|---|
| **Task** | S1 — Gateway capability proof |
| **Reviewed** | `infra/platform/spikes/s1-gateway/*`, `.ai/prompts/infra/S01/artifacts/06-implementation-notes.md`, `.ai/prompts/infra/S01/artifacts/07-self-review.md`, `infra/platform/drills/2026-12-26-s1-gateway.md` |
| **Date** | 2026-12-26 |

This is a fresh, adversarial review of the completed implementation. No code changes are proposed; only findings.

---

## Findings

### S1-R01 — Backend pods can be "Ready" before their servers are listening (Medium)

- **Issue**: `run.sh` waits for Deployment `Available`, but the echo/SSE deployments have no readiness probes. A container is considered Ready as soon as it starts, which can be before the server socket is open. Early `check.py` requests may fail flakily.
- **Evidence**: `infra/platform/spikes/s1-gateway/backends.yaml` (no `livenessProbe`/`readinessProbe`); `infra/platform/spikes/s1-gateway/run.sh:29` (`wait --for=condition=Available deploy --all`).
- **Recommendation**: Add `readinessProbe` to each backend Deployment — `tcpSocket` on the service port is enough for the echo image; an `httpGet` on `/` for the SSE pod.
- **Confidence**: High.

### S1-R02 — Gateway pod Ready does not mean routes/policies are programmed (Medium)

- **Issue**: `run.sh` waits for the two NGF data-plane pods to be `Ready`, sleeps 10 s, then runs the checks. Pod readiness does not guarantee that NGF has reconciled the HTTPRoutes and policies into a loaded NGINX config. Requests can 404 or miss limits if the check starts too early.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:31-38` (waits for Running/Ready pods, then `sleep 10`).
- **Recommendation**: Replace the fixed sleep with an explicit wait: poll until all `HTTPRoute` resources report `Accepted: True` and all `RateLimitPolicy`/`ClientSettingsPolicy`/`ProxySettingsPolicy` resources report `Programmed: True` before invoking `check.py`.
- **Confidence**: High.

### S1-R03 — AC5 streaming latency measurement assumes clock sync (Medium)

- **Issue**: `check.py` computes event delay as `client_time - server_sent_time`. The server `sent` timestamp comes from the notification pod and the client timestamp from the client pod. On a single kind node the clocks are close, but the method is not robust and could give false negatives on a multi-node cluster or under load.
- **Evidence**: `infra/platform/spikes/s1-gateway/check.py:165`.
- **Recommendation**: Measure inter-arrival time on the client side (difference between consecutive receive times) or have the client record a single monotonic start time and compare each event's receive offset to the expected interval.
- **Confidence**: Medium.

### S1-R04 — Variant a NGINX config is not captured (Low)

- **Issue**: `run.sh` captures `nginx -T` only after variant b is applied. The variant a configuration (key on `$http_cf_connecting_ip`, no client-IP rewrite) is lost, making it harder to debug a variant-a-only failure.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:58`.
- **Recommendation**: Capture `nginx-T-a.txt` immediately after the variant a checks, then capture `nginx-T-b.txt` after variant b.
- **Confidence**: High.

### S1-R05 — Container images are pinned by tag, not digest (Medium)

- **Issue**: `agents.md` requires pinned versions. The spike uses mutable tags for the echo image and the Python utility image. A tag republish could change behavior or introduce an untrusted image.
- **Evidence**: `infra/platform/spikes/s1-gateway/backends.yaml:47` (`mendhak/http-https-echo:39`); `infra/platform/spikes/s1-gateway/backends.yaml:147` (`python:3.13-alpine`); `infra/platform/spikes/s1-gateway/run.sh:26` (`python:3.13-alpine`).
- **Recommendation**: Pin all three images by digest in the manifests/run script. The drill record already captures digests in `image-digests.txt`; copy the relevant digests into the source files.
- **Confidence**: High.

### S1-R06 — AC5 streaming test goes through the Service, masking per-copy buffering defects (Low)

- **Issue**: The streaming test uses the gateway Service, so a single TCP connection is pinned to one data-plane pod. If one pod had buffering misconfigured and the other did not, the Service could route to the good copy and hide the defect.
- **Evidence**: `infra/platform/spikes/s1-gateway/check.py:148` (`HTTPConnection(SVC, 80)` in `stream()`).
- **Recommendation**: Repeat AC5 once against each gateway pod IP (`GW_POD`), or run enough parallel streams to hit both copies, and report per-pod results.
- **Confidence**: Medium.

### S1-R07 — No evidence that the body-size limit is route-scoped (Low)

- **Issue**: AC4 proves a 413 on the targeted route, but does not prove that another route is unaffected. A misconfigured global policy could also pass AC4.
- **Evidence**: `infra/platform/spikes/s1-gateway/check.py:138-143` (AC4); `infra/platform/spikes/s1-gateway/policies-a.yaml:22-27` (`ClientSettingsPolicy` targets `ver-post`).
- **Recommendation**: Add an assertion that POSTing 512 KiB to `/login` returns 200, confirming the limit does not apply to all routes.
- **Confidence**: Medium.

### S1-R08 — No evidence that the rate limit is route-scoped (Low)

- **Issue**: AC2c shows `/login` has its own bucket, but does not show that the verifications limit does not also apply to `/login`.
- **Evidence**: `infra/platform/spikes/s1-gateway/check.py:107-111` (AC2c).
- **Recommendation**: While the verifications bucket for a client is exhausted, POST to `/login` and assert 200, proving the verifications limit does not leak.
- **Confidence**: Medium.

### S1-R09 — Output directory is hard-coded to a fixed date (Low)

- **Issue**: `run.sh` defaults its output to `2026-12-26-s1-gateway`. Re-running on a later date overwrites the previous drill record and captures.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:9`.
- **Recommendation**: Default `OUT` to `"$HERE/../../drills/$(date +%F)-s1-gateway"`, or require the caller to set `OUT` explicitly.
- **Confidence**: High.

### S1-R10 — Policy statuses are not captured between variants (Low)

- **Issue**: `run.sh` captures policy statuses only after variant b. If variant a had left a policy in a non-obvious state, that evidence is gone.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:61`.
- **Recommendation**: Capture `policy-status-a.yaml` after variant a checks and `policy-status-b.yaml` after variant b.
- **Confidence**: Medium.

### S1-R11 — The first-run lesson about rate-limit key changes is not enforced by CI (Low)

- **Issue**: The self-review notes that changing a rate-limit key in place is silently ignored and that new policy names are required. `run.sh` guards this by checking data-plane logs for `[emerg]`, but there is no static check that T19 manifests avoid in-place key changes.
- **Evidence**: `infra/platform/drills/2026-12-26-s1-gateway.md:46-50`; `infra/platform/spikes/s1-gateway/run.sh:56-57`.
- **Recommendation**: In the handoff to T19, add a rule: "any PR that changes a `RateLimitPolicy` key must also rename the policy"; consider a `conftest` or `kube-linter` test if the rule can be expressed statically.
- **Confidence**: Medium.

### S1-R12 — `run.sh` relies on a chart-specific `NginxProxy` resource name without verification (Low)

- **Issue**: `run.sh` patches `nginxproxy/ngf-proxy-config` by name. If the pinned NGF chart changes that default name in a future version, the patch will fail and the spike will run with one data-plane copy.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:21` and `run.sh:44-45`.
- **Recommendation**: Add a guard: if the `NginxProxy` resource does not exist after `helm --wait`, fail with a clear message. Document the resource name in the handoff.
- **Confidence**: Medium.

### S1-R13 — Variant b untrusted test depends on the client pod keeping a stable IP during the run (Low)

- **Issue**: The `trustedAddresses` list is patched with the client pod's IP at runtime. The test assumes the client pod does not restart and that the untrusted pod gets a different IP. In a short spike run this holds, but it is not a general guarantee.
- **Evidence**: `infra/platform/spikes/s1-gateway/run.sh:36` and `run.sh:44-45`; `infra/platform/spikes/s1-gateway/check.py:124-131`.
- **Recommendation**: Document this assumption in the drill record and in the handoff; note that production enforcement relies on NetworkPolicy, not just `trustedAddresses`.
- **Confidence**: Low.

### S1-R14 — `check.py` does not verify that `X-Real-IP` is ignored in variant a (Low)

- **Issue**: AC3 tests `X-Forwarded-For` but not `X-Real-IP`. The backend audit log and any future logic that reads `X-Real-IP` could be misled by a client-supplied value.
- **Evidence**: `infra/platform/spikes/s1-gateway/check.py:118-135`.
- **Recommendation**: Add a check that a client-sent `X-Real-IP` header does not affect the rate-limit bucket and is recorded transparently by the backend.
- **Confidence**: Low.

---

## Open Questions

No LOCKED decision or `agents.md` rule is violated by the implementation. The only spec-level tension is that the measured mechanism (X-Forwarded-For from trusted cloudflared addresses) differs from R26's current wording (`CF-Connecting-IP`); that is correctly handed off to the owner in the drill record and is not an implementation defect.
