# KafkaOfflinePartitions

Partitions have no leader: producers and consumers of them fail.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n kafka get kafka themistra -o yaml` (conditions); the brokers' logs.

## What to do

- Bring brokers back until each partition has an in-sync replica. Never enable unclean leader election (it loses acknowledged records, R5).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
