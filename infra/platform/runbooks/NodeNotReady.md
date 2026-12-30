# NodeNotReady

A node's kubelet has reported NotReady for `node_not_ready_minutes`.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl get nodes -o wide`; `kubectl describe node <node>` (conditions, last heartbeat).
- Instance health: the EC2 status checks (T10's alarms) and the SSM agent (`aws ssm describe-instance-information`).

## What to do

- A stopped or impaired instance: start it (R1/R2). Its pods come back once it is Ready.
- A lost instance: `ansible-playbook playbooks/replace-node.yml` (task 16, R3). Before then, taint it `node.kubernetes.io/out-of-service` so its stateful pods can move (design §2).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
