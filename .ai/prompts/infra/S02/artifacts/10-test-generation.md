# infra · S02 · Phase 10 — Test Generation

The spike's checks are its tests: `infra/platform/spikes/s2-data/run.sh`, results in
`infra/platform/drills/2026-12-26-s2-data/results.txt`. Final run 8 (full, after the Phase 9 fixes):
**38 PASS, 1 FAIL** (counted from the run output). The FAIL is a check-timing defect (AC7 "leadership moved", read
5 minutes late); it is fixed in `run.sh` and the evidence it was after (the producer lost its own leader) is in the
same run: 11 `NotLeaderOrFollowerException`, 2.0 s gap. The fixed check has not been rerun.

| Check | Requirement | Fails if |
|---|---|---|
| AC1 quorum normally; fenced → empty `pg_stat_replication`; write without cancelled wait; row present; resync | R4, L7 | sync not configured; `preferred` blocks; the write was lost |
| AC2 primary killed mid-loop: acknowledged ⊆ present | R4 | an acknowledged commit is missing, or no write succeeded (guarded) |
| AC3 isolation check enabled | L7 | render lacks it (live: R47) |
| AC4 plaintext refused; cross-db refused both ways; no CONNECT before V2; TLS 1.3 after; verify-full with CA; wrong CA refused | R20 | any refusal accepted, or verify-full impossible |
| AC5 version + TLS-only listener; 3 dual-role; RF 3 / min ISR 2; produce **and** consume ACLs both ways; bad password; port 9092 closed | R20, L7 | an ACL or port admits what it must not |
| AC6 Flyway over TLS; as-built consumers join, producer does not publish (INFO + restarts); fix: acks=-1, consumers join, outbox published, event on topic | R20, L19, R5 | env-only configuration cannot reach SASL_SSL |
| AC7 leader known; leader moved; producer send errors seen; acknowledged ⊆ topic, ≥ 2,900 acknowledged and consumed | R5 | an acknowledged message is lost, or the loop did not run |
| AC8 WAL object in S3 within 60 s | R8 | archiving through the plugin does not work |
| phase B shrink asserted | — | Postgres stays at 3 into the Kafka phase |
