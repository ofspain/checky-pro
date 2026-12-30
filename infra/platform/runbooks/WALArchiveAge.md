# WALArchiveAge

No WAL segment has been archived for `wal_archive_age_minutes` (L12: `archive_timeout_s` forces one a minute).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n postgres get cluster themistra-pg -o jsonpath='{.status.conditions}'` (ContinuousArchiving); the plugin sidecar's logs.

## What to do

- See WALArchiveFailing. Recovery point objective is at risk until archiving resumes.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
