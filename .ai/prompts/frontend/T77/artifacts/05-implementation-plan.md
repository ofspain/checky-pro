<!-- MODEL: Claude Opus 5.5 — Phase 5 (Implementation Plan). -->

# frontend · T77 · Phase 5 — Implementation Plan

| Step | Change | Frozen |
|---|---|---|
| 1 | `EntryList` (`<ul aria-label>` + `<li>` per child), `FieldList` (`<dl>`), `FieldListItem` (`<dt>`+`<dd>`, ref to the `<dd>`), `Timestamp` (`<time dateTime>`, never throws). Exported from `index.ts` | D1, D2 |
| 2 | Fourteen `apiKeys` catalogue keys | D7, AC8 |
| 3 | `ApiKeysScreen`: `keys`, `listStatus` (starts `'loading'`), `listGeneration`; `loadKeys()` on mount and at the end of `dismiss()` | D3, D4, D5 |
| 4 | The list: `keys.map` over an explicit seven-field `FieldList`, `keyUuid` as React key only; status lines in the existing `StatusRegion` | D6, D7, D8 |
| 5 | Census rows: client `GET` / `reader` / `streams: false`; primitives 19 → 23, bearers 18 → 22, exceptions 8 → 10, union 35 → 39; witnesses in three suites | AC8 |
| 6 | T74's transport answers the new `GET` with `[]` and keeps it out of `sent` | §4 |
| 7 | The named suite | all |

`listStatus` starts at `'loading'` rather than an `'idle'` that the mount effect would immediately replace, so the
first paint already announces the load and no `'idle'` arm exists to test.
