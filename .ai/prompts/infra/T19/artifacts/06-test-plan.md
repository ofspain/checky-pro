# infra · T19 · Phase 6 — Test plan

Lean, per the owner's rule. The plan has:
- one real behavioural test, the kind `edge` stage;
- the static test derived from the spec's text;
- lint and the existing suites.

Stand-ins only where the real thing cannot run in kind: the backends (echo images, behind T22's real network policies) and the tunnel (a client pod with cloudflared's identity, behind cloudflared's real policy).

| # | Requirement | Check | Kind |
|---|---|---|---|
| TP01 | R27: design §4c's routes, both hosts; nothing reaches `/actuator` or `/internal` | static: every pattern in design.md's two route blocks, plus their `/x` children and known 404s, resolved with Gateway API matching over the generated routes. Kind: 26 paths reach the named stand-in and 15 give 404. | static + kind |
| TP02 | R26: limits per client, per copy, from config | static: rates equal config ÷ copies; every limited path and its twin on every listed host are under one policy. Kind: the second request is refused; the twin and the app host share the bucket; another client has its own; every method is limited; no XFF limits the peer; a spoofed XFF prefix does not choose the bucket; the other copy has its own bucket. | static + kind |
| TP03 | R26: the services see the client | kind: X-Real-IP is the address Cloudflare would append, not the one the client sent | kind |
| TP04 | R26: body limits, scoped | static: each limited route has its size. Kind: 2× refused (413), ½ accepted, and an unlimited route takes 2×. | static + kind |
| TP05 | design §4c: the notification stream, unbuffered, an hour | static: one ProxySettingsPolicy on the stream route, buffering off, read ≥ 3600 s. Kind: five chunked events arrive one second apart. | static + kind |
| TP06 | R18 / R26: only cloudflared reaches the gateway | kind: a pod in another namespace is refused | kind |
| TP07 | package.md 8: configuration valid | kind: `nginx -t` on each copy; no `[emerg]` in their logs; every policy Accepted; the Gateway Programmed | kind |
| TP08 | R28: copies spread | kind: `gateway_copies` data-plane pods on separate nodes | kind |
| TP09 | R19: Pod Security | `test_t17_gitops.py`: the three namespaces are restricted and deny by default. Kind: the data plane runs; cloudflared's layer is admitted (server dry-run). | static + kind |
| TP10 | pinned versions | the CRDs' sha256 equals config; images and chart by digest (lint, `psa-check`) | static |
| TP11 | design §4e: memory | kind: each data-plane copy's peak, and the controller's working set (`measure:`) | kind (measure) |
| TP12 | local stack (D10) | measured once in phase 5 with Caddy and stand-in responses | measure |

**[L], first live run:** the tunnel's connections, Cloudflare's own X-Forwarded-For and `TunnelConnectorsDown` with real metrics. cloudflared's egress targets were measured against its own startup precheck (phase 7, SR01).
