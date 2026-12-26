# infra · S01 · Phase 9 — Review Resolution

Consumes `08-independent-review.md`. Each finding checked against the files; changes made, then the spike rerun
(run 3: exit 0, **88 PASS, 0 FAIL**, no refused reload; captures per variant in
`infra/platform/drills/2026-12-26-s1-gateway/`). Signed off on the owner's standing practice (accepted findings are
fixed directly).

| ID | Verdict | Change |
|---|---|---|
| R01 no readiness probes | **Accepted** (true: `backends.yaml` had none) | `tcpSocket` readiness probe on every stand-in |
| R02 fixed sleeps | **Accepted** | `wait_programmed`: every HTTPRoute `Accepted` and every policy `Programmed` before checks, 120 s cap; the `[emerg]` check stays, since S1 showed `Programmed` can be wrong |
| R03 cross-pod clocks | **Accepted** | AC5 uses the client's monotonic clock: inter-arrival 1 s ± 300 ms |
| R04 / R10 captures | **Accepted** | `nginx -T` per copy and policy status, after each variant |
| R05 tags | **Accepted** | python and echo images pinned by index digest in `backends.yaml` and `run.sh` |
| R06 streaming via Service | **Accepted** | AC5's timing check runs against each gateway copy |
| R07 body limit scope | **Accepted** | 512 KiB to `/login` → 200 |
| R08 rate limit scope | **Rejected — already covered** | AC2c spends the client's verifications bucket and then asserts `/login` answers 200 first (`check.py`, AC2c), which is the no-leak case |
| R09 fixed date | **Accepted** | `OUT` defaults to `drills/$(date +%F)-s1-gateway` |
| R11 key-change rule | **Accepted into the handoff** | T19 adds a git-diff check (a manifest policy cannot see the previous key); alert is the backstop |
| R12 NginxProxy name | **Accepted** | `run.sh` fails with a clear message if `ngf-proxy-config` is absent |
| R13 trusted pod IP | **Accepted into the handoff** | documented: production trusts the cloudflared CIDR, NetworkPolicy is the boundary |
| R14 X-Real-IP | **Accepted** (variant b, the production one) | client-sent `X-Real-IP` replaced by the rewritten address and does not choose the bucket |

The review's open question (R26 wording) was resolved by the owner before this phase: R26 amended (95042c95).
