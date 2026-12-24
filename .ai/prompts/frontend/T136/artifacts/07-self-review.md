<!-- MODEL: Claude Opus 5.5 — Phase 7 (Self Review). -->

# frontend · T136 · Phase 7 — Self Review

A gate against the running stack; the vitest harness cannot run it. Each check below was made by hand.

## 1 · The backend change

| Check | Result |
|---|---|
| Before, live | active 507 ms against 6-9 ms for the other five states |
| After the rebuild, live | 490-504 ms in all six (02, owner decision) |
| A right password still signs in | `pnpm e2e` 10/10 then 15/15: USER, MERCHANT, ADMIN |

## 2 · The gate against the real leak

Auth was rebuilt **from a worktree** with 76c4a913 reverted, so the main checkout never held the revert. Compose builds
from its own repository root under the fixed project name, replacing the running container.

| Run | Result |
|---|---|
| First, one locked account | **AC3 failed, but for the wrong reason**: "locked, right password was refused", with no redirect at all. A 429 from the rate limit (06 §2), because the attempts came fast without the hash. Fixed by rotating the locked state, and by asserting the status as well, so a 429 can never pass for a timing failure again |
| Second | **AC3 fails for timing**: `active, wrong password 532 ms against 9 ms`; the others 7-11 ms. **AC2 passes**, correctly: the copy and the page were never the leak |
| Restored from the main checkout | **15/15**; medians 501-527 ms |

## 3 · The checks the CONTROLs cover

- **A state word on the page, a page that differs, a different sentence:** each is reported (pure function, planted pages).
- **The pre-fix medians:** reported as one outlier, `active 507 ms against 8 ms`. The post-fix medians pass.

## 4 · For the reviewer

- **The 50 ms tolerance** sits against a post-fix spread of 14-26 ms over four runs, and a leak of about 500 ms.
- **What a timing gate cannot promise:** it runs on a quiet local machine. On a loaded CI runner the spread may grow; the
  medians and the interleaving are there for that.
- **Not covered:** an MFA account's refusal timing. A wrong code costs a hash too, since the password is checked first, but
  it was not measured.
