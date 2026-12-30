# PostgresNoSynchronousStandby

The primary streams to no standby; quorum-synchronous commits wait (L7).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n postgres get pods -l cnpg.io/cluster=themistra-pg`; the standbys' logs.

## What to do

- Bring a standby back (node, PVC). Writes stall until one streams again.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
