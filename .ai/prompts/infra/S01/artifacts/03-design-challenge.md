# infra · S01 · Phase 3 — Design Challenge

| | |
|---|---|
| **Task** | S1 — Gateway capability proof |
| **Target** | `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md` (Phase 2 TIB) |
| **Date** | 2026-12-26 |

This review challenges the Phase 2 implementation brief before it is frozen. It does not redesign and does not implement. Findings are written for the human owner to fold into the brief in Phase 4.

---

## Findings

### S1-D01 — `RateLimitPolicy` is local per instance; two gateway pods break the per-client limit intent (High)

- **Evidence**: NGINX Gateway Fabric docs list `RateLimitPolicy` as "local rate limiting" (https://docs.nginx.com/nginx-gateway-fabric/reference/api/); the `key` maps to NGINX `limit_req` (https://docs.nginx.com/nginx-gateway-fabric/traffic-management/rate-limit/); `spec/infra/design.md:49-55` (L9) plans two cloudflared copies sending to the gateway's ClusterIP service, which implies ≥2 gateway pods; `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36` (AC2) tests only one pod.
- **Issue**: R26 expects a per-client rate limit across the gateway. With local rate limiting, each gateway pod maintains its own counter. A client routed to different pods can exceed the configured limit by a factor of N. The spike does not test with multiple gateway replicas, so it cannot validate the production behavior.
- **Recommended brief amendment**: Add an AC to run the rate-limit test via the Gateway ClusterIP with **two NGF data-plane pods**. If the limit is per-pod, record that R26 must be reworded to "per gateway instance" or the L9 fallback (Cilium Gateway + dedicated NGINX with shared storage) must be taken.

### S1-D02 — Whether NGF can key rate limits on `CF-Connecting-IP` is still an open question (High)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/00-repository-understanding.md:44-46` lists "I do not know whether NGF at the pinned version can set the client address from `CF-Connecting-IP`"; `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:21-22` states the limit is keyed on the client address from `CF-Connecting-IP`; NGF API docs say `key` can contain "text, variables, and their combination" (https://github.com/nginx/nginx-gateway-fabric/blob/v2.9.0/apis/v1alpha1/ratelimitpolicy_types.go).
- **Issue**: The central risk of the spike is assumed to be solvable, but the TIB does not specify the NGF variable to test (e.g., `$http_cf_connecting_ip`) or how to handle a missing header. If the variable syntax or header normalization differs, the test will fail for a reason unrelated to capability.
- **Recommended brief amendment**: Add explicit test manifests and expected results: set `RateLimitPolicy` key to `$http_cf_connecting_ip`; test requests with header values `1.2.3.4` and `5.6.7.8` from the same source pod; document the exact CRD field and any `zoneSize` required.

### S1-D03 — The spike cannot prove that spoofed `CF-Connecting-IP` is refused at the network (High)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/01-specification-extraction.md:6-7` says "client-supplied `X-Forwarded-For`/`X-Real-IP` are stripped; a spoofed header from a test pod is refused at the network"; `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:9-11` excludes Cilium, NetworkPolicy, cloudflared, and real services.
- **Issue**: AC2/AC3 can prove that NGF *can* use a header as a rate-limit key, but they cannot prove the security contract of R26 ("only when the request came through the tunnel"). In the spike, any pod can set `CF-Connecting-IP` and obtain a separate bucket, because there is no cloudflared to inject the header and no NetworkPolicy to restrict who can reach the gateway.
- **Recommended brief amendment**: State clearly in the brief that S1 validates header-based keying mechanics only; the "refuse spoofed headers" property is deferred to T19 (edge manifests + NetworkPolicy) and R46 (drill).

### S1-D04 — Body-size limits and streaming timeouts belong to two different NGF policy APIs (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36-40` (AC4/AC5) groups body size and streaming timeout under R26; NGINX Gateway Fabric docs: `ClientSettingsPolicy` controls `client_max_body_size` (https://docs.nginx.com/nginx-gateway-fabric/traffic-management/client-settings/); `ProxySettingsPolicy` controls `proxy_read_timeout` and `proxy_buffering` (https://docs.nginx.com/nginx-gateway-fabric/traffic-management/proxy-settings/).
- **Issue**: The TIB conflates client-side settings and proxy-side settings. A reader might try to configure `proxy_read_timeout` in `ClientSettingsPolicy` or `client_max_body_size` in `ProxySettingsPolicy`, leading to invalid manifests.
- **Recommended brief amendment**: Map each AC explicitly: AC4 → `ClientSettingsPolicy.spec.body.clientMaxBodySize`; AC5 → `ProxySettingsPolicy.spec.timeout` (or `proxyReadTimeout`) and `ProxySettingsPolicy.spec.buffering.disable: true`.

### S1-D05 — Testing the 1-hour streaming read timeout literally is not feasible (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:21-22` (inputs: streaming read timeout 1 h); `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:40` (AC5: connection not cut before configured read timeout).
- **Issue**: A spike that waits an hour to prove a timeout is too slow for CI and manual iteration. The test will either use a shorter timeout (not proving the production value) or be skipped.
- **Recommended brief amendment**: Use a reduced timeout (e.g., 10 seconds) for the spike, verify the policy is applied and the connection survives past that point, and record that the production config uses 1 hour. Do not require a literal 1-hour wait.

### S1-D06 — AC5 does not actually test response buffering (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:40-41` (AC5: "bytes arrive as the backend writes them (no buffering) and the connection is not cut"); `ProxySettingsPolicy` docs (https://docs.nginx.com/nginx-gateway-fabric/traffic-management/proxy-settings/).
- **Issue**: AC5 only checks that the connection is not cut. A buffered response could still be delivered late without cutting the connection, so the test would pass even if buffering were enabled. The spike needs to measure inter-byte latency.
- **Recommended brief amendment**: Add a test that sends SSE chunks with a known delay (e.g., 1 s apart) and asserts the client receives each chunk within a small delta (e.g., <200 ms) of the send time. Configure `ProxySettingsPolicy.spec.buffering.disable: true` on `/notifications/*`.

### S1-D07 — Only one rate-limited route is tested (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36-38` (AC2: only `POST /api/v1/verifications`); `spec/infra/requirements.md:74-76` (R26: "per-route request-rate limits ... from config").
- **Issue**: R26 is about config-driven per-route limits. Proving one route does not prove the mechanism works for multiple routes with different limits and different keys.
- **Recommended brief amendment**: Add a second route (e.g., `POST /login` with a different limit) to confirm that limits are scoped per HTTPRoute and do not leak between routes.

### S1-D08 — The TIB does not choose a pinned chart/image version (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/00-repository-understanding.md:40` ("newest release line 2.9"); `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:18-19` ("NGF chart and CRDs at the newest release"); `spec/infra/agents.md` ("Pin versions ... and upgrade them by commit"); `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:41` ("No image or chart from an unpinned `latest`").
- **Issue**: "Newest release line 2.9" is not a pinned version. The brief both requires no unpinned `latest` and proposes using the newest release.
- **Recommended brief amendment**: Select a candidate pinned version before running (e.g., NGF chart `2.9.0`, Gateway API `1.2.1`) and record the exact digests/versions used. The spike's result is what justifies pinning that version, but the spike itself must start pinned.

### S1-D09 — No test for route precedence of `/.well-known/themistra-verification-keys` (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:35` (AC1: verification-keys path reaches crypto stand-in); `spec/infra/design.md:142-145` (open item resolved: crypto keys path must precede auth's `/.well-known/*`); `infra/local/edge/Caddyfile:12` (current local edge still sends all `/.well-known/*` to auth).
- **Issue**: The brief says the path must reach crypto, but it does not describe how the more-specific HTTPRoute will be expressed. If both auth and crypto claim overlapping prefixes, the gateway may route to auth.
- **Recommended brief amendment**: Document the intended HTTPRoute split (exact path match for crypto's key path, prefix match for auth's remaining `/.well-known/*`); add an assertion that `/.well-known/themistra-verification-keys` hits crypto and `/.well-known/openid-configuration` hits auth.

### S1-D10 — Cilium and kube-proxy replacement are out of scope; results may not transfer (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:9-11` (scope excludes Cilium); `spec/infra/design.md:56-58` (L10: production uses Cilium with kube-proxy replacement).
- **Issue**: Source IP preservation, load-balancing behavior, and the ability for NGF to see the real pod IP can differ between kind's default CNI and Cilium. A result that works on kind may not work on the production CNI.
- **Recommended brief amendment**: Add a note that S1 validates NGF in isolation; a follow-up smoke test with Cilium is required in T17/T19 before R26/R27 are declared met.

### S1-D11 — Memory measurement is idle-only (Medium)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:40` (AC6: "NGF's idle memory recorded"); `spec/infra/design.md:231-233` (capacity budget: gateway + cloudflared 400 MiB).
- **Issue**: Idle memory does not represent the gateway under load. Rate-limit zones, active SSE connections, and large bodies can increase NGF memory.
- **Recommended brief amendment**: Record memory after running the rate-limit, body-size, and streaming tests, not just at idle. Compare the peak to the per-pod share of the 400 MiB budget (remembering cloudflared is not running in S1).

### S1-D12 — Cluster deletion on failure loses debuggability (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:40-43` (constraint: "The cluster is deleted at the end even on failure (trap)").
- **Issue**: If an AC fails, the operator cannot inspect pods, logs, or the rendered NGINX config. The run output alone may be insufficient to diagnose a policy rejection or invalid NGINX config.
- **Recommended brief amendment**: Add a `--keep` flag to `run.sh` for debugging and a `--cleanup` default. Before deletion, capture `kubectl logs` for the NGF controller and data plane, the rendered NGINX config (`kubectl exec <ngf-pod> -- nginx -T`), and all policy statuses.

### S1-D13 — No handoff artifact for T02/T19 (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:24-25` (outputs: spike manifests and drill record); `spec/infra/tasks.md:23-25` (T02 creates config schema); `spec/infra/tasks.md:73-75` (T19 installs edge with NGF).
- **Issue**: The spike produces raw artifacts, but the brief does not say how the proven version, CRD versions, and manifest patterns move into the production config and GitOps layer.
- **Recommended brief amendment**: Add an output: a short `handoff.md` (or inline comments in `config/prod.yaml` placeholders) listing the pinned NGF version, Gateway API version, the exact `RateLimitPolicy`/`ClientSettingsPolicy`/`ProxySettingsPolicy` patterns proven, and any limitations.

### S1-D14 — AC3 assumes `X-Forwarded-For` is the only alternative header (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:38` (AC3: client-supplied `X-Forwarded-For`/`X-Real-IP` cannot choose bucket); `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:45-46` (open question: if NGF can only use `X-Forwarded-For`, whether that meets R26).
- **Issue**: If S1 ends up using `X-Forwarded-For` with a trusted source list, AC3 changes from "ignore the header" to "ignore untrusted sources". The brief should not pre-judge the outcome.
- **Recommended brief amendment**: Make AC3 conditional: (a) if using `CF-Connecting-IP`, assert `X-Forwarded-For` is ignored; (b) if using `X-Forwarded-For`, assert that requests from untrusted source IPs use the pod IP as the key and do not choose the bucket.

### S1-D15 — The echo backend image is not named (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:18-19` (dependency: "an arm64 echo image").
- **Issue**: Without a named image, the spike may fail due to lack of arm64 support, wrong default port, or inability to echo request headers.
- **Recommended brief amendment**: Name a candidate image that is known to support arm64 and echo headers, e.g., `mendhak/http-https-echo:31` (multi-arch) or `hashicorp/http-echo`; specify the port and how the test reads echoed headers.

### S1-D16 — Rate-limit burst behavior is unspecified (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36-38` (AC2: 10/min per client); NGINX `limit_req` uses a burst bucket.
- **Issue**: A client sending 10 requests in 1 second may behave differently from a client sending 1 request every 6 seconds. The test pattern determines whether 429 is observed.
- **Recommended brief amendment**: Define the test pattern: send 11 requests as fast as possible and assert the 11th returns 429; then wait 60 seconds and assert the next request is accepted. Optionally test burst tolerance if a burst value is configured.

### S1-D17 — IPv6 client addresses are not tested (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36-38` (AC2 uses different `CF-Connecting-IP` values, no format specified).
- **Issue**: Cloudflare can send IPv6 in `CF-Connecting-IP`. If the NGF key or zone size does not handle IPv6 correctly, IPv6 clients could be mis-bucketed or share a bucket.
- **Recommended brief amendment**: Add a test with IPv6-formatted `CF-Connecting-IP` values and verify separate buckets and correct 429 behavior.

### S1-D18 — No test that rate-limited responses are useful (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:36-38` (AC2 only checks bucket separation).
- **Issue**: R26 implies a well-formed denial. A gateway that silently drops or returns 500 on limit exceed would fail the intent.
- **Recommended brief amendment**: Assert that the 11th request returns HTTP 429 and, if present, a `Retry-After` header. Record the exact response.

### S1-D19 — No test that unrouted paths return 404 for all `/internal/**` and `/actuator/**` (Low)

- **Evidence**: `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md:35` (AC1 lists `/actuator/health` and `/internal/v1/attest` only); `spec/infra/requirements.md:77-78` (R27: 404 for `/internal/**` and `/actuator/**`).
- **Issue**: Testing only two specific paths does not prove the wildcard behavior.
- **Recommended brief amendment**: Test arbitrary paths such as `/actuator/prometheus`, `/internal/v1/watches`, and `/internal/foo` to confirm the catch-all 404.

---

## Open Questions (no LOCKED-decision conflict found)

None of the findings above violate a LOCKED decision or `agents.md`. The main open question is whether NGF can satisfy R26 at all, which is exactly what S1 is meant to answer. The brief should be amended so that S1 does not accidentally report success on a weaker configuration than production requires.

---

## Sources

- `.ai/prompts/infra/S01/artifacts/00-repository-understanding.md`
- `.ai/prompts/infra/S01/artifacts/01-specification-extraction.md`
- `.ai/prompts/infra/S01/artifacts/02-task-implementation-brief.md`
- `spec/infra/design.md`
- `spec/infra/requirements.md`
- `spec/infra/agents.md`
- `spec/infra/tasks.md`
- `infra/local/edge/Caddyfile`
- NGINX Gateway Fabric `RateLimitPolicy` docs: https://docs.nginx.com/nginx-gateway-fabric/traffic-management/rate-limit/
- NGINX Gateway Fabric API reference: https://docs.nginx.com/nginx-gateway-fabric/reference/api/
- NGINX Gateway Fabric `ClientSettingsPolicy`: https://docs.nginx.com/nginx-gateway-fabric/traffic-management/client-settings/
- NGINX Gateway Fabric `ProxySettingsPolicy`: https://docs.nginx.com/nginx-gateway-fabric/traffic-management/proxy-settings/
