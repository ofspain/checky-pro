<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T77 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T77 — List shows contract fields (R25) |
| **Statement** | *"The list shows `name`, `prefix`, `scopes`, `createdAt`, `lastUsedAt`, `expiresAt`, and `revokedAt`. Verifies `apiKeyListShowsOnlyContractFieldsAndNeverSecrets`."* (`tasks.md:146`) |

## 1 · What exists

| Thing | Where | Fact |
|---|---|---|
| `ApiKeysScreen` | `features/api-keys/` (T74-T76) | The create form, the 403 and failure arms, the key-once view. **No list, and no `GET`** |
| `GET /api-keys` → `ApiKeyMetadata[]` | `auth.yaml:380-391`, `:827-861` | Required: `keyUuid, name, prefix, scopes, createdAt`. Nullable: `lastUsedAt, expiresAt, revokedAt` (`date-time`). `prefix` documents itself as *"the non-secret ck_live_xxxx lookup handle… never the credential itself"* |
| Primitives | `app/ui/` (19) | **Nothing renders a record, a field/value pair, a date or a table.** `RecoveryCodeList` is a `<ul>` of strings |
| Dates | whole `src/` | **No date formatting anywhere**: this is the SPA's first timestamp |
| Generated client | `api/client.ts` | `GET` with `data` parsing; the census `generatedClientCallsDoNotParseBodiesTheyNeverRead` will need a `reader` row |

## 2 · Measured live (2026-12-12, fresh MERCHANT with two-factor)

| Fact | Value |
|---|---|
| A caller with no keys (USER or MERCHANT) | `200 []`. **Listing is not role-gated**: it lists the caller's own keys |
| No token | `401`, no body |
| Order | **creation order**, as returned. The contract states no order |
| `prefix` | 32 characters, `ck_live_` + 24, which is the key's whole text before the `.`. Non-secret by contract |
| `scopes` | `["merchant.api"]` on every key |
| `lastUsedAt` | `null` until the key is exchanged (`POST /api-keys/token`), then a timestamp |
| `expiresAt` | `null` on every key: create takes no expiry |
| `revokedAt` | `null`, or set after `DELETE`. **A revoked key stays in the list** |
| Timestamps | ISO 8601 UTC with **varying fractional precision** (`…31.556380Z`) |
| `name` | as created, padding kept (`"  padded  "`) |
| Headers | `application/json`, `Cache-Control: no-store` |

## 3 · Testing conventions

As T74-T76. The state walk (T76) is not needed here: the list holds no secret.

## 4 · Unknowns

| # | |
|---|---|
| U1 | How a record is rendered accessibly: a table, or a list of description lists. No primitive exists |
| U2 | How a timestamp is shown: locale and time zone. The SPA has never formatted one |
| U3 | What a `null` reads as, per field (never used / no expiry / not revoked) |
| U4 | When the list refreshes: on mount only, or also after a create |
| U5 | `keyUuid` is a contract field that R25 does **not** list: is it displayed? |
