# DeploymentReplicasUnavailable

A Deployment has had unavailable replicas for `deployment_unavailable_minutes`.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n <ns> rollout status deploy/<name>`; pending pods' events (scheduling, image pull, readiness).

## What to do

- Unschedulable: capacity (design §4e). Image pull: the digest in `apps-values`. Readiness: the service's logs.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
