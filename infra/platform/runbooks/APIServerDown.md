# APIServerDown

Fewer API servers answer than there are nodes; every node runs one (L11).

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl get --raw /readyz?verbose` through each node's API proxy (L11).
- On the node: `crictl ps --name kube-apiserver`, `journalctl -u kubelet`, the static pod's logs.

## What to do

- The other two serve the API meanwhile. Restart the static pod by moving its manifest out and back in, or replace the node (task 16).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
