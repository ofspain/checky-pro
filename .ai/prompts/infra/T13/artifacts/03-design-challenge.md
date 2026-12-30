# infra · T13 — Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `infra` |
| **Task** | T13 — API proxy role (L11) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md`, `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim):**
> T13, API proxy role (L11).

---

## Scope and method

This is an adversarial review of `artifacts/02-task-implementation-brief.md` for **infra · T13 — API proxy role**. Findings are against the brief itself; no code was changed.

The brief correctly identifies the moving parts (NGINX config, static-pod manifest, Molecule scenario, CI job) and delegates the live R50 measurement to later tasks. Its weakness is that it leaves all six open questions unresolved and does not pin the exact NGINX configuration, the test strategy, or the bootstrap behavior. The design challenge below turns those open questions into locked decisions that Phase 5 can implement.

---

## Findings

### 1. The six open questions are referenced but not answered
**Issue ·** The brief ends with "Open Questions: OQ-T13-1 to OQ-T13-6, for phase 3." Phase 1 enumerated them (image, restart-on-change, probes, bootstrap order, stream timeouts, Molecule strategy), but Phase 2 does not resolve any. Without answers, Phase 5 cannot know what to implement and Phase 6 cannot know what to test.  
**Severity ·** High — this is the definition of an incomplete brief.  
**Recommendation ·** Resolve all six in the frozen brief before Phase 5. Proposed resolutions are in Findings 2–7 below.

### 2. The Molecule strategy needs a concrete plan (OQ-T13-1)
**Issue ·** OQ-T13-1 asks whether to render the manifest and config, run `nginx -t` in the pinned image, and run the proxy container against stand-in backends. The brief says "Required Tests: Molecule, `nginx -t`, offline failover" but does not say how they compose.  
**Severity ·** High — the test strategy determines the role's structure.  
**Recommendation ·** Lock the frozen brief to:
1. **Converge** copies `nginx.conf` and `api-proxy.yaml` to the Molecule instance.
2. **Verify** runs `nginx -t` using the pinned image against the rendered `nginx.conf`.
3. **Verify** runs a proxy container from the pinned image with stand-in TCP backends to perform the offline failover test.
4. **Do not require kubelet** in the Molecule scenario; assert the static-pod manifest file contents only.

### 3. The proxy image is not chosen (OQ-T13-2)
**Issue ·** The image choice (`nginx` official vs `nginxinc/nginx-unprivileged`) affects capabilities, user, and security context in the static-pod manifest. The brief requires arm64 and digest pinning but names no image.  
**Severity ·** Medium — the image is part of the pinned config and the manifest.  
**Recommendation ·** Lock the frozen brief to the official `nginx:alpine` image pinned by digest, run as root in a `hostNetwork` static pod. This is the simplest choice that supports the `stream` module, listens on a privileged loopback port (7443), and matches the project's `agents.md` "arm64; pinned" rule. Document that an unprivileged image was rejected because it cannot bind port 7443 without additional capabilities and because `hostNetwork` already removes the container boundary.

### 4. Restart on config change is not specified (OQ-T13-3)
**Issue ·** AC3 says "a config change restarts the pod." A static-pod manifest change restarts the pod, but changing only `nginx.conf` does not change the manifest. The brief does not say how to bridge that gap.  
**Severity ·** Medium — AC3 is impossible without a trigger.  
**Recommendation ·** Lock the frozen brief to add a `checksum/config` annotation to the static-pod manifest, computed as a hash of `nginx.conf`. The role template computes the checksum from the rendered config and injects it into the manifest. Any config change changes the annotation, kubelet sees a changed manifest, and restarts the pod.

### 5. Probes, priority class, and resources are not specified (OQ-T13-4)
**Issue ·** OQ-T13-4 asks about `priorityClassName`, resources, and liveness/readiness probes for a stream proxy. The brief does not answer.  
**Severity ·** Medium — these affect cluster stability.  
**Recommendation ·** Lock the frozen brief:
- **Liveness probe:** `tcpSocket` on `127.0.0.1:7443`, `initialDelaySeconds: 5`, `periodSeconds: 10`.
- **Readiness probe:** omit or use the same `tcpSocket`. A stream proxy cannot know whether upstreams are healthy without an active check; documenting this honestly is better than a misleading HTTP probe.
- **Resources:** `requests: { cpu: 50m, memory: 64Mi }`, `limits: { memory: 128Mi }`. The proxy does almost no work.
- **Priority class:** omit or use `system-node-critical` only if the cluster already defines it; document the choice.

### 6. Bootstrap order and first-node behavior are not specified (OQ-T13-5)
**Issue ·** OQ-T13-5 asks what the first node's proxy does while two upstreams are absent, and how `bootstrap.yml` orders the proxy before kubeadm. The brief says `bootstrap.yml` runs it before task 14's kubeadm but does not say how the proxy tolerates missing backends.  
**Severity ·** Medium — the first control plane cannot bootstrap if its own proxy refuses to start.  
**Recommendation ·** Lock the frozen brief to:
- `bootstrap.yml` writes the manifest and config before `kubeadm init`.
- NGINX `stream` block lists all three upstreams with `max_fails=1 fail_timeout=10s`; absent upstreams are marked `down` quickly but the service still listens.
- The offline failover test uses stand-in backends to prove new connections succeed when one of three is stopped, but the first-node cold-start case is **not** tested in T13 because it requires real API servers (task 14/25).

