# infra · S02 · Phase 12 — Specification Verification

Phase 11's 13 gaps: all accepted and measured in run 9 (T01 leadership read within 12 s: 1 → 2; T02–T03 and T12
R4/R5 bounds asserted; T05/T06/T11 ACL directions; T07 as-built non-publication asserted; T08 `archive_timeout`
— was unset, CNPG default 5 min — now 60 s; T09 payment's sessions TLS; T10 write during operator restart; T13
victim replaced before the poll). T04 (auth/crypto) is a handoff rule, not a run: same `KafkaProducerConfig`.
Phase 11 also corrected my finding 1: R4 (Postgres) allows 60 s; R5's 10 s is Kafka's.

| Requirement / AC | Verdict | Evidence (`infra/platform/drills/2026-12-26-s2-data/results.txt`, run 9) |
|---|---|---|
| R4 promotion, ≤ 60 s write failure, no committed loss with a sync standby | **PASS** | AC2: 0/2,510 lost, 20.0 s; AC1 quorum; degraded write in 26 s |
| R4 alert when no standby is synchronous | not in scope | `PostgresNoSynchronousStandby` is T10/T16 (§4c) |
| R5 no acknowledged loss; producer ≤ 10 s; consumer ≤ 30 s | **PASS** | AC7: 0 lost, 0.8 s, 0.8 s, own leader lost |
| R8 WAL within 5 min, `archive_timeout` 60 s | **PASS** (mechanism) | AC8: WAL in S3 in 2 s; `1min`; `ContinuousArchiving` True. Retention, base backups and the 10-min alert are T20 |
| R20 TLS + role per service (Postgres) | **PASS** | AC4 refusals, TLS 1.3, `verify-full` with mounted CA, wrong CA refused |
| R20 SCRAM-SHA-512 over TLS + ACLs (Kafka) | **PASS** | AC5: TLS-only, 9092 closed, produce/consume/group/no-ACL refusals |
| L7 CNPG quorum `preferred` + isolation check; Strimzi KRaft | **PASS** | AC1, AC3 (render), AC5 |
| L12 Barman Cloud plugin | **PASS** | AC8 |
| L19 services configured by env only | **CONFLICT — owner decided 2026-12-26: fix all three, L19 amended (v0.3.2)** | AC6a: as-built producer cannot use SASL_SSL (PLAINTEXT, OOMKilled); AC6b two-line fix works |
| agents.md (pins, measure, no secrets) | **PASS** | digests in `versions.env`/`pins.txt`; passwords random per run, in-cluster only |

**Verdict: PASS**, with two owner decisions before T20/T21: the L19 producer conflict, and CNPG operator sizing
/ priority / alerting. Open for T20's drill: the rewritten standby list kept naming a fenced standby
(`ANY 1 ("pg-3")`) while the write committed.
