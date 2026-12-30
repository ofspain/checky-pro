# WALArchiveFailing

WAL archiving to S3 is failing.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- The barman-cloud sidecar's logs; the instance role's S3 permissions on the backups bucket (T9, T20 D05).

## What to do

- Fix the permission or the bucket, then confirm the failed count stops rising. WAL accumulates on the volume meanwhile: watch VolumeUsage.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
