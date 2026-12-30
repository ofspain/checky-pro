# infra · T19 · Phase 0 — Repository understanding

T19, Edge: NGINX Gateway Fabric, the Gateway and the routes of design §4c, with limits and timeouts (R26, R27),
cloudflared ×2 (R28), and the verification-keys route in the local Caddyfile. Started 2026-12-30 at the owner's
request ("yes, start task 19"), while T21–T23's kind runs finish. T18 (the Cloudflare tool, which writes the tunnel
credential) is not built.

## What exists that T19 touches

| Thing | State | Where |
|---|---|---|
| S1, the gateway spike | **PASS, 113/113** on NGF 2.9.2 in kind. It proved routes, limits (variant b: XFF rewrite from trusted peers, `$binary_remote_addr`), body size, streaming, per-copy buckets and spoofing. | `drills/2026-12-26-s1-gateway.md`; manifests in `spikes/s1-gateway/` (routes as JSON, 12 HTTPRoutes) |
| S1's handoff to T19 | variant b; one `Exact` route per limited path; trailing-slash twin under the same `RateLimitPolicy`, plus its own `ClientSettingsPolicy`; a key change renames the policy, plus a CI check over the gitops diff; `/notifications/*` needs a `ProxySettingsPolicy` (buffering off, long read timeout), re-measured against the real service; `trustedAddresses` by the cloudflared pods' CIDR, with the NetworkPolicy as the boundary; the chart's `NginxProxy` is `ngf-proxy-config`; never test a 1 MiB body | same |
| Pins | `versions.ngf` 2.9.2, `ngf_controller_digest`, `ngf_dataplane_digest` (S1). **No cloudflared pin.** The Gateway API CRDs come from NGF's `config/crd/gateway-api/standard?ref=v2.9.2`. | `config/*.yaml` `versions` |
| Edge config | `edge.gateway_copies` 2, `cloudflared_copies` 2, `gateway_limits: {}`. OQ-T02-3 was frozen to (a): **T19's brief proposes the per-route limits**, and the owner freezes them. `cloudflare.verifications_rule` (R25) belongs to T18. | `config/*.yaml` |
| Services' ingress | auth, crypto, payment, notification and web (frontend 8080, landing 8080) already admit namespace **`gateway`** on their app ports | `gitops/apps/*/network.yaml`, `apps/web/web.yaml` (T22) |
| Receipt keys URL | prod: payment's `KMS_PUBLIC_KEYS_URL` = `https://${owner_verification_hostname}/.well-known/themistra-verification-keys` (T22). Local: `infra/local/compose.yaml:204` points at `http://crypto:8080/…` (internal). | |
| Local edge | `infra/local/edge/Caddyfile`. The app site (`:80`, `:5173`) sends `/.well-known/*` to auth, so the keys path goes to auth. The public site (`:8080`, host port 8080) has no keys route. | |
| Observability (T23) | Vector counts `[emerg]` lines from pods in namespace `gateway` (NginxReloadFailed). `TunnelConnectorsDown` reads `cloudflared_tunnel_ha_connections` and is **inert until T19 adds a cloudflared scrape job**, plus vmagent's egress and cloudflared's ingress. | `observability*/` |
| Allowed flows | design §4c: `cloudflared -> gateway:80`; `gateway -> auth:8080, payment:8083, notification:8082, frontend:8080, landing:8080`. cloudflared's egress: `region1.v2.argotunnel.com`, `region2.v2.argotunnel.com`, `api.cloudflare.com`. **The gateway → crypto:8080 flow (the keys route) is missing from the flow list**, although crypto's CNP admits `gateway`. | design §4c |
| Capacity | design §4e: gateway ×2 + cloudflared ×2 = 400 MiB. S1 measured each data plane at 34–37 MB and the controller at 37 MB. | |
| Layout | design §6 names `gitops/infrastructure/{…gateway,cloudflared…}` | |
| Kind harness | `tools/kind-base-layer.sh`, with stages postgres, kafka, apps, observability; Cilium; Flux from an OCI artifact; ESO's fake SSM | T17–T23 |

## Patterns to follow (from T17–T23)

- **Layers:**
  - one Flux Kustomization per layer in `layers.yaml`, with `dependsOn` (L14);
  - values substituted from `platform-values`;
  - charts as HelmReleases pinned `tag@digest`.
- **Namespaces:** restricted Pod Security plus a default-deny NetworkPolicy (R18, R19); Cilium policies per component, `toFQDNs` for internet hosts.
- **Secrets:** SSM to ESO to a Secret, never in git (R21). Kind uses ESO's fake provider.
- **Lean tests (owner):** one real kind stage, a static test whose expected values come from the spec text, lint (kubeconform, kube-linter and conftest over `tools/flux-substitute.py`'s copy), and the existing suites.

## Unknowns

- **The tunnel credential's SSM name.** T18 writes it and is not built. T19 must define the name, and T18 must write it there.
- **cloudflared in kind.** It cannot reach Cloudflare. Its live behaviour (R28, two connectors, a stop without interruption) is [L]. The kind stage can only stand in pods with cloudflared's identity.
- **The per-route rates.** The spec has none besides R25. I do not know the measured local traffic; the brief proposes values (OQ-T02-3).
- **The app host's `/api/v1/verifications`.** It reaches payment through `/api/v1/*`. The spec does not say whether that path is limited on the app host too.
