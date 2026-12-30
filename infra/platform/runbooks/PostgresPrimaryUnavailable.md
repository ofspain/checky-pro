# PostgresPrimaryUnavailable

No instance reports itself primary.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- `kubectl -n postgres get cluster themistra-pg`; `kubectl cnpg status themistra-pg -n postgres` if the plugin is installed.

## What to do

- The operator promotes a standby (R4); if it does not, check CNPGOperatorUnavailable. Never promote by hand outside the operator.

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
