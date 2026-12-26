# infra · S02 · Phase 6 — Implementation Notes

Seven runs. 1–3: setup faults (`kind load` of multi-platform images; LocalStack OOM at 384 Mi; a wait that matched
the old pod). 4: beside the local stack the 3.5 GiB node thrashed; the CNPG operator was restarted 8× and failover
never happened (finding 3). The owner then stopped the local stack for runs 5–7 (restarted after each; smoke
passes). 5: Postgres measured; check faults in Kafka/AC6. 6: Postgres repeated, Kafka config measured; AC7
passed vacuously (client pod lost `/tmp`) — fixed: 1 Gi, properties rewritten before use, AC7 requires ≥ 2,900.
7 (`SKIP_PG=1`): first attempt rejected (one instance cannot be synchronous — also why phase B's shrink silently
failed in 5–6); second hit a DNS blip (manifests now fetched up front with retries); third measured Kafka + AC6.
Its 2 FAILs were the probe's INFO lines captured into its return value (members were 4 in both images); fixed.
