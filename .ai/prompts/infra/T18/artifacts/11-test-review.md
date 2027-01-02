# infra · T18 · Phase 11 — Test Review

Self-produced (owner, 2026-12-30).

| ID | Gap · why it matters | Verdict |
|---|---|---|
| TR01 | **The fake is my model of the API.** A test against it passes whatever shape I assumed | **Accept; bounded.** The shapes were read from Cloudflare's docs before the code (phase 5), and the fake follows them. What the docs did not show is [L] (phase 10). The first live `plan` is the real test, and it changes nothing |
| TR02 | **The fake never refuses a body**, so a missing required field (say `ttl`) would pass | **Accept as scoped.** Each body follows the docs' examples; `ttl: 1` (automatic) is sent with every record |
| TR03 | **One long test.** A failure early hides the later checks | **Accept as is.** It is one scenario in order (plan → apply → plan → drift → a second environment), as the lean rule asks; every assertion prints its output lines |
| TR04 | **Pagination is exercised only on records.** Rulesets and the email lists are shorter than a page | **Reject.** They use the same `Api.list` |
| TR05 | **No test that `plan` without the SSM forward-to fails clearly** | **Reject.** `CfError` with the parameter's name; trivial, and owner-facing |
| TR06 | **The redirect's target expression** is checked for its parts, not parsed | **Accept; [L].** Cloudflare's API parses it at `apply` |

No new tests.
