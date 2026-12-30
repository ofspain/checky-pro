# VolumeUsage

A PVC or a node filesystem is over `volume_usage_percent` full.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl get pvc -A`; the platform dashboard's volume panel; on a node, `df -h`.

## What to do

- PVC: grow it in config (`data.*.volume_gb`, `observability.*_gb`) by commit (gp3 expands online). Postgres WAL: check WALArchiveFailing first.
- Node root: container images; `crictl rmi --prune`.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
