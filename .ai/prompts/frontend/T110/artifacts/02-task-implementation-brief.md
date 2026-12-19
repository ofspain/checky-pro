<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T110 · Phase 2 — Task Implementation Brief

## Task
**T110 — Live state update** (`tasks.md:208`, R32).

## Purpose
A merchant watching an invoice sees its payment move (Seen, Finalized, Attested, moved back, On hold) as it happens.

## Scope
**In:** the detail screen re-reads the invoice and its payments while it is open, and re-renders on change.

**Out:**
- the notification stream (T123-T127);
- the invoice list (no task asks for it);
- the receipt (T112+).

## Proposed mechanism (OQ-T110-1, owner; proposed (a))

- **(a) Re-read on an interval.** While the screen is mounted and `document.visibilityState` is "visible", re-read
  the invoice and its payments every **5 s**, using the same generated-client calls as today. A hidden tab pauses;
  becoming visible re-reads at once.
  - This reaches every state (00 §2) and needs no new L6 exception.
  - Cost: two GETs per 5 s per open, visible detail screen.
- **(b) Re-read when a stream notification arrives.** Cheaper, but it misses ATTESTED, HELD and reorgs (00 §2), and
  it depends on T123's reader, which is not built.
- **(c) (b) plus a slow interval for the rest.** The most complete, and the most code.

## Proposed rules (frozen with (a) unless overridden)

| Case | Rule |
|---|---|
| A refresh fails (network, 5xx) | keep the last good view; retry on the next tick; no message, because a transient failure does not make the shown state untrue. A 401 goes to the session boundary, as every call does |
| A refresh returns a bad body | same as a failure: keep the last good view. Exactly what the reader rejects stays T105-T106's rule |
| No change | no re-render that moves focus or resets anything |
| Unmount | the timer and listener are cleared; no request after unmount |

## Announcement (OQ-T110-2, owner; proposed (a))

- **(a)** A changed payment status is announced politely in the screen's existing live region, as one line:
  "Payment status: On hold", for example. WCAG 4.1.3 treats a status change the user did not ask for as a status
  message.
- **(b)** Not announced. The screen updates silently.

## Files to Create
`features/invoices/paymentStateUpdatesWithoutReload.test.tsx`, using fake timers.

## Files to Modify
`InvoiceDetailScreen.tsx` and `catalogue.ts` (the announcement line, if (a)).

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`.

## Acceptance Criteria
1. SEEN → FINALIZED → ATTESTED on successive reads appears with no reload, using the live T105 bodies. The invoice's
   state follows (OPEN → PAID).
2. A reorg (T106's live WATCHING body) and HELD (T108's live body) appear the same way.
3. A failed or bad refresh keeps the last good view; the next good one applies.
4. A hidden tab makes no request; becoming visible re-reads at once.
5. After unmount, no request.
6. If (a) for OQ-T110-2: a changed status is announced once; an unchanged one is not.
7. The record.

## Open Questions
OQ-T110-1 and OQ-T110-2, above.
