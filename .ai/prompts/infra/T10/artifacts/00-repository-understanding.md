# infra · T10 · Phase 0 — Repository Understanding

## 1. Architecture summary

- **Placement.** The ops stack is last in `app.ORDER`. It may use network, security, data and cluster.
  - It holds nothing stateful (L6). Its trail writes to the `cloudtrail` bucket, which the data stack already
    creates: SSE-S3, `RETAIN`, TLS-only, with no policy statements for the trail yet (T8 D13; handed to task 10).
  - The data stack cannot reference the ops stack (T5 D01). So the trail's bucket-policy statements must name the
    trail by a deterministic ARN, as T7 and T8 named task 9's roles: a `naming.trail_name`.
- **What it reads:**
  - **cluster (T9):** `instances`, for the status-check alarms.
  - **budget config:** `monthly_usd: 300`, `alert_percentages: [80, 100]`.
- **The owner's values** (design §4b Q7), still null:
  - `owner.alert_email`: a dedicated ops address, never a personal one.
  - `owner.alert_webhook_ssm_parameter`: the webhook URL is a secret, so only its SSM name is in config.
- **Cost line:** design §4d prices 6 status-check alarms at USD 0.60, and says AWS Budgets is not included.
- **Guard:** the types this task adds (SNS, Budgets, CloudWatch alarms, CloudTrail) are not classified yet.

## 2. Existing code this task touches

| Exists | New |
|---|---|
| `stacks/ops.py` (shell, acknowledged empty) | budget, alarms, topic, trail |
| `stacks/data.py` `cloudtrail` bucket | the trail's two policy statements (T8 handoff) |
| `naming.py` | `trail_name` |
| `replacement_guard.py` | the new types |

## 3. Established patterns

- Config first. Deny-only bucket policies plus service-principal allows conditioned on `aws:SourceArn`.
- Test-owned expected tables. Fixtures per R-number.
- A value still to be given is never guessed (OQ-T02-1): `refuse_nulls` stops a render target that emits a null
  owner value.

## 4. Testing conventions

As T6–T9.

## 5. Known gaps / unknowns

- **Q7 is still to be given**, and the alert route needs it (design §4b: "A task that needs a value still to be
  given stops at that point and asks").
- **How a chat webhook is reached.** SNS's HTTPS subscriptions must be confirmed by the endpoint, which a Slack or
  Telegram webhook cannot do. A formatter Lambda would read the URL from SSM.
- **Encryption of the alert topic.** CloudWatch and Budgets must be allowed to publish to an encrypted topic.
- **Which status checks alarm.** System, instance, and attached-EBS. Simplified automatic recovery already acts on
  system failures (T9).
- **Budgets pricing,** which the §4d table leaves out.
