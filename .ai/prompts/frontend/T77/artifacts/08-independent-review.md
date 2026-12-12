<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T77 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T77 — API-key list shows contract fields (R25) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | **19 / 19 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2752 / 2752 passed**, 62 files |
| `python3 -I .ai/prompts/frontend/T77/artifacts/07-mutation-harness.py` | **32 / 33 killed**, 1 canary killed, **1 EQUIV-by-design survivor** (TR-T77-34), **0 broken**, **0 disagreements** |

The whole-suite count matches the Phase 7 self-review exactly.

## 2 · What was reviewed

- `frontend/src/features/api-keys/ApiKeysScreen.tsx` (production screen)
- `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` (named suite)
- `frontend/src/app/ui/EntryList.tsx`, `FieldList.tsx`, `FieldListItem.tsx`, `Timestamp.tsx` (new primitives)
- `frontend/src/app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` (primitives census)
- `frontend/src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` (client census)
- `frontend/src/i18n/catalogue.ts` (new catalogue keys)
- `spec/frontend/tasks.md` (T77/T78 citation)

No production or test code was changed during this review.

## 3 · Mutation harness result

The independent harness run reproduced the Phase 7 result exactly:

| | |
|---|---|
| Regressions | **32 / 33 killed** |
| Canary | TR-T77-1 killed — instrument is live |
| Survivor | **TR-T77-34** (predicted EQUIV-by-design) |
| Broken | none |
| Disagreements | none |

Every regression was killed by this task's own suite except TR-T77-34, which is a source-scan limit: a cast read `(key as X).secretHash` that renders nothing cannot leak and is correctly predicted as unfalsifiable. The expectation-vs-outcome table shows all rows aligned with their predictions.

## 4 · Source review

### 4.1 The screen keeps the create flow and the list orthogonal

`ApiKeysScreen.tsx` adds `keys` and `listStatus` alongside the existing T75 create state. The create form is hidden only while `status === 'created'`; the list's loading/empty/failure messages live in the existing `StatusRegion`. This satisfies frozen D8: a list failure never hides the create form.

### 4.2 Fetch timing is correct

- `useEffect(() => { loadKeys(); }, [])` fetches once on mount.
- `dismiss()` clears the created key and then calls `loadKeys()`, so the refresh happens only after the plaintext leaves the screen.
- No `loadKeys()` call is made from the `POST /api-keys` success path, so no GET is sent while a key is shown.

### 4.3 The latest-load-wins guard covers both success and failure

`loadKeys()` bumps `listGeneration.current` before each request. Both the fulfilment and rejection handlers return early when the generation has moved on. This prevents a slow first load (whether it succeeds or fails) from overwriting a newer refresh.

### 4.4 Allow-list rendering, not object iteration

The list is rendered with explicit `key.<field>` reads for the seven R25 fields plus `keyUuid` (React key only). There is no `{...key}`, no `Object.entries`, no `Object.keys` and no `Object.values` on a metadata object. The screen even declares its own `KeyMetadata` type to state, in one place, exactly what it reads.

### 4.5 Four new primitives follow the design-system contract

| Primitive | Lowercase tags | Rule compliance |
|---|---|---|
| `EntryList` | `<ul>`, `<li>` | No `className`/style prop; `aria-label` set inside; no copy |
| `FieldList` | `<dl>` | No `className`/style prop; no copy |
| `FieldListItem` | `<dt>`, `<dd>` | No `className`/style prop; label from caller (screen via `t()`) |
| `Timestamp` | `<time>` | No `className`/style prop; `dateTime` set inside; never throws (D2) |

The split of `FieldList` and `FieldListItem` avoids the first three-tag primitive exception, as the Phase 3 challenge proposed. `EntryList` was added during the freeze (D1) because several adjacent `<dl>` elements would not announce as a single list.

### 4.6 `Timestamp` handles unparseable server strings

The frozen D2 guard renders the raw server string when `new Date(value)` is invalid, so a single bad timestamp cannot crash the whole screen. The named suite has a dedicated case for this.

### 4.7 Census rows are updated

- `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` records `GET /api-keys` as `reader` / `streams: false`.
- `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` imports the four new primitives, updates the element-count exceptions table, and still passes.

## 5 · Per-case audit

| AC | Coverage |
|---|---|
| AC1 | One `EntryList` entry per key; seven labelled `<dt>`/`<dd>` pairs in R25 order; `name` and `prefix` byte-for-byte |
| AC2 | `<time dateTime>` exact; visible text formatted by `Intl`; three distinct null words; unparseable timestamp survives |
| AC3 | Scopes joined with `', '`; empty scopes render `noScopes` |
| AC4 | `keyUuid`, `plaintextKey`, `secretHash` absent from text and attributes; source scan bans spread/iteration |
| AC5 | Loading announced; `[]` shows `listEmpty`; 500/unparseable/non-array/transport show `listFailure`; create form survives |
| AC6 | Revoked key still listed with `revokedAt` timestamp |
| AC7 | No GET while key shown; exactly one GET on dismiss; new key appears; latest-wins guard tested for both success and failure |
| AC8 | Every catalogue key rendered through `t()`; census rows present; T78 cited in `tasks.md` |

The Phase 7 self-review added the slow-failing-load case after pass 1 found TR-T77-28 alive. That case is present and passes.

## 6 · Notable strengths

1. **The allow-list is enforced at the source level**, not just by behaviour. The test scans `ApiKeysScreen.tsx` for `Object.*` and spreads, and asserts the exact set of `key.<field>` reads.
2. **Race guards are bidirectional**: both a stale success and a stale failure are ignored.
3. **The failure arm carries no server text**, satisfying the "no server string on any arm" invariant inherited from T74-T75.
4. **The suite is honest about its limits**: TR-T77-34 is predicted and recorded as EQUIV-by-design because a cast read that renders nothing cannot leak.

## 7 · Limits and concerns

### 7.1 TR-T77-34 — source-scan limit (EQUIV-by-design)

The regex `key\.(\w+)` does not catch `(key as X).secretHash`. A cast read that is rendered would still be caught by the text/attribute scan and by the behavioural cases. A cast read that renders nothing cannot leak. Independent review agrees with the self-review: this is a documented limit, not a falsifiable survivor.

### 7.2 No other concerns

No broken rows, no unexplained whole-suite failures, no tsc errors, no lint errors, and no deviation from the frozen brief was found.

## 8 · Conclusion

T77's implementation matches the frozen brief. The named suite is rigorous, the harness is clean except for the predicted EQUIV survivor, and the new primitives respect the design-system rules. No production or test code changes are required.

**Recommended verdict: accept T77 as implemented.**

---

| | |
|---|---|
| **Named suite** | 19 / 19 |
| **Whole suite** | 2752 / 2752 |
| **Harness (independent run)** | 32 / 33 killed, 1 EQUIV survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
