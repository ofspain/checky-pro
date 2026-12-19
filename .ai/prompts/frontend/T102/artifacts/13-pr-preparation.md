<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T102 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T102): an expired invoice reads Expired, from the server's state, and offers no address (R31)
```

## Commit message

```
The list and the detail screen show the server's state only, never one
worked out from the clock: an OPEN invoice past its expiresAt stays Open
while a payment may be in flight (payment-service R5), and an EXPIRED
one reads Expired. An expired invoice's address is no longer watched;
measured on the local stack, a payment to it is never recorded. So its
detail screen shows no Pay to. Every other state keeps the address.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **20 / 20**; whole **3496 / 3496**; `tsc` / `oxlint` 0 / 0; harness **17 / 17 killable killed**, no survivors,
canary live, 0 disagreements; per-case 19 / 20.

## Next

T103 (`tasks.md:198`): selecting a list row opens its detail view.
