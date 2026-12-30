# EtcdMemberDown

An etcd member's metrics endpoint is down. Inert until task 14 sets `listen-metrics-urls` on the node address.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `etcdctl member list` and `endpoint health --cluster` from a control-plane node (the etcd static pod has etcdctl).

## What to do

- Two of three keep quorum. Replace the member's node (task 16). If quorum is lost: `playbooks/restore-etcd.yml` (T15).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
