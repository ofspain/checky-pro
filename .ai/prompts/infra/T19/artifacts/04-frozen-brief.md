# infra · T19 · Phase 4 — Frozen brief

Frozen on the recommended defaults (owner practice; the owner asked to start T19 on 2026-12-30). OQ-T19-1 (a),
OQ-T19-2 (a), OQ-T19-3 (a).

| # | Decision |
|---|---|
| D01 | **Layers:** `edge-gateway` (namespace `nginx-gateway`: the vendored Gateway API CRDs and NGF 2.9.2) after `infra-base`; `edge-routes` (namespace `gateway`) after it, substituting apps-values (Q6 hostnames, as T22); `edge-cloudflared` (namespace `cloudflared`) after `edge-routes` and `infra-secret-store`. All three namespaces are restricted with default deny. |
| D02 | **Routes:** S1's routes with the hosts from apps-values, plus `app-verifications` (Exact) and its twin on the app host. The static test derives the expected table from design §4c's text. |
| D03 | **Limits:** new `edge.gateway_limits` schema (`hosts`, `path`, `requests_per_minute`, `burst`, `body_kib`; no `method`). The values are `verifications` 10/min (both hosts, 64 KiB), `login` 30/min (64 KiB) and `token` `/oauth2/token` 60/min (64 KiB). render writes the policies: rate ÷ `gateway_copies`, refusing an uneven division; twins under the same RateLimitPolicy; one ClientSettingsPolicy per route. |
| D04 | **Key safety:** each RateLimitPolicy name ends in `-k<sha256(key)[:8]>`; the static test checks it (C7). |
| D05 | **Streaming:** a ProxySettingsPolicy on `/notifications/*`: buffering off, read timeout `edge.notifications_read_timeout_seconds` (3600). |
| D06 | **NGF values:** images by digest; `nginx.replicas` from config; ClusterIP; `rewriteClientIP` XForwardedFor, recursive, trusting `kubernetes.pod_cidr` (new, 10.244.0.0/16; task 14 must use it, C5); data-plane resources, PDB (minAvailable 1) and hostname spread; controller resources. |
| D07 | **Network:** data plane in from `cloudflared` on 80, out to the five backends, crypto 8080, kube-dns and the controller on 8443. Controller in from `gateway` on 8443, out to the API server and DNS. cloudflared out to DNS, the two argotunnel hosts on 7844 TCP/UDP, `api.cloudflare.com` 443 and the gateway on 80; in from vmagent on 2000. |
| D08 | **cloudflared:** 2026.12.2 by digest, two copies with a hostname spread and a PDB, `--token-file` from ESO at `${ssm_parameter_path}cloudflare/tunnel-token` (T18 writes it), metrics on 2000, readiness `/ready`, restricted. Origin contract for T18: `http://edge-nginx.gateway.svc:80`. |
| D09 | **Observability:** a cloudflared scrape job and vmagent egress (T23's TunnelConnectorsDown goes live). |
| D10 | **Local edge:** the keys route first on both Caddy sites (C1, measured), and compose's `KMS_PUBLIC_KEYS_URL` = `http://localhost:8080/.well-known/themistra-verification-keys`. |
| D11 | **Tests (lean):** `test_t19_edge.py` (routes against design text; policies against config; hash suffix), and the kind stage `edge` per brief P10 (stand-in backends behind T22's real CNPs; a stand-in client in `cloudflared`; `nginx -t`; restricted data plane; memory). [L]: cloudflared live, R28 kill, Cloudflare's XFF, 7844. |
| D12 | **Phase 12:** the design §4c flow list gains `gateway -> crypto:8080` (G1). |
