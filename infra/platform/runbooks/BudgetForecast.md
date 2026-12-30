# BudgetForecast

Not a cluster rule. AWS Budgets forecasts over 80% of the monthly ceiling (R38), through T10's SNS topic to Q7.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- Cost Explorer by service; the rehearsal environment left running (it is on demand, L18).

## What to do

- Destroy rehearsal if idle; otherwise put it to the owner (design §4d).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
