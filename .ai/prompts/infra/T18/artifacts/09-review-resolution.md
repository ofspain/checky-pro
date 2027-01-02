# infra · T18 · Phase 9 — Review Resolution

Frozen on the recommended defaults (the owner's standing rule).

| ID | Decision | Reason / change |
|---|---|---|
| IR01 | **Accept, fixed** | The token is written when `tunnel-id` differs **or** `tunnel-token` is absent. The check reads the token's presence without printing it |
| IR02 | **Accept as is** | `apply` is idempotent: a rerun continues from the live state, because the plan is rebuilt from the account each time. Recorded in the README |
| IR03 | **No change** | L4 |
| IR04 | — | — |
| IR05 | **No defect; tested** | `norm_content` strips a TXT's surrounding quotes before matching, and the test seeds Squarespace's SPF quoted (`'"v=spf1 -all"'`) and asserts it is deleted |
| IR06 | — | — |
| IR07 | **Accept, fixed** | Each token must be 32 lowercase letters and digits, the form SES's Easy DKIM tokens take. Anything else is refused before any call |
