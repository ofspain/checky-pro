<!-- MODEL: Claude Opus 5.5 — Phase 6 (Implementation). -->

# frontend · T78 · Phase 6 — Implementation

## 1 · Production

`ApiKeysScreen.tsx`: `prefixForDisplay(prefix)` at `:73` (`indexOf('.')`, slice before it, else unchanged), used
at `:271`, the only render of `key.prefix`. T77's source scan still sees the same eight fields.

## 2 · The suite (shared with T77): 19 → 26 cases

T77's cases are unchanged. Two helpers moved from AC7's `describe` to module scope with identical bodies, and
`arrive()` now records its router.

| Case | Asserts (positive first, then the negative) |
|---|---|
| fixture pin | the handle is `NEW_META.prefix`; the secret half is > 16 chars and not inside the handle |
| AC1 | after create → Done → refresh, the new entry's prefix is exactly the handle; the secret half is in no text or attribute |
| AC2 | with the key shown and the list on screen: the secret half occurs **exactly once** in the text; not in the list's text; the whole key not in the list; in no attribute |
| AC3 | eight extras (six names, a nested object, an array) carrying one sentinel: the list rendered; the sentinel nowhere |
| AC4 | `prefix: NEW_KEY` renders exactly the handle; the secret half nowhere |
| AC5 | a `201`-shaped body returned to the list read with status 200: `listFailure`; neither half anywhere |
| AC6 | full create → dismiss → refresh with extras, six console methods spied: the refreshed list reached; neither the secret half nor the sentinel in storage, URL, router location, history state or any console call |

## 3 · Gates

`tsc` 0, `oxlint` 0, **2759 / 2759**, 62 files.
