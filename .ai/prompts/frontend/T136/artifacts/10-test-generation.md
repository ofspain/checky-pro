<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T136 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| AC2 compares only the page after the redirect, so a header set for one state on the `302` itself would leak unseen | **it could.** **Added:** the refusal's own headers are compared across the six states, minus `date`, `set-cookie` and per-request ids |
| That comparison holds nothing, so it cannot fail | measured: a refusal carries 10 comparable headers (`location`, `cache-control`, `x-frame-options`, …), and sets no cookie (the session cookie comes with the `GET`) |
| AC3 passes when every path is fast, e.g. no hash anywhere | not a leak, and AC2's CONTROL shows a right password still signs in |
| The state-word scan is vacuous | its CONTROL reports a planted `locked` and a planted `suspended` |
| AC3 passes on an overall median dragged by the leak | its CONTROL: the pre-fix medians report the one live state (`active 507 ms against 8 ms`) |

## 2 · Hand checks of the addition

| Planted | Result |
|---|---|
| `set-cookie` no longer excluded | **still passes**: a refusal sets no cookie, so this check proved nothing and was replaced by the next |
| `date` no longer excluded | **fails** at "the refusal's own headers are the same in every state": the six refusals span seconds |

Both restored. `pnpm e2e` **15/15**.

## 3 · Totals

| | |
|---|---|
| `pnpm e2e` | **15/15**; medians 503-522 ms |
| Auth suite, re-run here | **803/803** |
| Frontend unit suite | unchanged |
