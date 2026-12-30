# infra · T19 · Phase 5 — Implementation

Built to the frozen brief (04), D01–D12. Commit f78d6f34.

| Decision | Where |
|---|---|
| D01 layers | `gitops/infrastructure/layers/layers.yaml`: `edge-gateway` after `infra-base`; `edge-routes` after `edge-gateway` and `apps-web` (it grants into `web`, which apps-web creates; it substitutes `apps-values` for Q6's hostnames); `edge-cloudflared` after `edge-routes` and `infra-secret-store` |
| D02–D05 routes and policies | `tools/edge.py`, called by `render.py` (`edge_routes`), writes `edge-routes/generated/routes.yaml` once for every environment and refuses environments that differ |
| D06 NGF | `edge-gateway/release.yaml`: chart and both images by digest; data plane ClusterIP; `rewriteClientIP` XForwardedFor, recursive, trusted `network.pod_cidr`; copies spread on hostname; PDB |
| D07 network | `edge-gateway/network.yaml` (controller), `edge-routes/network.yaml` (data plane), `edge-cloudflared/network.yaml` |
| D08 cloudflared | `edge-cloudflared/cloudflared.yaml`, `secrets.yaml` |
| D09 scrape | `observability/scrape.yaml` job `cloudflared`, vmagent egress in `observability/network.yaml` |
| D10 local | `infra/local/edge/Caddyfile` (keys route first on both sites), `infra/local/compose.yaml` |
| D11 tests | `tools/tests/test_t19_edge.py`; kind stage `edge` in `tools/kind-base-layer.sh`, checker `tools/kind-edge-check.py`; CI matrix |

**Corrections to the brief, made while building:**
- **B1.** The Gateway API CRDs live in `edge-gateway/vendored/`, which is new. In `generated/`, render would call the file an orphan. Outside both, `check_literals` flags the CRDs' own version strings (13 hits). `vendored/` is exempt in `check_literals`, and the file's sha256 (after the 3-line header) is pinned in `versions.gateway_api_sha256`.
- **B2.** kubeconform has no schemas for CRDs or the Gateway API and NGF kinds. They are added to the skip list in CI and in the local lint script, as T20–T22 did for theirs.
- **B3.** kube-linter requires `unhealthyPodEvictionPolicy` on the cloudflared PDB. It is set to `AlwaysAllow`, as in the services.
- **B4.** T17's substitution test confined `owner_*_hostname` to `gitops/apps/`. It now also allows `gitops/infrastructure/edge-routes/`.
- **B5.** The design's auth row wraps over two lines. The test's parser carries such lines.

**Measured while building:**
- Caddy, both sites: the keys path goes to crypto, `/.well-known/openid-configuration` to auth (app) and 404 (verify).
- NGF's chart renders, all of its pods pass the restricted check, and the NginxProxy holds the substituted values.
- The static test fails on a removed keys route and on a doubled rate. Both probes were reverted, and render `--check` is clean after.

**Checks:** tools 200 passed, 9 skipped; CDK 138; render `--check`, check_literals, check_workflow_pins 0; kubeconform 288 resources, 0 errors; kube-linter clean; conftest 1848/1848; shellcheck clean.
