# NodeMemoryAvailable

A node has under `node_memory_available_percent` of its memory available.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl top pods -A --sort-by=memory`; the platform dashboard's memory panel.
- Compare with design §4e; a pod over its measured figure is the cause.

## What to do

- Limits equal requests, so the pressure is the node's own processes or too many pods. Move a pod or correct its request (T27).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
