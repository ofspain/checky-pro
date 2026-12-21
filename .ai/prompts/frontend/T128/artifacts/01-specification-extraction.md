<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T128 · Phase 1 — Specification Extraction

## Business Rules
- **R36**: "WHEN a merchant requests history or an export, THEN the SPA SHALL show only that merchant's data and present
  every amount as a decimal string." The export half is T129; the amount half is T130.

## Locked Decisions
- T98 D6: one bad row fails the whole read.
- L6: the generated client. L18: the boundary supplies the bearer.
- The server is the authority on access. Anything the SPA checks is a second line, never a replacement.

## Acceptance Criteria (proposed, OQ-T128-1 a)
1. **Own rows show.** Every row whose `merchantAccountUuid` equals the token's `sub` is listed, in the server's order.
2. **A foreign row is never shown.** One such row fails the whole read: "failed" line, no list. The same holds for a
   missing or non-string `merchantAccountUuid`, and for a token whose `sub` cannot be read.
3. **The request names no merchant**: no query, no merchant id in the URL. T98 AC1 is cited, not repeated.
4. **A second merchant in the same tab** sees only their own list, with nothing of the first merchant's left.
5. The record.

## Open Questions
- **OQ-T128-1 (owner): should the SPA check the owner of each row?**
  - **(a)** Yes, failing the whole read on a foreign row. It makes R36's sentence true of the SPA itself, and testable.
    Cost: one more way for the list to fail, and existing list fixtures must use a matching `sub`.
  - **(b)** No: test only. The server already scopes, and the suite pins the request and AC4. The named outcome then
    rests on the server alone.
  - **(c)** Hide foreign rows and show the rest. That would mask a serious server fault.

  **(a) is proposed.**
