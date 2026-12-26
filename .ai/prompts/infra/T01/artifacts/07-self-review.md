# infra · T01 · Phase 7 — Self-Review

| # | Issue | Severity | Evidence | Recommendation |
|---|---|---|---|---|
| SR1 | `--latest` (resolve today's versions) has no test; it is the path the monthly re-measure uses | Medium | `infra/platform/tools/prices.py` `latest_version` | a test against a recorded `region_index.json` for both layouts (dict for offers, list for Savings Plans) |
| SR2 | `fetch` trusts a cached file by name; a truncated download that was renamed would be read as complete | Low | `prices.py` `fetch` (`.part` then `os.replace`, so only a completed loop renames) | acceptable: the rename happens only after the read loop ends; an exception leaves `.part` |
| SR3 | Cross-AZ metrics volume rests on `platform_scrape_factor` 1.5 and one central vmagent | Low | `2026-12-26-t01-cost-inputs.json` | labelled estimate; T23 decides the scrape layout, T27 measures |
| SR4 | Free tiers (KMS requests, 10 CloudWatch alarms) and AWS Budgets are not modelled | Low | record, "Not priced" | errs high, except Budgets, whose price is in none of the files read and is not measured here; T10 measures it when it creates the two budgets |
| SR5 | The ADR's Fargate figure (≈130) is hand arithmetic, not a script output | Low | ADR-0005, options table | the inputs are stated (7 × 0.5 vCPU/1 GB, 4 × 0.25/0.5, two rates); rechecked: 100.92 + 28.84 = 129.76 |
| SR6 | §4d merges model lines (S3 three into one, KMS two into one) | Info | `spec/infra/design.md` §4d | sums rechecked: 0.93 + 0.00 + 0.35 = 1.28; 3.00 + 0.45 = 3.45; total 239.68 |
| SR7 | Spec quantities (nodes 3, gp3 230 GB, retention) are typed in the inputs file and in the spec | Low | inputs file | moves to `config/prod.yaml` in T02 (noted in the record); flag for T02's no-duplication check |
| SR8 | Scope: `ARCHITECTURE.md` §4 edited outside the listed sections | Info | notes, deviation 1 | justified by AC4; reviewer to confirm |

Secrets and personal data: none in the diff (scanned for the account email, the AWS account ID, `AKIA`, PEM
headers, passwords). No AWS resource touched; no credentials used.
