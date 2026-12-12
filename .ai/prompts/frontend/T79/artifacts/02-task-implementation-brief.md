<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T79 · Phase 2 — Task Implementation Brief

## Task

**T79 — Revoke needs confirmation** (`tasks.md:148`, R26).

## Purpose

Revoking a key breaks every integration that uses it, at once and for good. One stray click must not do that.

## Scope

**In:** a Revoke control per active key; an inline confirmation naming the key; Cancel; a Confirm that sends the
`DELETE` (gated). **Out (T80):** the `DELETE`'s outcomes (204, 404, failure, transport), the refresh after it,
its in-flight state. **Out:** revoke-all (not specified).

## Business Rules

R26; L11.

## Locked Decisions

L6 (generated client), L11, L13 (no dialog library).

## Dependencies

T77-T78's list; `ActionButton`; `DELETE /api-keys/{keyUuid}`.

## Inputs

The listed `KeyMetadata`; activation of Revoke, Cancel, Confirm.

## Outputs

A confirmation region in the key's entry; on Confirm, one `DELETE`.

## State Changes

Screen-local `confirming: string | null` (the `keyUuid` under confirmation). Nothing persisted.

## Files to Create

`features/api-keys/apiKeyRevokeRequiresConfirmation.test.tsx`. **Possibly** a primitive if an accessible
name per button needs one (`ActionButton` has no `aria-label`; see Constraints).

## Files to Modify

`ApiKeysScreen.tsx`; `catalogue.ts`; client census (`DELETE`, and its kind); census witnesses from their failures.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`; T74-T78 suites beyond witnesses and transports that now see a new call.

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | One Revoke per **active** key, none for a revoked key; each one's accessible name names its key (`Revoke {{name}}`) so two buttons never share a name (two keys with the same name: see Open Questions) |
| **AC2** | Revoke sends **no request** and opens, inside that key's entry, a confirmation stating that integrations using the key stop working, naming the key by name **and prefix**, with Confirm and Cancel; focus moves to the confirmation's text or Cancel, never to Confirm |
| **AC3** | Cancel sends nothing, closes it, and returns focus to that key's Revoke |
| **AC4** | Confirm sends exactly one `DELETE /api-keys/{that keyUuid}`; nothing else in the flow sends one |
| **AC5** | One confirmation at a time: Revoke on another key moves the confirmation there |
| **AC6** | All by keyboard; the confirmation is announced |
| **AC7** | Catalogue; census rows |

## Required Tests

`apiKeyRevokeRequiresConfirmation`; harness (43rd copy), canary, per-case audit.

## Constraints

- **Focus never lands on Confirm by default**, so `Enter` twice cannot revoke.
- **Naming.** `ActionButton` takes no `aria-label`; visible text `Revoke` with `aria-describedby` pointing at the
  key's name, or visible text that includes the name. Proposal: **visible text includes the name**
  (`Revoke "first"`), which needs no new prop and is also clearer to sighted users.
- No modal (OQ-T79-1): an inline confirmation needs no focus trap and no inert background.

## Open Questions

- **OQ-T79-1** inline vs modal. Recommendation: inline.
- **OQ-T79-4** two keys with the **same name** (the server allows it): the prefix is the only distinguishing text.
  Proposal: the confirmation always shows the prefix; the button names stay as names (a duplicate button name is
  then possible; record, or include the prefix in the button?).
- OQ-T79-2 (undocumented 404), OQ-T79-3 (500 on malformed UUID): recorded for T80.
