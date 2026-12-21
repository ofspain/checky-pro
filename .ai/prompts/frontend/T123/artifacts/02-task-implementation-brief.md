<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T123 · Phase 2 — Task Implementation Brief

## Task
**T123 — Notification arrives in list** (`tasks.md:230`; R35, R59, O7).

## Purpose
A signed-in account sees its unread notifications, and a new one appears at the top the moment the server sends it.

## Scope
- **In:**
  - the generated notifications client;
  - the screen at `/app/notifications`;
  - the fetch-based SSE reader and parser;
  - the one-file lint exception;
  - the named suite.
- **Out:**
  - the reconnecting state (T124);
  - de-duplication across a resume (T125). Within one stream, an id already listed is not listed twice: that is AC2's
    list rule, not T125's resume;
  - renewal and reopen (T127);
  - links;
  - marking as read (no endpoint);
  - navigation or chrome entry points to the screen.

## Inputs
The VERBATIM live bodies and the captured stream (00 §3).

## Files to Modify / Create
As listed in 01. **The census pins are measured by the whole-suite run** and recorded in 05, none loosened:
- route sets;
- design render sites;
- the key pin;
- the generated-client census;
- `NOT_SESSION_STATE`;
- the lint pin.

## Files NOT to Modify
`spec/**`, `contracts/**`, `services/**`, and `infra/deploy/secrets/**`.

## Acceptance Criteria
AC1-AC7 as in 01. The defaults are OQ-T123-1 (a) and OQ-T123-2 (a).

## Constraints
- **The token is read from the in-memory store at open,** never cached by the reader, never logged, and never in a URL.
- **The stream response is read with `getReader()`** and decoded with `TextDecoder` in streaming mode, so a multi-byte
  character split across chunks survives.
- **A stream that ends or errors is left closed in T123.** T124 decides what follows. No retry loop is added now: an
  unbounded retry would be an unreviewed design.
- **REACHED** before every absence; **text nodes joined apart** in word scans.

## Open Questions
OQ-T123-1 and OQ-T123-2 (owner); (a) is proposed for both.
