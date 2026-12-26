# infra · T01 · Phase 4 — Frozen Brief

Frozen on the defaults (owner practice). **OQ-T01-1 → (a)**: `ARCHITECTURE.md` §2's diagram is updated too.

## Kimi's findings (03-design-challenge.md), each checked

| ID | Verdict | Amendment |
|---|---|---|
| D01 rates vs quantities | **Accepted** | two deliverables: a **measured rate card** (each unit rate with offer URL, version, SKU) and a **cost model** applying stated quantities. The total stays PRELIMINARY until T27 measures quantities; the banner is reworded to say rates are measured, quantities are not |
| D02 m7g.large from aggregators | **Accepted** | the m7g.large on-demand Linux/shared rate comes from the EC2 offer file; aggregators only as a cross-check, named as such |
| D03 Savings Plan | **Accepted** | fetched from the Savings Plans bulk offer (Compute SP, 1 yr, no upfront, m7g, eu-west-1); if that file cannot be read without credentials, the row is labelled an estimate |
| D04 gp3 components | **Accepted** | gp3 storage, IOPS above 3,000, throughput above 125 MB/s priced separately; the model states baseline (no extra) as the assumption |
| D05 S3 components | **Accepted** | Standard and Glacier IR storage, PUT/GET tiers, lifecycle transition, IR retrieval |
| D06 KMS requests | **Accepted** | per-10k request rate measured; volume estimated by source, labelled |
| D07 "small" row | **Accepted** | split into ECR storage, SES per 1,000, CloudWatch alarm-month, SSM API (standard parameters free tier noted) |
| D08 growth model | **Accepted** | `infra/platform/tools/cost_model.py` with named inputs (receipts/month and size, WAL/day, Kafka retention, backup retention, Glacier transition days, cross-AZ GB) and outputs (monthly by line, 12-month forecast); rerun monthly, output committed to `drills/` |
| D09 ADR depth | **Accepted** | ADR-0005: Context (EKS, k3s, ECS, single instance), Decision, Consequences (cost and the operations owned), Risks (incl. S2 run 4 operator starvation), Revisit triggers |
| D10 §10 build order | **Accepted** | §10 replaced by a pointer to `spec/infra/tasks.md` |
| D11 rates into config | **Partly** | the rate card is machine-readable (`drills/<date>-t01-rates.json`), but unit prices are not configuration under R35; T10's budgets read the USD 300 ceiling, which is config (T02) |
| D12 source per row | **Accepted** | every rate in the drill record carries offer URL, version, SKU/rate code |
| D13 cross-AZ quantity | **Accepted** | derived in the model from named inputs (Kafka replication, WAL streaming, service calls), labelled an estimate |
| D14 public IPv4 | **Rejected (factual)** | since 1 Feb 2024 AWS charges every public IPv4 address, Elastic IPs included even when attached; the row does not depend on that choice. The SKU is recorded |
| D15 over USD 300 | **Accepted** | if the modelled on-demand total exceeds USD 300, T01 stops with a blocker; it does not change quantities or design to fit |

## Frozen acceptance criteria

- **AC1** rate card: every rate from an AWS offer file, with URL, version, SKU; anything not from an offer file is
  labelled with why.
- **AC2** cost model: inputs named, quantities labelled measured/estimated, total compared with USD 300 (D15).
- **AC3** ADR-0005 as D09.
- **AC4** `ARCHITECTURE.md` §2 (diagram), §3.1, §5, §8, §10 and `infra/README.md` agree with the spec and point to
  it; the README keeps its database-layout section.
- **AC5** design §4d corrected; banner says which numbers are measured.
- **AC6** `prices.py` and `cost_model.py` reproduce the record from the named offer versions.
