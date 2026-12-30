# KafkaUnderReplicatedPartitions

Partitions have fewer in-sync replicas than replicas, for `kafka_under_replicated_minutes`.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n kafka get pods`; a broker down or slow is the usual cause.

## What to do

- Writes continue at min.insync.replicas 2. Bring the broker back (node, PVC); Strimzi rolls it.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
