# ProviderDisagreementRate

Crypto's providers for a chain disagree more than `provider_disagreements_per_15m` times in 15 minutes.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- Crypto's logs for the disagreeing provider; its status page.

## What to do

- Crypto holds disputed facts (crypto L2) and marks the provider unhealthy. Replace a persistently wrong provider in config (Q9).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
