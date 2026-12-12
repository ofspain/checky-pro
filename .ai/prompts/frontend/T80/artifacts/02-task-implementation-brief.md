<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T80 · Phase 2 — Task Implementation Brief

## Task

**T80 — Revoke calls DELETE** (`tasks.md:149`, R26).

## Purpose

T79 made the confirmed `DELETE` happen. T80 makes it **mean something to the visitor**: they learn whether it
worked, the list reflects the truth, and they keep their place.

## Scope

**In:** the `DELETE`'s outcomes (204, 404, other, transport, 401), the refresh, the busy state, focus after the
outcome. **Out:** the gate (T79); revoke-all (unspecified).

## Business Rules

R26; R30; L6; L11.

## Locked Decisions

L6, L11. T79 D1-D6 (the gate stays as frozen).

## Dependencies

`confirmRevoke`, `loadKeys`, `StatusRegion`, `FocusHolder`, `ActionButton`'s `aria-busy`.

## Inputs

The confirmed `keyUuid`; the `DELETE` response status.

## Outputs

An announced outcome line; a refreshed list on 204 and 404; focus on a stable holder.

## State Changes

`revokeOutcome: { kind: 'revoked' | 'notFound' | 'failed'; name; prefix } | null`; an in-flight set **mirrored in
state** (the ref decides, the state renders busy).

## Files to Create

`features/api-keys/apiKeyRevokeCallsDeleteAfterConfirm.test.tsx`.

## Files to Modify

`ApiKeysScreen.tsx`; `catalogue.ts`; census rows from their own failures; T79's suite only if its transport
cannot answer a refresh.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; T74-T79's cases.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | One `DELETE /api-keys/{that keyUuid}` with the bearer per confirmation; no other code path sends one (T79 AC4 cited, not repeated) |
| **AC2** | 204 → `revokedMessage` naming name and prefix, in the live region; then exactly one `GET`; the key shows `revokedAt` and has no Revoke |
| **AC3** | 404 → `revokeNotFoundMessage` (no server title or type), then one `GET` |
| **AC4** | 500, 403, an unexpected 200, a transport failure → `revokeFailedMessage`; **no `GET`**; the key still shows Revoke |
| **AC5** | 401 → the session boundary's own handling; no revoke line |
| **AC6** | In flight: that key's Revoke has `aria-busy="true"` and pressing it opens nothing; another key's Revoke works |
| **AC7** | After any outcome, focus is on a `FocusHolder` wrapping the outcome line, never `<body>`; a later outcome replaces the earlier line |
| **AC8** | Catalogue both ways; census as measured |

## Required Tests

`apiKeyRevokeCallsDeleteAfterConfirm`; harness (44th copy), canary, per-case audit.

## Constraints

- **Branch on status only**; read no body (the 404's problem type is measured, not needed).
- The outcome line lives in the **existing** `StatusRegion` (announced), inside a `FocusHolder`.
- A 204 that races a list load: the refresh is a normal `loadKeys()`, so T77's latest-wins guard applies.

## Open Questions

OQ-T80-1 (named success line: proposed yes), OQ-T80-2 (404 wording), OQ-T80-3 (census kind when only the status is
read).
