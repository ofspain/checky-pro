# infra · S01 · Phase 5 — Implementation Plan

Files (all new): `infra/platform/spikes/s1-gateway/{kind.yaml, backends.yaml, gateway.yaml, routes.yaml,
policies-a.yaml, policies-b.yaml, run.sh, sse.py}`, `infra/platform/drills/2026-12-26-s1-gateway.md` (+ captures).

1. `kind.yaml`: one node, `kindest/node` image pinned by digest to the kind release installed.
2. Install Gateway API CRDs and NGF 2.9.2 (helm OCI chart, `--version 2.9.2`), `nginx.replicas` 2 (AC2b).
3. `backends.yaml`: stand-ins `auth`, `crypto`, `payment`, `frontend`, `landing` (echo image, distinct
   `ECHO_BACK_TO_CLIENT`-style label via env so the response names the stand-in) and `notification` (sse.py).
   Service ports match production (8080, 8080, 8083, 8080, 8080, 8082).
4. `gateway.yaml`: Gateway class `nginx`, two listeners by hostname (`app.example.test`, `verify.example.test`).
5. `routes.yaml`: §4c routes per hostname; crypto `Exact` keys path; no route for actuator/internal (default 404).
6. `policies-a.yaml`: RateLimitPolicy on the verifications route (key `$http_cf_connecting_ip`, 10r/m, burst 0) and
   on `/login` (key same, 30r/m); ClientSettingsPolicy body 1 MiB on the verifications route; ProxySettingsPolicy
   on the notifications route (buffering off, read timeout 15 s).
   `policies-b.yaml`: same with key `$binary_remote_addr` plus NginxProxy `rewriteClientIP` XForwardedFor, trusting
   the client pod's IP only.
7. `run.sh`: create cluster → install → apply → wait Ready → client pod (curl image) → assertions per AC with
   PASS/FAIL lines → apply variant b → its assertions → `kubectl top`/cgroup memory → captures (`nginx -T`, logs,
   policy status) → delete cluster (trap; `--keep` skips). Exit non-zero on any FAIL.
8. Run it; write the drill record from its output.

Risks: memory beside the local stack (one node, NGF ≈ few hundred MiB); `rejectCode` field may not exist (then
record 503); `kubectl top` needs metrics-server — read cgroup memory from the node instead.
