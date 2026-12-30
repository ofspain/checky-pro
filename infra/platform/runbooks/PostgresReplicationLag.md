# PostgresReplicationLag

A standby is more than `postgres_replication_lag_seconds` behind.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- The standby's pod and node; disk and network on that node.

## What to do

- Lag on one standby is tolerated (quorum commit needs one). A standby that cannot catch up is recreated by deleting its pod and PVC (the operator re-clones it).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
