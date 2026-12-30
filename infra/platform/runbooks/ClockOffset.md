# ClockOffset

chrony's offset exceeds `clock_offset_ms`, or it is unsynchronised (R34). Tokens fail validation on skew (agents.md).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- On the node: `chronyc tracking`, `chronyc sources -v`. The source must be 169.254.169.123 (Amazon Time Sync, T12).

## What to do

- `systemctl restart chronyd`, then `chronyc makestep`. If the source is unreachable, check the instance's link-local route.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
