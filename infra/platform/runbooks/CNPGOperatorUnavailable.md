# CNPGOperatorUnavailable

The CloudNativePG operator is down; Postgres failover needs it (S2 run 4).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n cnpg-system get pods`; its logs and events.

## What to do

- Flux restores the Deployment. If the node is the cause, see NodeNotReady.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