### 7. Stream timeouts and access logging are not specified (OQ-T13-6)
**Issue ·** OQ-T13-6 asks about `proxy_timeout` for long-lived watches and access logging. The brief mentions only `proxy_connect_timeout 2s`. Kubernetes API watches can be long-lived; a default `proxy_timeout` could close them.  
**Severity ·** Medium — affects cluster usability.  
**Recommendation ·** Lock the frozen brief:
- Set `proxy_timeout 1h` in the `server` block of the stream. This keeps watches alive without leaving connections dangling forever.
- Disable access logging (`access_log off;`) to avoid writing to the container's writable layer, or send it to `/dev/stdout` if operators need it. Default to off for the static pod.
- Add these to L11's exact config list so AC2 can assert them.

### 8. The exact NGINX configuration is not written down
**Issue ·** L11 specifies listener, upstreams, and timeouts at a high level, but the brief does not include the exact NGINX config file. AC2 requires `nginx -t` to pass with the pinned image, so the config must be precise.  
**Severity ·** Medium — implementation cannot start without it.  
**Recommendation ·** Include the full config in the frozen brief (or reference a template file). Example:
```nginx
error_log /var/log/nginx/error.log warn;
user nginx;
worker_processes auto;
events { worker_connections 1024; }
stream {
  upstream k8s_api {
{% for addr in api_proxy_upstreams %}
    server {{ addr }}:6443 max_fails=1 fail_timeout=10s;
{% endfor %}
  }
  server {
    listen 127.0.0.1:7443;
    proxy_pass k8s_api;
    proxy_connect_timeout 2s;
    proxy_timeout 1h;
  }
}
```
This becomes the source of truth for AC2 and the CI job.

### 9. The offline failover test is underspecified
**Issue ·** AC5 says "with one of three backends stopped, new connections through the proxy succeed, within 10 s." It does not say how to generate load, how many connections, or what "succeed" means for a TCP proxy.  
**Severity ·** Medium — a vague test is not repeatable.  
**Recommendation ·** Lock the frozen brief:
- Use three simple TCP echo servers as stand-in backends.
- Start the proxy pointing at all three.
- Stop one backend.
- Within 10 seconds of the stop, open 10 sequential TCP connections through `127.0.0.1:7443`; all must connect and receive a response.
- The 10 s budget covers NGINX's `fail_timeout=10s` plus the 2 s connect timeout.

### 10. The CI `nginx` job fixture handling is vague
**Issue ·** The brief says "the CI `nginx` job checks the rendered config, not the fixture" and that fixtures are "kept as negative checks." It does not explain the fixture/rendered relationship.  
**Severity ·** Low — CI wiring detail, but should be explicit.  
**Recommendation ·** Lock the job to:
1. Render `nginx.conf` from `config/` using `tools/render.py`.
2. Run `nginx -t` with the pinned image against the rendered file.
3. Keep the existing fixture file in version control and assert that the rendered file **differs** from it (proving the fixture is not accidentally being used as the real config) or remove it if it no longer adds value.

### 11. No mention of how `render.node_addresses()` is validated
**Issue ·** R35 says values come from config via `render.node_addresses()`. The brief assumes this function exists and is correct. If it returns hostnames instead of IPs, or includes the loopback, the NGINX config will be wrong.  
**Severity ·** Low — dependency on a helper that already exists.  
**Recommendation ·** Add a contract assertion: `render.node_addresses()` returns a list of IPv4 addresses, one per node, excluding `127.0.0.1`. The Molecule verify should assert the rendered `nginx.conf` contains exactly those addresses on port 6443.

### 12. AC6 says the CI job checks rendered config, but the brief says AC1-AC6 are phase 1's
**Issue ·** AC6 in phase 1 says the CI `nginx` job checks the rendered config. The Phase 2 brief repeats "AC1–AC6 (phase 1)" but does not carry their text. A reader must open Phase 1 to see them.  
**Severity ·** Low — duplication risk.  
**Recommendation ·** Inline the full AC table in the frozen brief so Phase 5–13 have a single document to follow. The task statement and AC table should be the only spec those phases use.

---

## Open Questions

All six OQs need resolution before Phase 5. The proposed resolutions above are:
- **OQ-T13-1:** render + `nginx -t` + proxy container with stand-in backends; no kubelet in Molecule.
- **OQ-T13-2:** official `nginx:alpine` pinned by digest, arm64, root, hostNetwork.
- **OQ-T13-3:** config checksum annotation in the static-pod manifest.
- **OQ-T13-4:** TCP liveness on 7443; omit readiness or document; small resource requests/limits; optional priority class.
- **OQ-T13-5:** proxy before kubeadm; NGINX tolerates absent upstreams; first-node cold start tested later.
- **OQ-T13-6:** `proxy_timeout 1h`; access log off by default.

Until these are locked, Phase 5 cannot proceed with confidence.
