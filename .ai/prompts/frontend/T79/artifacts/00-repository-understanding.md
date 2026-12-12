<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T79 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T79 — Revoke needs confirmation (R26) |
| **Statement** | *"Revoke requires an explicit confirmation step. Verifies `apiKeyRevokeRequiresConfirmation`."* (`tasks.md:148`) |
| **Sibling** | T80 *"Confirmed revoke calls `DELETE /api-keys/{keyUuid}`"*, its own suite `apiKeyRevokeCallsDeleteAfterConfirm` (`tasks.md:149`) |

## 1 · What exists

| Thing | Fact |
|---|---|
| The list | T77-T78: `ApiKeysScreen.tsx`, one `FieldList` per key in an `EntryList`; `keyUuid` held as React's key, never rendered |
| **A confirmation pattern** | **None in the SPA.** No dialog primitive; no screen asks "are you sure". The sessions screen (R22 revoke-one / revoke-all) is not built. T79 is the first |
| `ActionButton` | `children`, `onClick`, `aria-describedby`, `aria-disabled`, `aria-busy`; no `aria-label` prop |
| Catalogue interpolation | Exists (`passwordGuidance: '…{{min}}…{{max}}…'`) |

## 2 · Measured live (2026-12-12, two fresh MERCHANTs, through the edge)

| Request | Result |
|---|---|
| Owner `DELETE /api-keys/{uuid}` | **204**, no body; the key stays listed with `revokedAt` set (T77) |
| Repeat | **204** (idempotent, as the contract says) |
| **Another merchant's key** | **404** `application/problem+json`, type `…/api-key-not-found`; the owner's key is untouched. **The contract documents only 204** |
| Malformed UUID | **500** `internal-error` (a backend defect; the SPA only ever sends a server-given UUID) |
| No token | 401, no body |

## 3 · Unknowns

| # | |
|---|---|
| U1 | **Where the confirmation lives**: inline in the key's entry, or a modal dialog. No dialog primitive exists; a modal needs focus trapping, `Escape`, inert background |
| U2 | **The split with T80**: T79 must build *something* the confirm button does. Does T79 send the `DELETE`, or stop at the confirmation? |
| U3 | **Already-revoked keys**: offer revoke at all? (`DELETE` is idempotent, so it is harmless but meaningless) |
| U4 | **Naming**: several "Revoke" buttons in one list need distinct accessible names |
| U5 | **Focus**: where focus goes on Revoke, on Cancel, and after a confirmed revoke |
| U6 | One confirmation open at a time, or one per key? |
