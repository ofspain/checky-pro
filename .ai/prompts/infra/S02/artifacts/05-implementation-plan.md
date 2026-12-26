# infra · S02 · Phase 5 — Implementation Plan

Spike under `infra/platform/spikes/s2-data/`: `kind.yaml`; `versions.env` (pins); `pg.yaml` (ObjectStore,
Cluster ×3 with quorum sync, isolation check, `pg_hba`, managed roles, two Database CRs); `s3-client.yaml`
(LocalStack S3 stand-in, psql client); `kafka.yaml` (KRaft node pool ×3, TLS+SCRAM listener, simple authz);
`topics-users.yaml` (payment's 8 topics, one auth topic, a loss topic; three users); `kafka-client.yaml`;
`payment.yaml` (Flyway Job, payment Deployment, env only); `apply-producer-fix.py` (AC6b, throwaway worktree only);
`run.sh` (two phases, checks AC1–AC9, node memory capped). Order: Postgres checks, then Kafka, then payment.
Images for payment are built from HEAD in a throwaway worktree, never the main checkout.
