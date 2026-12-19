<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T110 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T110): an open invoice updates its payments live, announcing each change (R32)
```

## Commit message

```
While the invoice detail is open and visible it re-reads the invoice and its
payments every 5 s, so Seen, Finalized, Attested, a reorg or a hold appears
without a reload, and the invoice's state follows. A slower older answer
never overwrites a newer one; a failed refresh keeps the last good view; a
hidden tab sends nothing and re-reads on return; leaving stops it. Each
changed payment status is announced once, never on arrival; focus never
moves. The notification stream could not drive this: it carries only
payment.seen and payment.finalized.
```

## Files

| Production | Tests |
|---|---|
| `features/invoices/InvoiceDetailScreen.tsx`, `paymentState.ts`, `i18n/catalogue.ts` | `features/invoices/paymentStateUpdatesWithoutReload.test.tsx` (new, 11); the design-suite key pin; the AC6 timer allowlist row and its title in three suites |

## Verification

- `tsc` 0, `oxlint` 0.
- Whole suite **3654/3654**.
- Harness: 15 rows, 14/14 killed.
- Per-case: **11/11**.
