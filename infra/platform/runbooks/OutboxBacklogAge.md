# OutboxBacklogAge

A service's outbox has an event unpublished for `outbox_backlog_age_minutes`: its relay is not reaching Kafka.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- The service's logs (the relay's errors); Kafka's health (KafkaOfflinePartitions); the service's SCRAM secret.

## What to do

- The relay retries; fix Kafka or the credential. Nothing is lost while the row waits.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
