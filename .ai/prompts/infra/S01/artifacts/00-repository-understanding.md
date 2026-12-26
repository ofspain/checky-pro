# infra · S01 · Phase 0 — Repository Understanding

## 1. Architecture summary (what this spike sits in front of)

- **Edge today:** `infra/local/edge/Caddyfile`, two sites. App site (`:80`/`:5173`): auth paths → `auth:8080`,
  `/api/v1/*` → `payment:8083`, `/notifications/*` → `notification:8082` with `flush_interval -1` (SSE, no
  buffering), `/app*` → frontend dev server, `/`, `/logo.png`, `/r/*` → static landing; else 404. Verification
  site (`:8080`): `/api/v1/verifications[/*]` → payment, landing paths, else 404.
- **Production target (spec/infra design L9):** Cloudflare Tunnel (cloudflared ×2) → NGINX Gateway Fabric (Gateway
  API `HTTPRoute`s) → services. Routes are design §4c, which adds `/.well-known/themistra-verification-keys` →
  `crypto:8080` ahead of auth's `/.well-known/*` (review F25).
- **Services behind it:** auth 8080, crypto 8080, payment 8083, notification 8082 (SSE at `/notifications/*`),
  frontend static. None of them is needed for this spike: echo backends stand in.

## 2. Existing code this task touches

- Nothing exists under `infra/platform/` (measured: directory absent). S1 creates only
  `infra/platform/spikes/s1-gateway/` (manifests, a run script) and `infra/platform/drills/2026-12-26-s1-gateway.md`.
- Read-only inputs: `infra/local/edge/Caddyfile`, `spec/infra/design.md` §4c.

## 3. Established patterns to follow

- Scripts in `infra/local/bin/` are POSIX shell with `set -eu`; the spec's own rules (`spec/infra/agents.md`):
  pin versions, arm64, measure before writing, no secrets, results recorded under `infra/platform/drills/`.
- Commit messages with `git commit -F -` and a quoted heredoc; push after each commit.

## 4. Testing conventions

- No JUnit/Testcontainers here. A spike's evidence is a recorded live run: the exact commands, versions and
  observed responses (status codes, `429` counts, headers echoed by the backend, streaming timing).

## 5. Tools and facts, measured 2026-12-26

| Item | State |
|---|---|
| Docker | 29.6.2, aarch64, 7.75 GiB VM (local stack uses about 4 GiB) |
| kubectl | v1.36.1 |
| kind, helm | **not installed** (Homebrew available) |
| cloudflared | not installed; not needed (the spike sends requests the way cloudflared would) |
| NGINX Gateway Fabric | newest release line 2.9 per the NGINX blog; `RateLimitPolicy` (`gateway.nginx.org/v1alpha1`) attaches to Gateway or HTTPRoute and maps to `limit_req`, keyed on **`$binary_remote_addr`** in the documented example (docs.nginx.com/nginx-gateway-fabric/traffic-management/rate-limit/) |

## 6. Known gaps / unknowns

- **The client address.** Behind cloudflared, `$remote_addr` is the cloudflared pod. A limit keyed on it puts
  every visitor in one bucket. I do not know whether NGF at the pinned version can set the client address from
  `CF-Connecting-IP`, or only from `X-Forwarded-For`/PROXY protocol (its `NginxProxy` "rewrite client IP"
  setting), nor whether `RateLimitPolicy`'s key can be set. This is the spike's central question.
- I do not know whether `ClientSettingsPolicy` sets body size per route, nor how NGF disables response buffering
  and read timeouts for one route (`/notifications/*`).
- I do not know NGF's memory footprint at idle (design §4e budgets 400 MiB for gateway ×2 + cloudflared ×2).
