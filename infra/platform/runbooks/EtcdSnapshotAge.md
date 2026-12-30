# EtcdSnapshotAge

CronJob `kube-system/etcd-snapshot` (T15) has not succeeded within `etcd_snapshot_age_hours`.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n kube-system get cronjob etcd-snapshot`, then the last Job's logs.
- The node role's S3 write to the etcd snapshot bucket (T8/T9).

## What to do

- Fix the cause, then `kubectl -n kube-system create job --from=cronjob/etcd-snapshot etcd-snapshot-now` and check the object in S3.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
