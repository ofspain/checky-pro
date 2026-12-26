# infra · S01 · Phase 1 — Specification Extraction

## Business Rules

- **R26.** Per-route request-rate limits, body-size limits and timeouts from config, keyed on the client address.
  Only cloudflared reaches the gateway; the client address comes from `CF-Connecting-IP`; client-supplied
  `X-Forwarded-For`/`X-Real-IP` are stripped; a spoofed header from a test pod is refused at the network.
- **R27.** Routes are exactly design §4c, including `/.well-known/themistra-verification-keys` → crypto; actuator and
  `/internal/**` answer 404.
- **R28** (context only). Two cloudflared copies; the gateway must not depend on which one a request came through.

## Locked Decisions

- **L9.** Cloudflare Tunnel → NGINX Gateway Fabric (Gateway API) → services; if NGF's rate limiting cannot meet R26
  at the pinned version (proved in S1), the fallback (Cilium Gateway API + a dedicated NGINX for limits) goes to
  the owner.
- **L10** (context). Cilium is the production CNI; the spike runs on kind's default CNI, so the NetworkPolicy half of
  R26 is out of S1 (it is proved in T19/R46).
- **L16.** Limits, sizes and timeouts are config values.
- agents.md: pin versions; arm64; measure before writing; results under `infra/platform/drills/`.

## Files involved

- New: `infra/platform/spikes/s1-gateway/` (kind config, manifests, `run.sh`), `infra/platform/drills/2026-12-26-s1-gateway.md`.
- Read: `infra/local/edge/Caddyfile`, `spec/infra/design.md` §4c.

## Dependencies

- kind, helm (to install), Docker, NGF chart and CRDs at the newest release, Gateway API CRDs at the version NGF
  requires, an echo backend image (arm64) that returns request headers.

## Acceptance Criteria (what S1 must show, from the task statement)

- **AC1 (R27):** every §4c route reaches its backend; an unrouted path, `/actuator/health` and `/internal/v1/attest`
  answer 404; the verification-keys path reaches the crypto stand-in, not the auth one.
- **AC2 (R26):** a per-route rate limit on `POST /api/v1/verifications`, keyed on the client address, gives two
  different clients (different `CF-Connecting-IP`, same source pod) separate buckets.
- **AC3 (R26):** a client-supplied `X-Forwarded-For`/`X-Real-IP` cannot choose the bucket or reach the backend.
- **AC4 (R26):** a body-size limit refuses an oversized body with 413 on the limited route.
- **AC5 (design §4c):** `/notifications/*` streams: bytes arrive as the backend writes them (no buffering) and the
  connection is not cut before the configured read timeout.
- **AC6:** NGF's idle memory recorded against design §4e.
- **AC7:** the versions used are recorded for pinning.

## Tests required

- The spike's recorded run (package.md §8 "Live"); no static gate is created by a spike.

## Open Questions

- None blocking. If AC2/AC3 cannot be met with `CF-Connecting-IP`, the finding is whether `X-Forwarded-For` with
  trusted cloudflared addresses meets R26's intent; that is a spec amendment for the owner, not a silent change.
