# WatcherLag

Crypto's watcher for a chain is behind by more than `watcher_lag_seconds` (crypto agents.md: a paged metric).

**FU-T23-1:** today's gauge (`crypto.watcher.lag.seconds`) is the time since the watched address's last transaction, so a quiet address reaches the threshold too. Until crypto has a head-lag meter, check whether the address simply had no traffic.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- Crypto's logs; its providers' health (ProviderDisagreementRate); egress to the provider hosts.

## What to do

- Provider outage: the remaining providers carry on. All down: payments wait; nothing is attested on stale data.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
