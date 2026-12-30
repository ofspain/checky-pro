# HeldPaymentsOpen

Payments are HELD with no CLOSED decision. A ticket, not a page.

Thresholds are `config/<env>.yaml` `observability.alerts` (R35); the rule is in `gitops/infrastructure/observability-rules/rules.yaml`.

## First checks

- Payment's held-payments view (GET of open holds, R20); each hold's reason.

## What to do

- An operator decides each: confirm, re-screen or re-verify (payment's hold endpoints).

A console or `kubectl` change made here is written into this runbook and brought back into code the same day (agents.md).
