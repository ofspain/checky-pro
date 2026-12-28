# infra · T10 · Phase 1 — Specification Extraction

## Business Rules

- **R38:** a Budgets alert at 80% and 100% of USD 300 a month, forecast and actual. [S]
- **R51:** the budget forecast includes storage (Budgets' forecast is over the whole bill).
- **R39:** tags. **R35:** values from config.
- **OQ-T01-2 (frozen):** a CloudTrail trail of management events, with log-file validation, to the data stack's
  `RETAIN` bucket. GuardDuty and Security Hub stay out (ADR-0005).

## Locked Decisions

- **L6:** the ops stack holds nothing stateful.
- **L18:** the rehearsal environment is destroyed after use, so its trail and alarms go with it.
- **agents.md:** never the owner's personal email; credentials go in SSM.

## Files involved

`stacks/ops.py`, `stacks/data.py` (the trail's statements), `stacks/naming.py`, config/schema/render
(`budget`, `owner`), `app.REQUIRED`, `replacement_guard.py`, the exports, `cdk/README.md`, and
`cdk/tests/test_t10_ops.py`.

## Dependencies

T8's `cloudtrail` bucket, T9's `instances`, and the owner's Q7.

## Acceptance Criteria

- **AC1 (R38):** one monthly cost budget of `budget.monthly_usd`, with four notifications (actual and forecast, at
  each percentage), delivered to the alert route.
- **AC2:** per node, status-check alarms delivered to the alert route.
- **AC3 (Q7):** the alert route delivers to the ops address and to the chat webhook. The webhook URL is read from
  SSM and never committed.
- **AC4 (OQ-T01-2):** a single-region trail of management events with log-file validation, to the `cloudtrail`
  bucket. The bucket's policy allows only that trail, by `aws:SourceArn`.
- **AC5:** cdk-nag clean; types classified; exports recorded.

## Tests required

- The budget amount and the four notifications.
- The alarms per instance: metric, threshold, period and action.
- The topic's subscribers from config.
- The trail's properties.
- The bucket policy's exact trail statements.
- With `owner.alert_*` null, render refuses the cdk target (OQ-T02-1).

## Open Questions

- **OQ-T10-1 (owner, Q7):** the ops address and the chat webhook (its kind and the SSM parameter name).
- **OQ-T10-2:** how the webhook is called (a formatter Lambda, or AWS Chatbot for Slack).
- **OQ-T10-3:** how the topic is encrypted (the platform key with service grants, or SSE off).
- **OQ-T10-4:** which status-check metrics, and the alarm periods.
- **OQ-T10-5:** the trail's name and region scope (single-region, or multi-region for global-service events).
- **OQ-T10-6:** Budgets' cost, measured, and the §4d line.
