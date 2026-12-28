# infra · T10 · Phase 12 — Specification Verification

## Phase 11 (Kimi test review) resolved

Commit ddf49471.

| Gap | Verdict | Reason / change |
|---|---|---|
| T01 two breach fixtures missing | **Rejected: false** | Both are in `TrailBucketTest.test_the_check_finds_each_breach` (`test_t10_ops.py:195` "no account", `:198` "acl check on everything"), added in c9048fd8 with the checker's two new rules. Rows E1 and E3 were each killed by them |
| T02 the test count | **Accepted** | The manifest now says 9 tests |
| T03 no mutation harness | **Rejected as stated** | Infra mutation rows are manual fault injection, run in a scratch copy from `git archive HEAD` with clean controls. Each row's anchor, replacement and killing case is recorded in `06-implementation-notes.md` and `09-review-resolution.md`. CI does not run them; nothing claims it does |
| T04 `GREATER_THAN` | **Accepted (comment)** | The test cites phase 9's IR02: Budgets has no other operator that fits |
| T05 `CostFilters` by substring | **Accepted** | It is now asserted on prod's budget properties, `FilterExpression` included |

## Traceability

| Requirement | Implemented | Evidence | Tests |
|---|---|---|---|
| R38: Budgets alerts at 80% and 100% of USD 300, forecast and actual | Yes (prod, account-wide) | `OpsStack` budget | BudgetTest |
| EC2 status-check alarms | Yes | six alarms | AlarmsTest |
| The alert route from Q7 | **Topic only (owner)** | FU-T10-1 | TopicTest |
| CloudTrail management trail, `RETAIN` bucket in the data stack (L6), log-file validation (OQ-T01-2) | Yes | `CfnTrail`; `data.trail_statements` | TrailTest, TrailBucketTest |
| L6: nothing stateful in ops | Yes | T05's StatefulTest | inherited |

## Principal-engineer answers

1. **Complete?** Yes, except the route's subscribers, which the owner deferred (FU-T10-1, Q7).
2. **Every acceptance criterion?** AC1, AC2, AC4 and AC5. AC3 is amended to "topic only".
3. **LOCKED decisions?** None violated.
4. **Remaining risks:**
   - No alert reaches anyone until Q7.
   - The trail's first delivery under BucketOwnerEnforced is [L].
