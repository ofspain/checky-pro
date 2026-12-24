<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T136 · Phase 6 — Implementation Notes

## 1 · Files

- **auth (76c4a913):**
  - `TotpAuthenticationProvider`: a dummy hash for an unknown email (encoded once, with the real encoder); the password
    checked before the account state.
  - `TotpAuthenticationProviderTest`: the three cases that pinned the leak (the encoder "never" touched) now assert exactly
    one hash, plus two new cases.
  - Auth suite **803/803**.
- **`frontend/e2e/identityErrorsIndistinguishableAcrossAccountStates.e2e.ts`, 5 cases:**
  - **AC2:** six states; one `302` to `/login?error`; byte-identical pages with CSRF masked; exactly one alert, the one
    sentence; no state word. A CONTROL shows an active account with its password is not refused.
  - **AC3:** 8 interleaved, shuffled samples a state; every median within 50 ms of the overall median.
  - **A CONTROL over the page check:** a planted word, a different page, a different sentence.
  - **A CONTROL over the timing check,** with the measured medians from before and after the fix.
  - **AC5:** the record.
- **`frontend/e2e/run.sh`** makes eight plain accounts: three active, one to suspend, three to lock, one to delete. The test
  suspends and deletes through the admin API, locks with five failures, and registers its own pending account.
- **T29's suite is unchanged.**

## 2 · Two limits that shape the accounts

- **Lockout at 5:** eight wrong passwords on one active account would lock it partway through. The active state rotates
  over two accounts, four each; a third serves AC2.
- **The rate limit:** login is limited per submitted username, 10 a minute (`RateLimitFilter`, `login-per-minute`). With
  one locked account (5 to lock it, 1 for AC2, 8 for AC3) the hand check drew a 429, but only once the hash was gone and
  the attempts came fast (07 §2). The locked state rotates over two accounts too, with a third for AC2. Every account
  stays at 10 or fewer.

## 3 · OQ-T136-2, registration: settled, no leak

Eight interleaved rounds, existing against unknown email, medians:

| Form | Existing | Unknown |
|---|---|---|
| registration | 896 ms | 917 ms; the spread within each set (561-1037 ms) is far wider than the gap |
| password-reset request | 16 ms | 15 ms |
| resend verification | 13 ms | 11 ms |

Replies are identical in every case. No follow-up.

## 4 · Checks

| | |
|---|---|
| `pnpm e2e` (T134, T135, T136) | **15/15**; refusal medians 501-527 ms |
| Auth suite | **803/803** |
| Frontend unit suite | unchanged, no unit file touched |
