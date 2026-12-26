# infra · S01 · Phase 10 — Test Manifest

A spike's tests are its recorded live checks (`package.md` §8 "Live"); no static CI gate is created by S1 (T19
builds those). `infra/platform/spikes/s1-gateway/check.py`, run by `run.sh`, maps to the frozen ACs as follows.
Final run: 88 PASS (variant a 43, variant b main 44, untrusted 1 — counted from the run output).

| Check (`check.py`) | AC / requirement | Fails when |
|---|---|---|
| `ac1_routes` — 21 route cases, 11 unrouted | AC1 / R27 | a path reaches the wrong stand-in or an unrouted path answers |
| `ac2_buckets` — two clients one copy, IPv6, refill | AC2 / R26 | the policy is absent (run 1 control: `[200, 200, 200]`) or keyed wrongly |
| `ac2_buckets` — ten via the Service (INFO) | AC2b | records per-copy vs shared; decides R26's per-copy wording |
| `ac2_buckets` — `/login` zone | AC2c / R26 | zones leak between routes or `/login`'s own limit is absent |
| `ac2_buckets` — empty key (INFO, variant a) | AC2d | records the empty-key bypass that ruled variant a out |
| `ac3_spoofing` a / b / untrusted / X-Real-IP | AC3 / R26 | a client-chosen header changes the bucket or reaches backends as the client address |
| `ac4_body` — 512 KiB / 128 KiB / `/login` 512 KiB | AC4 / R26 | the policy is absent (limit is not the 1 MiB default) or not route-scoped |
| `ac5_stream` — per copy, 25 s, idle 15 s | AC5 | buffering bunches events, a live stream is cut, or the read timeout is not applied |
| `run.sh` — `[emerg]` in any copy's log | handoff rule | a reload was refused while status said Programmed |
| `run.sh` — memory, digests, versions (records) | AC6, AC7 | — |

Not tested, by design: NetworkPolicy, Cilium, real cloudflared, Cloudflare headers (T19, R46).
