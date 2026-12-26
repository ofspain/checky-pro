# infra · S01 · Phase 7 — Self Review

| Check | Finding |
|---|---|
| Every AC measured, not asserted | AC1–AC5 assert statuses/backends/timings; AC2b, AC2d, AC3-headers, AC6 are INFO by design (they record behaviour that decides the handoff, not a pass/fail target) |
| Could a check pass with the property absent? | Run 1 is the control: with both policies unprogrammed, AC2 read `[200, 200, 200]` and AC3a `[200, 200]`; with them programmed, `[200, 429, 200]` and `[200, 429]`. AC4 was the one that passed absent the property (1 MiB default) — fixed by 256 KiB. AC5's buffering check would fail with buffering on only if NGINX buffered small events; NGINX flushes partial buffers on upstream pauses, so **a 1–3 ms delay does not by itself prove `proxy_buffering off` was needed** — the `nginx -T` capture shows it applied. Recorded as a limit, not hidden |
| Reload failures hidden | now a hard failure of `run.sh` |
| Scope | nothing outside `infra/platform/` changed; `infra/local/**`, `spec/**`, `services/**` untouched |
| Secrets | none (no credentials exist in the spike) |
| Local stack | untouched; one kind node beside it, deleted at the end |
| Open for the owner | R26 wording: XFF from trusted cloudflared addresses instead of `CF-Connecting-IP`, and per-copy limits (drill record, handoff) |
