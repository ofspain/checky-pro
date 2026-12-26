# infra · S01 · Phase 10 — Test Manifest

A spike's tests are its recorded live checks (`package.md` §8 "Live"); no static CI gate is created by S1 (T19
builds those). `infra/platform/spikes/s1-gateway/check.py`, run by `run.sh`, maps to the frozen ACs as follows.
Final run (amended after the Phase 11 test review): **113 PASS** (variant a 55, variant b main 57, untrusted 1 — counted from the run output).

| Check (`check.py`) | AC / requirement | Fails when |
|---|---|---|
| `ac1_routes` — 21 route cases, 11 unrouted | AC1 / R27 | a path reaches the wrong stand-in or an unrouted path answers |
| `ac2_buckets` — two clients one copy, IPv6, refill | AC2 / R26 | the policy is absent (run 1 control: `[200, 200, 200]`) or keyed wrongly |
| `ac2_buckets` — 50 via the Service | AC2b | accepted ≠ number of copies |
| `ac2_buckets` — `/login` zone | AC2c / R26 | zones leak between routes or `/login`'s own limit is absent |
| `ac2_buckets` — empty key (INFO, variant a) | AC2d | records the empty-key bypass: **variant a is unfit for production** unless a fallback key were configured; kept as INFO for that reason |
| `ac2_buckets` — no XFF (INFO, variant b), GET on the limited path (INFO), shared bucket (INFO) | AC2d / R26 | record behaviour the handoff relies on |
| `ac2_buckets` — trailing slash `[200, 429]`; `ac4_body` — prefix route 413, unpoliced route 200 | AC2 / AC4 / R26 | a limit can be bypassed with a trailing slash, or a limit leaks to every route |
| `ac5_stream` — control route without the policy must NOT stream | AC5 | the timing check could not tell buffering apart |
| `ac3_spoofing` a (XFF) / b trusted / b untrusted; X-Real-IP in **variant b main only** (the production variant) | AC3 / R26 | a client-chosen header changes the bucket or reaches backends as the client address |
| `ac4_body` — 512 KiB / 128 KiB / `/login` 512 KiB | AC4 / R26 | the policy is absent (limit is not the 1 MiB default) or not route-scoped |
| `ac5_stream` — per copy, 25 s, idle 15 s | AC5 | buffering bunches events, a live stream is cut, or the read timeout is not applied |
| `run.sh` — `[emerg]` in any copy's log | handoff rule | a reload was refused while status said Programmed |
| `run.sh` — `wait_programmed` | — | fails unless the expected number of routes/policies exist and every parent/ancestor is Accepted/Programmed (an empty list cannot pass) |
| `run.sh` — unexpected `[error]` lines (INFO, 0) | — | records errors other than 404 lookups, rate-limit refusals, the 413 and the timeout test |
| `run.sh` — memory, digests, versions (records) | AC6, AC7 | — |

Not tested, by design: NetworkPolicy, Cilium, real cloudflared, Cloudflare headers (T19, R46).
