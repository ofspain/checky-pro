<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T136 · Phase 4 — Frozen Brief

**Owner:** OQ-T136-1 → **(a)**, done (76c4a913). **Frozen on the default:** OQ-T136-2 → **(a)**: registration timing is
measured in Phase 6 with the same method, and a leak there becomes a follow-up, not part of this gate.

## 1 · Kimi's findings

| # | Verdict |
|---|---|
| 2.1, 2.3, 2.6 | **agreed** |
| 2.2 eight interleaved samples a state; each median within 50 ms of the overall median | **accepted, amended.** Eight wrong passwords on one active account would lock it after five (`lockout.max-attempts=5`), changing its state partway through. The active samples **rotate over two accounts, four each**. Medians only: the first unknown-email sample pays the one-time dummy encoding (743 ms measured), and a median absorbs it |
| 2.4 same redirect and page; no state words | **amended.** Kimi's word list contains `email` and `password`, which the one true sentence contains ("Check your email, password and code"); it would fail the correct page. The scan is for **state words only** (pending, unverified, suspended, locked, deleted, disabled, exist), beside the byte-identical comparison. Step 5, "the SPA callback receives no extra parameter", cannot happen: a refusal never leaves `/login`. It is asserted that way |
| 2.5 planted word and planted delay, by editing auth | **amended.** Each plant would cost an auth rebuild. The comparisons are **pure functions**, with CONTROLs fed a planted page and **the measured pre-fix medians** (00 §2). The real check is done once, by hand: auth rebuilt **from a worktree** with 76c4a913 reverted, and the timing case must fail |
| 2.7 the file; accounts made per run | **accepted.** `run.sh` makes two more active accounts and one each to be suspended, locked and deleted. The test moves them into their states with the admin token, and registers its own pending account |

## 2 · Decisions

- **D1** `frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts`. T29's suite is unchanged.
- **D2** Six states: active with a wrong password, unknown, pending, suspended, locked, deleted. Each refusal is posted as
  the page posts it.
- **D3** Same `302` to `/login?error`; the following page byte-identical with CSRF masked; exactly one alert, the one
  sentence; no state word.
- **D4** Eight interleaved samples a state; every median within **50 ms** of the overall median.
- **D5** CONTROLs over the pure functions; the record.
