<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T76 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T76 — Key not redisplayed after dismiss (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | **14 / 14 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2729 / 2729 passed**, 61 files |
| `python3 -I .ai/prompts/frontend/T76/artifacts/07-mutation-harness.py` | **13 / 13 killed** (12 own + 1 inherited), 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and added **one regression row** that is killed by an existing suite outside T76.

### 2.1 Row added

| Row | Why |
|---|---|
| `TR-T76-14` | A module-scope holder assigned on the 201 but never read for display. Killed **inherited** by T35's module-scope census, not by T76's render or state cases. |

### 2.2 Why no suite change was needed

The new row is outside T76's scope (module-scope declarations are T35's census). It is already covered by the tree-wide scan, so no test edit was required. T76 records the finding honestly.

## 3 · The test manifest

The named suite contains **14 vitest tests** across **6 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Instrument | 1 | Sentinel: finds string in hook state, sees nested strings (router pathname), throws by name on unrendered container |
| AC1 | 2 | Key absent from text, attributes, committed hook state; secondary source pin on `dismiss()` |
| AC2 | 5 | Second create answered with 403, 500, transport failure, unreadable 201, local invalid name — first key never appears |
| AC3 | 3 | Navigate away and back; history back/forward; fresh mount |
| AC4 | 1 | Router location deep-equal before/after flow; `historyAction` stays `'POP'` |
| AC5 | 2 | No key in `localStorage`, `sessionStorage`, console; worker policy citation for Cache Storage |

## 4 · Harness review

### 4.1 All 13 regressions killed

Phase 10's run is clean. Row families:

- **Retained state (TR-T76-2 to -5):** `createdKey` left in state, `useRef` stash, stash fallback, key shown on idle form.
- **History/navigation (TR-T76-6, -7):** 201 navigates or stores key in history state.
- **Persistence (TR-T76-8, -9):** key written to `sessionStorage` or logged.
- **Module-scope holder (TR-T76-10, -14):** key stashed module-scope and restored/displayed on next mount; key stashed module-scope and never read.
- **Instrument blind spots (TR-T76-11, -12):** walk visits nothing, or only depth-0 strings.
- **Worker policy (TR-T76-13):** `/api-keys` prefix misspelt in the NetworkOnly list.

### 4.2 Every row is killed by this suite or the tree

T76's own cases kill 12 rows. `TR-T76-14` is killed by T35's module-scope census, which is part of the project's standing suite tree. The per-case audit shows **14 / 14** cases measured.

### 4.3 The canary is live

`TR-T76-1` makes the key view never render, so the driver's display probe and state sentinel fail first.

### 4.4 No survivors and no broken rows

The harness reports 0 survivors and 0 broken. All disagreements are none.

## 5 · Notable test-design strengths

### 5.1 The state walk is sentinel-probed

The instrument case asserts the walk finds a string held only in hook state and also finds a nested string (router pathname). This prevents the "empty set passes" vacuity that `TR-T76-11` and `TR-T76-12` target.

### 5.2 Negatives follow a positive probe

`showThenDismiss` shows the key, asserts it is on screen, asserts it is in committed state, and only then dismisses. Every subsequent "no key" assertion is meaningful.

### 5.3 AC2 covers every later-create outcome

403, 500, transport failure, unreadable 201, and local invalid name are all exercised. Each asserts its own outcome renders before asserting the first key is absent.

### 5.4 AC3 exercises navigation semantics, not just routes

Away-and-back, history back/forward, and fresh mount together cover React Router's state restoration behavior.

### 5.5 AC4 is a strong history invariant

Deep equality of `router.state.location` plus `historyAction === 'POP'` proves the create/copy/acknowledge/dismiss flow does not mutate history.

## 6 · Limitations honestly recorded

Phase 10 records one unexercised threat: a closure-captured holder that survives beyond the promise callback. No one-line mutant was found that holds the key in a closure and survives T75/T76's other cases, because the only closures over `createdKey` are `copyKey`'s promise callbacks, which drop it after running. This is an honest boundary, not a hidden gap.

## 7 · Conclusion

T76's suite is rigorous and now audited to the point where every case can fail for the reason it states. The key cannot be redisplayed after dismiss on any SPA-controlled path. Phase 10's added row is covered by the existing tree, so no test change is required.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 14 / 14 |
| **Whole suite** | 2729 / 2729 |
| **Harness (Phase 10 reported)** | 13 / 13 killed (12 own + 1 inherited), canary killed, 0 survivors, 0 broken |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
