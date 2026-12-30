# infra · T19 · Phase 2 — Task implementation brief

## Layers (L14)

| Layer | Namespace | Holds | After |
|---|---|---|---|
| `edge-gateway` | `nginx-gateway` | The Gateway API CRDs (standard channel, vendored from NGF's `config/crd/gateway-api/standard?ref=v2.9.2`, one generated file) and the NGF chart 2.9.2. The chart carries the controller and data-plane images by digest, `nginx.replicas: ${edge_gateway_copies}`, a ClusterIP service, and `nginx.config.rewriteClientIP` set to XForwardedFor, recursive, trusting `${kubernetes_pod_cidr}`. It also sets resources and the restricted security context. | `infra-base` |
| `edge-routes` | `gateway` | The Gateway `edge` (listeners `app` and `verify` on 80, hostnames from apps-values, Q6); the HTTPRoutes; the policies; the data plane's CNP | `edge-gateway` |
| `edge-cloudflared` | `cloudflared` | Deployment ×`${edge_cloudflared_copies}`, PDB, ExternalSecret (the tunnel token), CNP | `edge-routes`, `infra-secret-store` |

**P01 — routes.** S1's eleven routes, from design §4c, plus two more on the app host:
- The two hosts become the listeners' hostnames.
- `app-verifications` (Exact `/api/v1/verifications`) and its trailing-slash twin are added on the app host. Otherwise the app host's `/api/v1/*` reaches the limited path unlimited (G4, OQ-T19-2).
- There is no S1 control route.
- The routes file is written by hand from design §4c. The static test re-derives the expected table from design.md's text and compares (expected values never come from the file under test).

**P02 — limits (R26, OQ-T02-3).** `edge.gateway_limits` gets a new schema. T02's `method` field is dropped: S1 measured that a method-split route is never programmed, and a limit on an `Exact` route covers all methods. Each entry has:
- `hosts`;
- `path`, with the trailing-slash twin implied;
- `requests_per_minute`, the intended rate across all copies;
- `burst`;
- `body_kib` (optional, never 1024).

render writes `gitops/infrastructure/edge-routes/generated/policies.yaml`:
- one `RateLimitPolicy` per entry, targeting the Exact route and its twin on each host, with rate = intended ÷ `gateway_copies` (render refuses a rate that does not divide evenly);
- a `ClientSettingsPolicy` per route that has `body_kib`.

**Proposed values (OQ-T19-1):**

| Name | Hosts | Path | Intended rate | Body | Why |
|---|---|---|---|---|---|
| `verifications` | verify, app | `/api/v1/verifications` | 10/min | 64 KiB | matches R25; the request is a small JSON body |
| `login` | app | `/login` | 30/min | 64 KiB | the credential and MFA form posts; S1's figure |
| `token` | app | `/oauth2/token` | 60/min | 64 KiB | merchant API-key exchanges; well above a normal client |

These are proposals, not measurements: no production traffic exists, and the owner freezes them here (OQ-T02-3).

**P03 — the key-change trap (S1).** Each policy's name ends in the first 8 hex characters of the SHA-256 of its key (`…-k1a2b3c4d`), so changing the key renames the policy. That is structural, which replaces S1's suggested git-diff CI check. A static test asserts the suffix matches the key.

**P04 — streaming.** A `ProxySettingsPolicy` on `/notifications/*` turns buffering off and sets a read timeout of `edge.notifications_read_timeout_seconds` (3600; design §4c says "no read timeout under 1 h").

**P05 — network (R18, R26, design §4c).**
- **Data plane (namespace `gateway`):**
  - ingress only from `cloudflared` pods on 80;
  - egress to the five backends' app ports, plus crypto:8080 (G1), and to the NGF controller's agent port;
  - no DNS (NGINX proxies to endpoint IPs).
- **Controller (namespace `nginx-gateway`):**
  - ingress from the data plane on its agent port;
  - egress to the API server.
- **cloudflared:**
  - egress to DNS, `toFQDNs` `region1.v2.argotunnel.com` and `region2.v2.argotunnel.com` on 7844 (TCP and UDP, QUIC), `api.cloudflare.com` on 443, and the gateway on 80;
  - ingress from vmagent on 2000.

  Port 7844 is Cloudflare's documented tunnel port. It must be measured live ([L]); the kind stage cannot reach Cloudflare.

**P06 — cloudflared.** Its pod spec:
- image `cloudflare/cloudflared:2026.12.2@sha256:1984c699…` (multi-arch, arm64 included; measured);
- command `tunnel --no-autoupdate --metrics 0.0.0.0:2000 run --token-file /etc/cloudflared/token` (`--token-file` measured in `--help`);
- the token comes from ESO, at `${ssm_parameter_path}cloudflare/tunnel-token` (G3, OQ-T19-3: T18 writes it there);
- readiness `/ready` on 2000;
- a hostname spread with DoNotSchedule, and a PDB with minAvailable 1;
- restricted, read-only root;
- memory from config.

The tunnel's ingress rules (host to `http://edge-nginx.gateway.svc:80`) are remote-managed by T18. This brief fixes that origin URL as the T18 contract.

**P07 — observability (T23).** `scrape.yaml` gains a `cloudflared` job on port 2000, with vmagent's egress to match, so `TunnelConnectorsDown` becomes live. Vector already counts `[emerg]` lines in `gateway`.

**P08 — local edge.** In the Caddyfile:
- `handle /.well-known/themistra-verification-keys { reverse_proxy crypto:8080 }` goes on both sites, ahead of `@auth`;
- this is measured with `caddy adapt` and real requests in docker;
- compose's `KMS_PUBLIC_KEYS_URL` becomes `http://localhost:8080/.well-known/themistra-verification-keys`, the public site's URL on the host.

**P09 — config.**
- `kubernetes.pod_cidr` `10.244.0.0/16` (task 14's kubeadm `podSubnet`), outside both VPC CIDRs.
- `edge.gateway_limits` as in P02.
- `edge.notifications_read_timeout_seconds` 3600.
- `edge.memory_mib` per component: controller 128, data plane 96, cloudflared 64. design §4e's 400 MiB for gateway ×2 and cloudflared ×2 holds (96·2 + 64·2 = 320). The controller is extra.
- `versions.cloudflared` and its digest.

**P10 — tests (lean).**
- **Static (`test_t19_edge.py`):**
  - the route table re-derived from design §4c's text equals the routes, including the 404 set;
  - the policies equal config ÷ copies;
  - each policy's name suffix is its key's hash.
- **Kind stage `edge`:**
  - Backends are agnhost stand-ins in the five namespaces, behind **the real T22 network.yaml files**, so the services' CNPs are under test.
  - A test pod in `cloudflared` sends through the Gateway's Service.
  - It checks: AC1 routes and 404s; AC2 limits per copy, the twin, and no-XFF; AC3 a 256 KiB-class body and streaming; AC4 a pod outside `cloudflared` is refused at the network; AC5 `X-Real-IP`; AC6 `nginx -t` on each copy and no `[emerg]`; the data plane under restricted Pod Security; memory.
  - The streaming stand-in is chunked `text/event-stream` (python by digest), the framing `SseEmitter` uses. The real notification service is [L] in T24.
- **[L]:**
  - cloudflared connects; the R28 kill drill;
  - Cloudflare's own XFF;
  - 7844 egress.

## Open questions for the owner

| # | Question | Recommendation |
|---|---|---|
| OQ-T19-1 | The per-route limits (P02 table) | **(a)** the three proposed |
| OQ-T19-2 | Limit `/api/v1/verifications` on the app host too | **(a)** yes. Otherwise the app host bypasses the gateway's limit. |
| OQ-T19-3 | The tunnel token's SSM name | **(a)** `<ssm_parameter_path>cloudflare/tunnel-token`, written by T18 |
