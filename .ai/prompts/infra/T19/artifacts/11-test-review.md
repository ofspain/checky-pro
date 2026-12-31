# infra · T19 · Phase 11 — Test review

Self-produced. The owner ended the Kimi gates on 2026-12-30.

**TR01 — can the static test fail? (probed, phase 5).** Removing the app host's keys route fails `test_every_probe_reaches_what_the_design_says` at that path. Doubling one rate fails the limits case. Its expected values are parsed from design.md and config, never from `tools/edge.py`.

**TR02 — the kind checks' expected values are typed from design §4c, not read from the generated routes.** The checker's ROUTES table is written out by hand. A generator bug that also changed `routes.yaml` cannot pass it.

**TR03 — could a limit check pass for the wrong reason?** Each "second request refused" pair is preceded by an accepted first request with the same key, so a route that refused everything would fail it. The "another client" and "other copy" checks show the refusal is per bucket, not global. The checks hit one copy directly (`GW_POD`), so Service load-balancing cannot split a pair across copies.

**TR04 — the body checks.** Each limit is checked from both sides: 2× refused, ½ accepted, and 2× accepted on an unlimited route. A global body limit or none at all fails one of the three.

**TR05 — streaming.** The stand-in sends chunked `text/event-stream`, the framing Spring's SseEmitter uses. S1's stand-in was unframed. A buffering proxy delivers the five events together, and the 0.8–1.5 s gap check fails.

**TR06 — gap: the stand-ins answer every path.** A route sending a path to the wrong namespace's echo is caught, because the backend is named from the pod's hostname. A route to the right backend with a rewritten path would pass. No route rewrites, and the static test has no `URLRewrite` filter to miss, so this is accepted.

**TR07 — [L]:** the tunnel itself, Cloudflare's own X-Forwarded-For, and cloudflared's metrics feeding `TunnelConnectorsDown`.
