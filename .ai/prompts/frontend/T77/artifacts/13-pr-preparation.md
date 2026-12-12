<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T77 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T77 — List shows contract fields (R25) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T77): list API keys with R25's seven fields, and nothing else
```

## Commit message

```
The API-key screen loads GET /api-keys on mount and after a created key
is dismissed (never while one is shown), and lists each key as a
labelled description list: name, prefix, scopes, createdAt, lastUsedAt,
expiresAt, revokedAt, in R25's order. Fields are read by name; keyUuid
is React's key only, and anything else the server sends is never
rendered. Times are <time dateTime> with the server's exact string and
Intl-formatted text; an unparseable time is shown as given rather than
throwing (measured: Intl throws RangeError). Nulls read "Never used",
"Does not expire", "Active". Loading, empty and failure lines are
announced; the latest load wins, on success and on failure.

Four primitives: EntryList, FieldList, FieldListItem, Timestamp.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/app/ui/EntryList.tsx`, `FieldList.tsx`, `FieldListItem.tsx`, `Timestamp.tsx` | **new**, primitives 20-23 |
| `frontend/src/app/ui/index.ts` | exports |
| `frontend/src/i18n/catalogue.ts` | 14 `apiKeys` keys |
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | list state, `loadKeys()`, the list |
| `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **new**, 19 cases |
| `frontend/src/features/api-keys/apiKeyCreationRejectedWithoutMfaShowsFixedCopy.test.tsx` | transport answers the new `GET` apart from `sent` |
| census suites (client, primitives, three witnesses) | rows and counts |

## Testing performed

| | |
|---|---|
| Named suite | **19 / 19** |
| Whole suite | **2752 / 2752**, 62 files |
| `tsc` / `oxlint` | 0 / 0 |
| Harness | 34 rows: canary killed (12 cases), **32 / 33** regressions killed (all own), TR-T77-34 predicted survivor, 0 broken, 0 disagreements |
| Per-case | 17 / 19 hit; 2 record cases |

## Open, carried

`OQ-T77-3` (T78 shares the suite) · `design.md:131` · `Timestamp` `locale` unfalsifiable with one language · one
uncaptured pre-Phase-6 failure · `OQ-T74-4`, `OQ-T74-5`, `OQ-T75-3`, `OQ-T76-1`, `OQ-T76-3`.

## Next

**T78 — List never shows a secret** (`tasks.md:147`), the same suite.
