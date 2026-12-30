# PublicProbeFailing

Not a cluster rule. The external uptime checker (OQ-T23-1) failed 2 of 3 checks: the public site is unreachable from outside, and a dead cluster still pages this way.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- Cloudflare status; TunnelConnectorsDown; the gateway's pods; the app's own health.

## What to do

- Work outward in: tunnel, gateway, service. If the cluster is down, see NodeNotReady and APIServerDown.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
