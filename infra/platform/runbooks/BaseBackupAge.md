# BaseBackupAge

No base backup has completed for `base_backup_age_hours` (daily at 02:00 UTC, R9).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n postgres get backups`; the last one's status and error.

## What to do

- Take one on demand: `kubectl -n postgres create -f` a Backup for themistra-pg (as T20's check does), then find why the schedule failed.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
