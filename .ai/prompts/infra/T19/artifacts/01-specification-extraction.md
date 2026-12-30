# infra · T19 · Phase 1 — Specification extraction

## Requirements in scope

| ID | What it binds T19 to | Tags |
|---|---|---|
| R26 | Per-route request-rate limits, body-size limits and timeouts, all from config (design §4c), keyed on the client address. Only cloudflared pods can reach the gateway (NetworkPolicy). The client address comes from `X-Forwarded-For`, trusting only cloudflared's addresses, read recursively (`NginxProxy.spec.rewriteClientIP`, mode `XForwardedFor`). Limits are keyed on `$binary_remote_addr`, never an empty key, and backends get the client as `X-Real-IP`. Each rate is the intended rate divided by the gateway copies. A spoofed header from a test pod is refused at the network. | [S][L] |
| R27 | Route exactly design §4c's paths on two hosts (app, verification), including the Exact `/.well-known/themistra-verification-keys` to crypto ahead of auth's `/.well-known/*`. 404 for `/actuator/**`, `/internal/**` and anything unlisted. The keys URL embedded in receipts returns the current verification keys. | [S][L] |
| R28 | Two cloudflared copies on different nodes; stopping either does not interrupt service | [L] |
| R18 | default deny, and each workload allowed exactly design §4c's flows | |
| R19 | Pod Security restricted for every workload pod | |
| R21 | the tunnel credential lives in SSM, never in the repository | |
| R30 | requests, memory limit = request, probes, PDB (cloudflared and the gateway) | |
| R15 | public traffic enters only through the tunnel (T19 adds no other entry: the gateway Service is ClusterIP) | [L] |
| R46 | the drills: tunnel copy kill, header spoofing (task 26) | [L] |

## LOCKED decisions and standing rules

- **L9.** Cloudflare Tunnel → NGINX Gateway Fabric (Gateway API) → services. Two cloudflared copies send to the gateway's ClusterIP service.
  - S1's rules: one `Exact` route per limited path; a rate-limit key change takes a new policy name; never test a body limit equal to 1 MiB.
- **L14.** Flux layers with `dependsOn`.
- **design §4c:**
  - the routes, verbatim;
  - the allowed flows: `cloudflared -> gateway:80`; `gateway -> auth:8080, payment:8083, notification:8082, frontend:8080, landing:8080`;
  - cloudflared's internet egress to the named argotunnel and API hosts only.
- **design §4e:** gateway ×2 and cloudflared ×2 within 400 MiB.
- **design §6:** `gitops/infrastructure/gateway`, `…/cloudflared`.
- **agents.md:**
  - pin every chart and image in config, arm64;
  - no tunnel credential or token in git;
  - measure before writing it down;
  - [L] items need a live check.
- **OQ-T02-3 (a):** T19's brief proposes the per-route limits, and the owner freezes them.

## Named tests (package.md §8)

| Layer | Check |
|---|---|
| Edge | **`nginx -t` on the rendered NGINX config.** (The Cloudflare plan is T18's.) |
| Kubernetes | kubeconform, kube-linter, conftest; the Flux tree reconciled in kind |

## Acceptance criteria (derived)

| AC | Requirement | Criterion |
|---|---|---|
| AC1 | R27 | **Routes** (from design §4c's text): every route reaches its backend on its host, and every unlisted path answers 404, including `/actuator/*`, `/internal/*` and the cross-host paths. The keys path reaches crypto on both hosts. |
| AC2 | R26 | **Limits** come from config, are keyed on the rewritten client, and each rate is the intended rate divided by `gateway_copies`. The trailing-slash twin shares the bucket. A request with no XFF is keyed on its peer. |
| AC3 | R26 | **Body and streaming:** the body limit gives 413 above and 200 below (not 1 MiB). `/notifications/*` streams through NGF unbuffered against the **real** notification service (S1's handoff). |
| AC4 | R26 / R18 | **Network:** only cloudflared's identity reaches the gateway; another pod is refused at the network, so its spoofed XFF never arrives. The gateway reaches exactly the backends. |
| AC5 | R26 | **Backends** receive the client in `X-Real-IP`. |
| AC6 | §8 | **NGINX config:** `nginx -t` passes on each data-plane copy, and no `[emerg]` is logged. |
| AC7 | R28 / R21 / R30 | **cloudflared:** two copies spread across nodes, with a PDB and probes. The token comes from SSM via ESO. Egress goes to the named hosts only. Live connection and the kill drill are [L]. |
| AC8 | task statement | **Local edge:** the Caddyfile routes the exact keys path to crypto on both sites, before auth's `/.well-known/*`. compose's `KMS_PUBLIC_KEYS_URL` is the public site's URL. |
| AC9 | S1 handoff | **CI:** a `RateLimitPolicy` whose `key` changed without a new name fails. |
| AC10 | T23 | **Observability:** cloudflared's metrics are scraped (`TunnelConnectorsDown`), and the gateway's `[emerg]` lines are counted (`NginxReloadFailed`, already in Vector). |

## Gaps in the spec

- **G1.** The allowed-flows list omits `gateway -> crypto:8080`, which the keys route (R27, design §4c) needs. crypto's CNP already admits `gateway`. Phase 12 amends the flow list.
- **G2.** No per-route rates are given besides R25's (OQ-T02-3: T19 proposes them).
- **G3.** T18's tunnel-credential parameter has no name in the spec.
- **G4.** Whether the app host's `/api/v1/verifications` is limited is not said. R25 (Cloudflare) limits the path on every host it matches.
