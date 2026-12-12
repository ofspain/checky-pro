<!-- MODEL: Claude Opus 5.5 — Phase 1 (Specification Extraction). -->

# frontend · T80 · Phase 1 — Specification Extraction

## 1 · Rules

| ID | Rule | Source |
|---|---|---|
| **R26** | *"…and then call `DELETE /api-keys/{keyUuid}`."* | `requirements.md:87` |
| contract | 204, idempotent | `auth.yaml:393-406` |
| measured | 404 `api-key-not-found` for a key not the caller's | T79 Phase 0 |
| L6, L11 | Generated client; announced outcomes; managed focus; no server text | `design.md` |
| R30 | 401 → the session boundary | existing |

## 2 · Acceptance criteria

| AC | Criterion | Req |
|---|---|---|
| AC1 | Confirm sends `DELETE /api-keys/{keyUuid}` for the confirmed key, with the bearer, **exactly once**, and **nothing else** in the flow sends one (cites T79 AC4 for the gate) | R26 |
| AC2 | **204** → an announced success line naming the key, then the list refreshes and the key shows its `revokedAt` and no Revoke | R26, L11 |
| AC3 | **404** → an announced line that the key could not be found (no server text), then the list refreshes | measured |
| AC4 | **5xx / transport** → an announced failure line; the key stays active with its Revoke; **no refresh claims otherwise** | L11 |
| AC5 | **401** → the existing session boundary, nothing else | R30 |
| AC6 | While in flight: that key's Revoke is busy (`aria-busy`) and does nothing; other keys are unaffected | T79 gap |
| AC7 | Focus after the outcome is never `<body>`; after a 204 or 404 (the Revoke may be gone) it goes to a holder around the status line | L11 |
| AC8 | Catalogue; census row reclassified if the status is now read | — |

## 3 · Open questions

| # | |
|---|---|
| OQ-T80-1 | Success line naming the key by name and prefix, or a generic line? Proposal: named |
| OQ-T80-2 | 404 wording: *"could not be found"* is honest for both "not yours" and "deleted" |
| OQ-T80-3 | Does reading `response.status` change the census `kind`? (`non-reader` is about the body, measured in its source comments; check) |
