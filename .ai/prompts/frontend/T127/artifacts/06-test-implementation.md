<!-- MODEL: Claude Opus 5.5 — Phase 6 (Test Implementation). -->

# frontend · T127 · Phase 6 — Test Implementation

`features/notifications/streamReopensAfterRenewal.test.tsx` has **4 cases**. A renewal held by hand is injected at the
`accessToken.renew` seam.

| AC | Case |
|---|---|
| AC1 | A list 401 starts the renewal, and the open stream then fails. Its 1 s reopen gets a 401 **with the old token**, which **joins**: still one renewal. On landing, **one** reopen with `Bearer RENEWED`, and the list re-sent with it. Nothing more over 120 s |
| AC2 | The list renews while the stream is open: **no reopen** over 120 s. When the stream later fails, its own reopen carries `Bearer RENEWED` |
| AC3 | The stream joined another call's held renewal; the screen is left; it lands: no open |
| AC4 | the record |

**Verified:**

| Check | Result |
|---|---|
| Named suite | 4/4 |
| `tsc` | 0 |
| `oxlint` | 0 |
| Whole suite | **3896/3896** over 109 files |
