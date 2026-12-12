<!-- MODEL: Claude Opus 5.5 — Phase 0 (Repository Understanding). -->

# frontend · T78 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | T78 — List never shows a secret (R25) |
| **Statement** | *"No secret field is rendered anywhere in the list. Verifies `apiKeyListShowsOnlyContractFieldsAndNeverSecrets`."* (`tasks.md:147`) |

## 1 · What exists (T77, closed PASS, b17e04bb)

| Thing | Fact |
|---|---|
| The list | `ApiKeysScreen.tsx`: `GET /api-keys` on mount and after dismiss; each key a `FieldList` of seven named reads; `keyUuid` is React's key only |
| The suite | **Shared with T77**: `apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx`, 19 cases |
| What T77 already proves about secrets (its AC4) | Two **fixed** extra field names (`plaintextKey`, `secretHash`) and `keyUuid` reach no text or attribute; a source scan bans spread and `Object.*` over a metadata object and pins the eight fields read |
| Known limit (TR-T77-34) | The scan does not see a field read through a cast |

## 2 · Facts that bear on "secret"

| Fact | Source |
|---|---|
| The only secret the SPA ever holds is a created key's `plaintextKey` (`ApiKeyCreated`), shown once by T75 and cleared by T76 | `auth.yaml:813-820`; T75, T76 |
| **`prefix` IS the plaintext's text before its `.`** (32 characters, `ck_live_` + 24): measured in T77 Phase 0 §2. The secret is the part **after** the `.` | measured 2026-12-12 |
| The contract calls `prefix` *"Never the credential itself"* | `auth.yaml:837-840` |
| The live `GET` returns exactly the eight contract fields | measured, T77 Phase 0 |
| After a create and a dismiss, the new key's metadata is fetched and listed | T77 AC7 |

So **"anywhere in the list" has an edge T77 did not test**: right after a create, the list holds an entry whose
`prefix` is literally the first half of a plaintext the screen held moments earlier. A test that searches for the
whole plaintext passes even if the secret half leaked; the needle must be the part after the `.`.

## 3 · Unknowns

| # | |
|---|---|
| U1 | Whether T78 adds cases to the shared suite or only cites T77's (tasks 77 and 78 name the same suite) |
| U2 | Whether the SPA defends against a **backend regression** that puts the credential into an allowed field (for example a `prefix` containing the `.` and the secret) |
| U3 | Extra fields under **arbitrary** names, and nested objects or arrays, not just the two T77 named |
| U4 | The list's non-list states (loading, empty, failure) and the stale list kept on screen while a key is shown |
