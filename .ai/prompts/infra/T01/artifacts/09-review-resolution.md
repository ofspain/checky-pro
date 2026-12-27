# infra · T01 · Phase 9 — Review Resolution

Frozen on the defaults (owner practice, 2026-12-27). OQ-T01-2 → **(a)**: CloudTrail in T10; GuardDuty and Security
Hub deferred under the ceiling. Every finding was checked against the source before its verdict.

## Independent review (08)

| ID | Verdict | Reason / change |
|---|---|---|
| R01 cross-AZ double count | **Rejected (kept as stated)** | AWS's own row prices regional transfer "in/out/between EC2 AZs" at 0.010, which bills each side; the record already states the assumption and that the first bill settles it. The record now names this finding |
| R02 S3 GET, Glacier IR reads | **Accepted** | new line "S3 reads": `s3_gets` (50,000), and Glacier IR GETs (1,000) + retrieval (1 GB) priced only once objects exist (month ≥ 3). Launch total 239.68 → **239.70** |
| R03 `--latest` untested | **Accepted** | real `region_index.json` recorded for both layouts (dict, list); `latest_version(opener=…)` tested offline |
| R04 no retry | **Accepted** | `with_retries`: 4 attempts, backoff 2, 4, 8 s, then a clear failure; used by the index read and each download |
| R05 quantities typed twice | **Accepted** | `cost_model.py --config` (default `config/prod.yaml`) derives nodes, gp3 GB, standbys, backup retention and etcd snapshot count; removed from the inputs file; a key in both is refused ("typed twice") |
| R06 "Postgres 13 or later" | **Accepted, reworded** | 13 is the services' floor (citext trusted); the README now says production runs the pinned PostgreSQL 18 image from config |
| R07 CloudTrail etc. unrecorded | **Accepted** | ADR-0005 "Not taken on yet"; `ARCHITECTURE.md` §8 row; spec v0.3.3: T10 gains a CloudTrail trail (OQ-T01-2) |
| R08 Fargate sizes optimistic | **Accepted** | ADR row says minimum sizes, and that the services idle at 547–702 MiB |
| R09 no machine-readable output | **Accepted** | `--json`: lines, totals, Savings Plan total, forecast, cross-AZ GB |
| R10 §4d merges lines | **Accepted** | §4d points to the drill record's line-by-line table |

## Self-review (07)

SR1 → R03 (done). SR2 accepted as is (rename after the loop). SR3 stays an estimate (T23/T27). SR4: CloudTrail
added to "not priced". SR5 kept: inputs stated. SR6 rechecked: S3 0.93 + 0.00 + 0.35 + 0.02 = 1.30. SR7 → R05 (done).
SR8 is confirmed by the reviewer (no objection).

## Totals after resolution

USD **239.70** on demand, **191.52** with the Savings Plan, headroom **60.30**, 12-month forecast to **244.01**.
They are updated in the record, ADR-0005, `ARCHITECTURE.md` §8 and design §4d (S3 row 1.30).
