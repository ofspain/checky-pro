# PodCrashLooping

A container is in CrashLoopBackOff.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n <ns> logs <pod> --previous`; `kubectl -n <ns> describe pod <pod>` (exit code, OOM).

## What to do

- Roll back the commit that changed it (Flux reconciles the revert). A failed migration holds a service back instead (R29): see the migrate layer.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
