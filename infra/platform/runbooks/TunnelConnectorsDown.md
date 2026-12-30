# TunnelConnectorsDown

Fewer than `tunnel_connectors_min` cloudflared connections to Cloudflare (T19). Inert until T19.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n cloudflared get pods`; their logs (credential, egress to the argotunnel hosts).

## What to do

- The public site is down when no connection remains. Restore the pods; the credential is in SSM (T18).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
