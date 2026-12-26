# infra · T01 · Phase 6 — Implementation Notes

## What was built

As planned (05). `prices.py` measured 23 rates from 10 offer files in 6.5 s with flat memory. The model gives
USD 239.68 on demand, 191.50 with the Savings Plan, 60.32 headroom. Tests: 12/12 pass
(`python3 -m unittest discover -s infra/platform/tools/tests`).

## Measured on the way (all in the record)

- m7g.large 0.091/h from AWS (aggregators agreed); Savings Plan 0.069, not ~0.066.
- Public IPv4 bills every in-use address, Elastic IPs included: Kimi D14 rejected on the file's own wording.
- Cross-AZ is listed two ways in eu-west-1 (0.00 xAZ rows, 0.010 regional row, both from 2026-12-01); the model
  uses the higher.
- Spring's `/actuator/prometheus` is 47–205 KB uncompressed per scrape; metrics, not Kafka, dominate cross-AZ.
- WAL: a forced-switch segment after a one-row insert gzips 16 MiB → 16 KB (postgres 18.7, throwaway container
  `t01-walprobe`, removed); an idle server switched nothing in 130 s.
- Images (gzip of `docker save`): 0.151–0.201 GB each, 0.660 GB for the four services.
- EKS control plane 0.10/h (extended support +0.50/h); Fargate ARM 0.03238/vCPU-h, 0.00356/GB-h (ADR only).

## Mutation check (on copies in the scratchpad, never the checkout)

Four mutants: accept a two-row match, never move to Glacier IR, never raise the blocker, miscount replication.
Each fails exactly one test; the clean copy passes. **The first run was wrong:** a mutant of the same byte length
restored within one second left a stale `__pycache__` entry, so every later row (including "clean") ran the first
mutant. Rerun with `python3 -B` and the caches removed: clean OK, 4/4 killed, one failure each.

## Deviations from the frozen brief

1. **`ARCHITECTURE.md` §4 (Communication), two table cells** ("ingress-nginx", "AWS MSK") corrected. §4 is not in
   the listed sections, but AC4 says nothing in the document may contradict the spec.
2. **`infra/README.md` database section**: "One RDS Postgres instance" and "the `data` stack" reworded to a
   Postgres cluster (CloudNativePG in production); the rule itself is unchanged.
3. **D11 (rates into config) partly:** the card is machine-readable JSON in `drills/`; unit prices are not R35
   configuration. The spec quantities (nodes, volume sizes) are in the inputs file until T02's config exists; the
   record says they move there, so nothing is typed twice afterwards.

## For the owner

- **OQ-T01-2:** the old `ARCHITECTURE.md` §8 had CloudTrail, GuardDuty and Security Hub; `spec/infra/` has none
  of them, and nothing said they were dropped. §8 now says they are not in the platform spec yet. (a) add a
  CloudTrail trail (management events, first copy has no event charge; only S3 storage) to T10 and leave
  GuardDuty/Security Hub out under the ceiling; (b) add all three; (c) leave them out and say so. Recommendation
  **(a)**: an audit trail of AWS API calls is cheap and is what an incident review needs first.
