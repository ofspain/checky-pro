<!-- MODEL: Claude Opus 5.5 — Phase 2 (Task Implementation Brief). -->

# frontend · T77 · Phase 2 — Task Implementation Brief

## Task

**T77 — List shows contract fields** (`tasks.md:146`, R25).

## Purpose

A merchant with several keys needs to tell them apart and see their state (used, revoked) without ever seeing a
secret again. R25 names exactly what to show.

## Scope

**In:** `GET /api-keys` on the API-key screen; render the seven R25 fields per key; loading, empty and failed
states; refresh after a key view is dismissed. **Out:** revoke (T78-T79); sorting, filtering or paging (none
specified); `keyUuid` display.

## Business Rules

R25 (seven fields; never secrets). Contract: `prefix` non-secret. L11.

## Locked Decisions

L3, L6, L11, L13, L16.

## Dependencies

`GET /api-keys` (`auth.yaml:380-391`); `createAuthApi`; `Intl.DateTimeFormat` (built in); i18n language.

## Inputs

`ApiKeyMetadata[]`, in the server's order.

## Outputs

One entry per key; each entry shows the seven fields, labelled.

## State Changes

Screen-local: `keys` (`ApiKeyMetadata[]`), a load status. Nothing persisted.

## Files to Create

- `features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx`
- **Proposed primitives** (for Phase 3 to challenge): `FieldList` (one `<dl>` of label/value pairs) and
  `Timestamp` (a `<time dateTime>` with formatted text).

## Files to Modify

`ApiKeysScreen.tsx`; `app/ui/index.ts`; `catalogue.ts`; the client census (`GET`, `reader`); the primitives census;
census witnesses from their own failures.

## Files NOT to Modify

`spec/**`, `contracts/**`, `services/**`, `features/mfa/**`, T74-T76's suites (beyond a census witness).

## Acceptance Criteria

| AC | Criterion |
|---|---|
| **AC1** | Each key is one entry with seven **labelled** fields; `name` and `prefix` byte-for-byte (padding kept); entries in the server's order |
| **AC2** | Each timestamp renders `<time dateTime>` equal to the **server string exactly**, plus visible text from `Intl.DateTimeFormat` in the visitor's language. `null` `lastUsedAt` / `expiresAt` / `revokedAt` read as three **different** catalogue words (never used / does not expire / active) |
| **AC3** | Every scope is rendered, in order; an empty array reads as a catalogue word |
| **AC4** | **Allow-list rendering**: with a fixture carrying `keyUuid`, `plaintextKey` and `secretHash`, none of the three appears in text or attributes; the source never spreads or iterates the metadata object (`Object.entries`, `{...key}`) |
| **AC5** | Loading is announced in the live region; `[]` shows the empty line; a 500, an unparseable body or a transport failure shows a failure line with no server text; the list's failure never hides the create form |
| **AC6** | A revoked key stays listed with its `revokedAt` time |
| **AC7** | Dismissing a key view re-fetches, and the new key's entry appears; the list is never fetched while a plaintext key is on screen |
| **AC8** | Words from `en.apiKeys`; census rows; T78 cited |

## Required Tests

`apiKeyListShowsOnlyContractFieldsAndNeverSecrets`; harness (41st copy), canary, per-case audit.

## Constraints

- **Never secrets:** the allow-list is the guarantee, not a deny-list of field names.
- **Dates:** no library (L13); `<time dateTime>` carries the exact server value, so the test can be exact without
  reimplementing `Intl`.
- **Fixtures:** the measured shape (§2 of Phase 0), including varying fractional precision and a padded name.
- **Order:** server order; the contract states none, so the screen imposes none.

## Open Questions

No blockers. OQ-T77-1 (time zone), OQ-T77-2 (refresh after dismiss), `design.md:131` (spec defect).
