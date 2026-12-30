# EtcdNoLeader

An etcd member sees no leader: quorum is lost or the network is split.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `etcdctl endpoint status --cluster -w table` on each node; the nodes' connectivity to each other on 2380.

## What to do

- Restore connectivity first. Without quorum: `playbooks/restore-etcd.yml` from the latest snapshot (T15, R10).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
