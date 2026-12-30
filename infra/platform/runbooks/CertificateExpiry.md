# CertificateExpiry

A cert-manager Certificate expires within `certificate_expiry_days`.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl get certificates -A`; `kubectl describe certificate <name>` and its CertificateRequest.

## What to do

- Renewal failed: fix the issuer and cert-manager renews. The edge certificate is Cloudflare's (T18/T19), not this alert's.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
