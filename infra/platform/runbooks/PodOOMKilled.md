# PodOOMKilled

A container was OOM-killed: it reached its memory limit.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n <ns> describe pod <pod>` (Last State: OOMKilled); the service dashboard's memory panel.

## What to do

- Raise the figure in config (`apps.<svc>.memory_mib`, keeping heap 192 MiB under it), by commit; T27 re-measures.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
