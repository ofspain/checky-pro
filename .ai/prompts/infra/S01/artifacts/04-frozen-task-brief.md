<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# infra · S01 · Phase 4 — Frozen Brief

**Frozen on the defaults** (owner practice: freeze on the recommended option and continue; nothing here touches a
LOCKED decision). The Phase 2 brief stands except where amended below.

## 1 · Kimi's findings (03-design-challenge.md), each checked

Facts checked against the NGF v2.9.2 docs (docs.f5.com/nginx-gateway-fabric/2/…, 2026-12-26): `RateLimitPolicy`
(`gateway.nginx.org/v1alpha1`) has `spec.rateLimit.local.rules[]` {`zoneSize`, `key`, `rate`, `burst`} and attaches
to Gateway/HTTPRoute; `ClientSettingsPolicy` has `spec.body.maxSize` and a singular `targetRef`;
`ProxySettingsPolicy` exists with `spec.buffering` and `spec.timeout`; `NginxProxy.spec.rewriteClientIP` has modes
`ProxyProtocol` and `XForwardedFor` only, with `trustedAddresses` and `setIPRecursively` — **no arbitrary header such
as `CF-Connecting-IP`**. The reject status code and `rejectCode` placement were only in a summary of the API page:
measured in the run.

| ID | Verdict | Amendment |
|---|---|---|
| D01 per-pod limits | **Accepted** | AC2b: two NGF data-plane copies behind one Service; record whether the limit is per copy. Expected yes (`local`, `limit_req`). If so the finding goes to the spec as an R26 wording (limit per gateway copy, set to the intended rate ÷ copies), with Cloudflare's rule (R25) the strict edge limit |
| D02 key variable | **Accepted** | AC2 runs two variants: **(a)** `key: "$http_cf_connecting_ip"` with no client-IP rewrite; **(b)** `rewriteClientIP: {mode: XForwardedFor, trustedAddresses: [pod CIDR], setIPRecursively: true}` with `key: "$binary_remote_addr"`. Client values `198.51.100.1`, `198.51.100.2`, from one source pod |
| D03 spoofing | **Accepted** | S1 proves keying mechanics only. Refusing a spoofed header is NetworkPolicy (only cloudflared reaches the gateway) plus Cloudflare overwriting `CF-Connecting-IP` at its edge; proved in T19 and R46 |
| D04 two policy APIs | **Accepted** | AC4 → `ClientSettingsPolicy.spec.body.maxSize`; AC5 → `ProxySettingsPolicy` buffering off and `spec.timeout` read |
| D05 1-hour wait | **Accepted** | read timeout 15 s in the spike; the stream must survive 25 s of 1 s events and be cut by an idle period over 15 s; production value 1 h recorded |
| D06 buffering not tested | **Accepted** | AC5 asserts each of 5 events, sent 1 s apart, arrives within 300 ms of its send time |
| D07 one limited route | **Accepted** | second route `POST /login` at a different rate; the two buckets must not interact |
| D08 unpinned | **Accepted** | NGF **2.9.2** (chart and CRDs at `ref=v2.9.2`); Gateway API CRDs from NGF's own `config/crd/gateway-api/standard?ref=v2.9.2`; exact versions and image digests recorded |
| D09 route precedence | **Accepted** | crypto's route uses `Exact` `/.well-known/themistra-verification-keys`; auth uses `PathPrefix` `/.well-known`; assert keys → crypto and `/.well-known/openid-configuration` → auth (Gateway API: Exact outranks PathPrefix) |
| D10 Cilium | **Accepted** | recorded as a limitation: re-checked with Cilium in T19 |
| D11 idle memory | **Accepted** | memory read after all tests as well as at idle |
| D12 debuggability | **Accepted** | `run.sh --keep`; before deletion capture controller and data-plane logs, `nginx -T`, and policy statuses into the drill folder |
| D13 handoff | **Accepted** | the drill record ends with a "Handoff to T02/T19" section: versions, the proven manifest patterns, limits |
| D14 conditional AC3 | **Accepted** | (a) `X-Forwarded-For` sent by the client does not change the bucket; (b) a request from an untrusted source is keyed on the peer address whatever its headers say. In the spike "untrusted" is a pod outside the trusted CIDR — on one kind node every pod shares a CIDR, so (b)'s untrusted case uses a trusted list naming the client pod's IP only, and a second pod as the untrusted one |
| D15 echo image | **Accepted** | `mendhak/http-https-echo` pinned by tag and digest (multi-arch, echoes headers as JSON, port 8080); a 15-line Python SSE stand-in (`python:3.13-alpine`) for notification |
| D16 burst | **Accepted, corrected** | Kimi's "11 fast requests, the 11th refused" is not how `limit_req` works: 10r/m admits one request per 6 s, and with `burst` 0 the **second** fast request is refused. Test: `burst` 0 — first accepted, second refused at once, one more accepted after 6 s. Whether a burst is admitted at once or queued depends on `nodelay`, which the policy fields above do not show: recorded from `nginx -T` |
| D17 IPv6 | **Accepted** | variant (a) also with `2001:db8::1` / `2001:db8::2` |
| D18 refusal shape | **Accepted** | the refusal status and headers are recorded; `rejectCode` 429 configured if the field exists, otherwise the default is recorded as a finding |
| D19 wildcard 404 | **Accepted** | also `/actuator/prometheus`, `/internal/v1/watches`, `/internal/foo`, `/nope` |

## 2 · Frozen acceptance criteria

- **AC1 (R27)** every §4c route reaches its stand-in; D09's precedence; D19's paths 404.
- **AC2 (R26)** variants (a) and (b) give two client values separate buckets (IPv4 and, for (a), IPv6); **AC2b** two
  data-plane copies: per-copy or shared, recorded; **AC2c** `/login`'s bucket is independent.
- **AC3 (R26)** D14 (a) and (b).
- **AC4 (R26)** 2 MiB body to the limited route → 413; 512 KiB → accepted (limit 1 MiB).
- **AC5** five SSE events 1 s apart each within 300 ms; stream alive at 25 s; idle beyond 15 s → closed.
- **AC6** data-plane and controller memory, idle and after the tests.
- **AC7** versions and digests recorded; handoff section written.

## 3 · Unchanged from Phase 2

Scope, outputs (plus the captures from D12), constraints (one kind node beside the local stack, never touch the
local stack or `auth-postgres-1`/`auth-kafka-1`, cluster deleted by trap unless `--keep`).
