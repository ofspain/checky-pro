<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T127 · Phase 1 — Specification Extraction

## Business Rules
- **R59**: reopen after a successful renewal.
- **L18**: single-flight renewal per tab; cross-tab sharing (not wired; 00 §3.3).

## Locked Decisions
- T126 D1 and D3. T126's D2 was removed as an equivalent mutant;
- agents.md:64: the boundary owns renewal;
- `crossTabRenewal.ts`: its wiring is task 33's and R21's.

## Acceptance Criteria (proposed, OQ-T127-1 a)
1. **A stream 401 that joins a renewal another call started** reopens once, with that renewal's token, when it lands.
   It starts no second renewal.
2. **An open stream is not reopened** by a renewal elsewhere. It keeps its connection, and its next open reads the
   new token.
3. **A renewal that lands after the stream has left** reopens nothing (T126 row 8, cited).
4. The record.

## Open Questions
- **OQ-T127-1 (owner): T127's scope.**
  - **(a)** Test only. Pin 1 and 2 above, the two orders T126 did not. R59's reopen and L18's in-tab half are met by
    T126 and this suite. The cross-tab half stays task 33's.
  - **(b)** Also reopen an **open** stream proactively on any successful renewal, so it carries the newest token.
    That needs an event from the boundary, and it buys nothing: SSE checks the token at open only.
  - **(c)** Mark T127 not built until cross-tab renewal is wired.

  **(a) is proposed.**

## Follow-ups
**FU-T127-1 (frontend, task 33's):** wire `shareRenewalAcrossTabs` into `tabSessionBoundary`. Then a sibling tab's
renewal reaches this tab, and the stream's next open uses it with no stream change.
