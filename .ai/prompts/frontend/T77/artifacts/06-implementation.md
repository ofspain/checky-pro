<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T77 · Phase 6 — Implementation

## 1 · Production

| File | What |
|---|---|
| `app/ui/EntryList.tsx` | **new**, primitive 20: `<ul aria-label>`, `Children.map` → `<li>` |
| `app/ui/FieldList.tsx` | **new**, 21: `<dl>` grid, label column `max-content` |
| `app/ui/FieldListItem.tsx` | **new**, 22: `<dt>` muted + `<dd>` `break-all` as a fragment; ref → `<dd>` |
| `app/ui/Timestamp.tsx` | **new**, 23: `Intl.DateTimeFormat(locale, medium/short)` only when `new Date(value)` parses, else `value` as given; `tabular-nums` |
| `app/ui/index.ts` | four exports |
| `i18n/catalogue.ts` | 14 keys |
| `features/api-keys/ApiKeysScreen.tsx` | local `KeyMetadata` type (8 fields read); list state, `loadKeys()`, mount effect, refresh in `dismiss()`, three status lines, the list |

## 2 · Tests changed for the new behaviour, not weakened

| Suite | Change | Why |
|---|---|---|
| `apiKeyCreationRejectedWithoutMfaShowsFixedCopy` | transport answers `GET /api-keys` with `[]`, recorded apart from `sent` | Its transport 404'd every `GET`; all `sent` counts are about the create request. 11 cases failed on the extra `GET`, none on its own subject |
| `generatedClientCallsDoNotParseBodiesTheyNeverRead` | row `GET` / `reader` / `streams: false` | census |
| `screensRenderThroughDesignSystemPrimitivesOnly` | four primitives in every table; 23 / 22 / 10 / 39; catalogue key set +14; style census; ref targets `UL`, `DL`, `DD`, `TIME` | census. It also demanded a class on `Timestamp`, which is how `tabular-nums` arrived |
| three witness suites | nineteen → twenty-three, thirty-five → thirty-nine | witnesses |

One mount-effect lint directive was removed: `lintRejectsHandWrittenBackendFetch` forbids inline directives, and
the rule it named is not configured anyway.

## 3 · The named suite: 18 cases

| Group | Cases |
|---|---|
| fixtures | measured shape pinned (keys, 32-char prefix, nulls, 6- and 9-digit fractions) |
| AC1 | labelled list, one entry per key, server order · seven labels in R25 order and nothing else · name/prefix byte-for-byte |
| AC2 | exact `dateTime` + `Intl` text for five times · three distinct null words · unparseable time shown as given, screen survives |
| AC3 | scopes joined in order; empty → `noScopes` |
| AC4 | `keyUuid`, `plaintextKey`, `secretHash`, `QXJZ` in no text or attribute · source scan: no spread/`Object.*`, `key.` reads exactly the eight |
| AC5 | loading announced while held · empty line, no list, form present · 500 / bad JSON / non-array / transport → failure, no server text, form present |
| AC6 | revoked key listed with its `revokedAt` |
| AC7 | no `GET` while the key shows, exactly one on dismiss, new key listed · a slow first load does not overwrite the refresh |
| AC8 | 14 keys rendered by literal `t()` · tasks 77 and 78 both name this suite |

`showList()` asserts that the list rendered with N entries before any case reads it (outcome reached, not
non-empty). Drivers `focus()` then `click()`.

## 4 · Gates

`tsc` 0, `oxlint` 0, **2751/2751 across 62 files**, four consecutive runs. **One earlier full run showed 1 failure
that I did not capture**; it was not reproduced in the four runs after it, including one with no change between them
but a type-only edit. Recorded, not explained.

## 5 · Open

- **OQ-T77-3:** T78 verifies the same suite name (`tasks.md:147`). The AC4 cases already cover "no secret field
  rendered" for the fields the fixture invents; whether T78 needs more is T78's question.
- `design.md:131` (stale `prefix` line) carried.
