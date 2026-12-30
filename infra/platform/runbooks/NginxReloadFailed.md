# NginxReloadFailed

A gateway data-plane copy logged `[emerg]`: its configuration did not load (Vector counts these). Inert until T19.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- The gateway pod's logs around the line; the last route or limit commit.

## What to do

- Revert the commit. The copy keeps serving its previous configuration.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
