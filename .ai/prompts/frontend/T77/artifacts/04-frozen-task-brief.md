<!-- MODEL: Claude Opus 5.5 — Phase 4 (Freeze). -->

# frontend · T77 · Phase 4 — Frozen Task Brief

**STATUS: FROZEN** (2026-12-12). Downstream phases may not renegotiate it.

| | |
|---|---|
| **Task** | T77 — List shows contract fields (R25) |
| **Consumes** | `02-task-implementation-brief.md`, `03-design-challenge.md` (Kimi 2.7) |

## 0 · Measured before freezing (Node 26.5, the engine jsdom runs in; machine time zone Africa/Lagos)

| Server string | `new Date()` | `Intl.DateTimeFormat('en', medium/short)` |
|---|---|---|
| `…T10:56:31.556380Z` (6 fractional digits, measured live) | parses (ms precision) | `Dec 12, 2026, 11:56 AM` |
| `…T08:26:18.430423758Z` (9 digits, measured in T74) | parses | formats |
| `…T10:56:31Z` and `…31.5Z` | parse | format |
| **`not-a-date`, `""`** | **Invalid Date** | **throws `RangeError`** |

**So a single unparseable timestamp would throw during render and take down the whole screen**, create form
included. Phase 3 did not see it. D2 below handles it.

## 1 · Phase 3 (Kimi), item by item

| # | Kimi | Decision | Reason |
|---|---|---|---|
| 1 | `keys` + `listStatus`, orthogonal to the create status | **ACCEPTED, plus a guard** | Two loads can overlap (mount, then a dismiss). **The latest wins** via a request generation, the same shape as T75's copy guard |
| 2 | Fetch on mount, and from `dismiss()`; never while a key is shown | ACCEPTED | — |
| 3 | `GET` read through the generated client; census `reader` / `streams: false` | ACCEPTED | A rejected promise (unparseable body, transport) and a non-array `data` are both `'failed'` |
| 4 | **Split `FieldList` (`<dl>`) and `FieldListItem` (`<dt>`+`<dd>`)** to avoid the first three-tag primitive | **ACCEPTED** | Right, and it follows `RecoveryCodeList`'s container/item logic |
| 4b | **Each key a sibling `<dl>`, with nothing grouping them** | **REJECTED in part** | Several adjacent description lists announce as unrelated groups: a screen-reader visitor cannot tell how many keys there are or where one ends, which is exactly the argument `RecoveryCodeList` was built on. **A fourth primitive, `EntryList`**: `<ul aria-label>` with one `<li>` per child. Each key's `<dl>` is one entry |
| 5 | `Timestamp` with `locale` from `i18n.language`; `<time dateTime>` exact | **ACCEPTED, plus D2** | §0: an unparseable value must not throw |
| 6 | Explicit allow-list JSX, no spread, no `Object.entries` | ACCEPTED | — |
| 7 | Test the visible text with the same `Intl` options | **ACCEPTED as secondary** | It is a mirror of the implementation; the **exact `dateTime`** is the real assertion |
| 8 | Catalogue words | **ACCEPTED, three reworded** | `listEmpty` 'You have no API keys.'; `listFailure` 'Your API keys could not be loaded.', parallel to `failureMessage`; plus `listLabel` for the `<ul aria-label>` |
| 9 | Time zone: the environment default | ACCEPTED | The visitor's own zone; the exact UTC value stays in `dateTime` |

## 2 · Frozen decisions

| D | Decision |
|---|---|
| **D1** | Four primitives: `EntryList` (`<ul aria-label>` + `<li>` per child), `FieldList` (`<dl>`), `FieldListItem` (`<dt>`+`<dd>`), `Timestamp` (`<time dateTime>`). Primitives 20-23 |
| **D2** | `Timestamp` formats only a value that parses; **otherwise it renders the server string as given**, still in `<time dateTime>`. It never throws |
| **D3** | `loadKeys()` bumps a list generation; only the latest response may set `keys` or `listStatus` |
| **D4** | Loads on mount and on `dismiss()`; **never** while `status === 'created'` |
| **D5** | `GET('/api-keys')`; `'loaded'` only when `data` is an array; anything else is `'failed'` |
| **D6** | Seven allow-listed fields per key, in R25's order. `keyUuid` is the React key, **never rendered**. No spread, `Object.entries`, `Object.keys` or `Object.values` on a metadata object |
| **D7** | `null` reads as `neverUsed` / `doesNotExpire` / `active`; empty `scopes` reads as `noScopes`; scopes joined by `', '` |
| **D8** | The list's loading, empty and failure lines sit in the existing `StatusRegion`; the list never hides the create form, and the create flow never hides the list, except while a key is shown (the list is not refreshed then, but stays rendered) |

## 3 · Frozen acceptance criteria

| AC | Criterion |
|---|---|
| **AC1** | One `EntryList` entry per key, in the server's order; each holds seven `<dt>`/`<dd>` pairs labelled from the catalogue, in R25's order; `name` and `prefix` byte-for-byte |
| **AC2** | Every non-null timestamp is a `<time>` whose `dateTime` **equals the server string exactly** (6- and 9-digit fractions included); visible text as `Intl` formats it. The three `null` words are distinct. **An unparseable timestamp renders as given and the screen survives** |
| **AC3** | Scopes in order, joined; empty reads `noScopes` |
| **AC4** | With `keyUuid`, `plaintextKey` and `secretHash` in every fixture object, none is in any text or attribute; the source scan bans spread and `Object.*` iteration of metadata |
| **AC5** | Loading announced; `[]` shows `listEmpty`; 500, an unparseable body, a transport failure and a non-array body show `listFailure` with no server text; in every case the create form is present |
| **AC6** | A revoked key stays listed with its `revokedAt` time |
| **AC7** | Dismiss triggers exactly one more `GET`, and the new key's entry appears; **no `GET` is sent while a key is shown**; a slow first load that resolves after a refresh does not overwrite it |
| **AC8** | Catalogue both ways; census rows; T78 cited |

## 4 · Files

**Create:** the four primitives; `apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx`. **Modify:** `ApiKeysScreen.tsx`,
`index.ts`, `catalogue.ts`, the client and primitives censuses, and witnesses from their own failures. T74-T76's
transports answer `POST` only, so their `GET`s will now 404; they are **measured**, and amended only if they fail.
**Not:** `spec/**`, `contracts/**`, `services/**`, `features/mfa/**`.

## 5 · Open questions

`design.md:131` (spec defect, recorded). `OQ-T74-4`, `OQ-T74-5`, `OQ-T75-3`, `OQ-T76-1`, `OQ-T76-3` carried.
