<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T116 · Phase 2 — Task Implementation Brief

## Task
**T116 — Receipt not cached** (`tasks.md:217`, R34, R57).

## Purpose
A signed receipt never outlives its screen in the browser: no cache and no storage holds it.

## Scope
- **In:** the named suite.
- **No production change.**
- **Out:**
  - the HTTP cache (the server's `no-store`, measured);
  - the token rules (their own suite).

## Inputs
The T114 and T115 fixtures: the live receipt, payment and invoice, and the built held payment, labelled.

## Files to Create
`features/invoices/receiptNeverCachedClientSide.test.tsx`.

## Files NOT to Modify
Everything else.

## Acceptance Criteria
AC1-AC4 as in 01.

## Constraints
- **The spies are installed before render** (the token suite measured a late spy seeing nothing).
- jsdom has no `caches` and no `indexedDB`, so both are stubbed with spies, and the stubs are asserted reachable.
- **The scan:**
  - strips comments;
  - is probed with a sentinel;
  - names each matched file;
  - reads every file under the folder.
- Cite T11's receipt row, and do not restate it.

## Open Questions
None for the owner.
