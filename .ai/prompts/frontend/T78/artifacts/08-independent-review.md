<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T78 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T78 — API-key list never shows a secret (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **26 / 26 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2759 / 2759 passed**, 62 files |
| `python3 -I .ai/prompts/frontend/T78/artifacts/07-mutation-harness.py` | **13 / 13 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite count matches the Phase 7 self-review exactly.

## 2 · What was reviewed

- `frontend/src/features/api-keys/ApiKeysScreen.tsx` (production screen, `prefixForDisplay` guard)
- `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` (shared T77/T78 suite)
- `spec/frontend/tasks.md` (T77/T78 citation)

No production or test code was changed during this review.

## 3 · Mutation harness result

The independent harness run reproduced the Phase 7 result exactly:

| | |
|---|---|
| Regressions | **13 / 13 killed** |
| Canary | TR-T78-1 killed — instrument is live |
| Survivors | none |
| Broken | none |
| Disagreements | none |

Every regression was killed by this task's own suite, with several also caught by T35-era storage/console suites and T76's "key not redisplayed" suite. The expectation-vs-outcome table is fully aligned.

## 4 · Source review

### 4.1 The guard is exactly where the frozen brief placed it

`ApiKeysScreen.tsx` defines a module-scope pure function:

```ts
function prefixForDisplay(prefix: string): string {
  const dot = prefix.indexOf('.');
  return dot === -1 ? prefix : prefix.slice(0, dot);
}
```

It is used in exactly one render site: the prefix `FieldListItem`. There is no second `key.prefix` render that could bypass it.

### 4.2 The source scan does not enforce the guard

The test's field-read scan de-duplicates names, so two reads of `key.prefix` would collapse to one entry. The frozen brief records this explicitly: **the guard is enforced only by behaviour** (AC4). This is the right trade-off — the scan still guarantees allow-list reads, and AC4 guarantees the read is guarded.

### 4.3 The shared suite structure is correct

T78 adds a `describe('T78 no secret anywhere in the list')` inside the same file T77 owns. Both tasks cite the same suite name in `tasks.md`. T77's cases are untouched.

### 4.4 AC design

| AC | Design quality |
|---|---|
| AC1 | Positive probe (new prefix listed) before asserting the secret half is absent from text and attributes |
| AC2 | Counts occurrences of the secret half in the whole screen (`exactly once`), then asserts the list area and attributes exclude it |
| AC3 | One sentinel across eight extras (named fields, nested object, array); searched in text and attributes |
| AC4 | Feeds `prefix: NEW_KEY` (handle.secret); asserts handle rendered, secret absent |
| AC5 | Uses the `CREATED` object as the `GET` body; asserts `listFailure` and that neither half reaches the screen |
| AC6 | Spies every console method and reads storage, URL and history state after the full flow |

### 4.5 No state, no primitive, no catalogue word

The only production change is the helper function. The design-system layer and the i18n catalogue are unchanged.

## 5 · Per-case audit

| AC | Coverage |
|---|---|
| Fixture pin | New-key fixture shape: handle is listed prefix, secret half is separate |
| AC1 | Secret half absent after dismiss refresh |
| AC2 | Secret half occurs exactly once while key shown, and not in list/attributes |
| AC3 | Eight extras (named, nested, array) not rendered |
| AC4 | Guard truncates malformed prefix at first dot |
| AC5 | Create-shaped body returned to list read is treated as failure with no leaked text |
| AC6 | No secret half or extras in storage, URL, history state or console |

The Phase 7 self-review notes that TR-T78-5 specifically kills the risk that a second unguarded `key.prefix` render could pass the source scan.

## 6 · Limits and concerns

### 6.1 Source-scan de-duplication

As noted in the frozen brief, the scan's set of `key.<field>` reads is de-duplicated. A second unguarded `key.prefix` would not be caught by the scan. This is why AC4 exists and why TR-T78-5 is load-bearing. Independent review agrees this is a correct design, not a hidden hole.

### 6.2 Not guarded by design

A credential in `name` or a timestamp field would be rendered. The frozen brief records this (D4). It is the right boundary: user-chosen names and server timestamps are not assumed to be secrets.

### 6.3 No other concerns

No broken rows, no tsc errors, no lint errors, no deviation from the frozen brief.

## 7 · Conclusion

T78's implementation matches the frozen brief. The guard is minimal and correctly placed; the suite proves the stronger "no secret in the list" claim across text, attributes, storage, URL, history state and console. No production or test code changes are required.

**Recommended verdict: accept T78 as implemented.**

---

| | |
|---|---|
| **Named suite** | 26 / 26 |
| **Whole suite** | 2759 / 2759 |
| **Harness (independent run)** | 13 / 13 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
