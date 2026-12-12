<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T76 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T76 — Key not redisplayed after dismiss (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyNotRedisplayedAfterDismiss.test.tsx` | **14 / 14 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2729 / 2729 passed**, 61 files |
| `python3 -I .ai/prompts/frontend/T76/artifacts/07-mutation-harness.py` | **12 / 12 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The independent harness result matches the Phase 7 claim exactly.

---

## 2 · Executive verdict

**The suite is sound and the task is complete.** T76 proves that the API key cannot be redisplayed after dismiss on every path the SPA controls, including retained React state, later create outcomes, navigation, remount, router history, and client-side persistence. The harness is clean.

My Phase 3 design challenge had preferred a source pin alone over the fiber walk. The implementation chose the fiber walk **plus** a secondary source pin. That choice is justified: the walk catches holders (refs, nested objects) that a pure source pin cannot see, and the sentinel-probe design ensures it fails loudly if React's internals change. I see no reason to require a change.

---

## 3 · What the suite gets right

### 3.1 The instrument is sentinel-probed

`committedHookStrings` reads React internals, so the suite first proves it can find a string that exists **only** in hook state, and it throws by name if the root marker is missing. A React upgrade that changes the fiber shape will turn the case red, not silently pass.

### 3.2 It closes T75's equivalent survivor

`TR-T75-33` (dismiss leaves `createdKey` in state) survived T75 because `'idle'` hides it. T76's state walk finds it after dismiss and kills the mutant. Phase 7's hand-over is closed.

### 3.3 It catches holders a source pin would miss

The harness rows are well chosen:
- `TR-T76-3`: a `useRef` stash of the last key — killed by the state walk.
- `TR-T76-4`: a fallback to that stash on an unreadable 201 — killed by AC2.
- `TR-T76-10`: a module-scope holder restored on the next mount — killed by AC3's fresh-mount case because the mutant also displays it.

### 3.4 The secondary source pin is still present

AC1 asserts by source scan that `dismiss()` clears `createdKey` by name. This is a useful redundancy and kills `TR-T76-2` on its own.

### 3.5 Every negative is sentinel-probed

`showThenDismiss` asserts the key is on screen and in committed state before dismiss. `expectNoKeyAnywhere` then checks text, attributes, and hook state. No "not found" assertion can pass on a screen that never showed the key.

### 3.6 History integrity is explicit

AC4 snapshots `router.state.location` before the flow and asserts deep equality after dismiss, plus that `historyAction` remains `'POP'`. This proves the flow does not push a history entry that could later restore the key view.

### 3.7 Persistence coverage is honest

AC5 searches `localStorage`, `sessionStorage`, and captured console output. It explicitly notes that jsdom has no Cache Storage and cites `serviceWorkerNeverCachesApiResponses` instead of pretending to search an empty API. The worker-policy citation test is itself pinned: it asserts `/api-keys` is in `NETWORK_ONLY_PATH_PREFIXES` and that the worker suite runs a case per prefix.

---

## 4 · Observations the self-review did not surface

### 4.1 The fiber walk is a test-only dependency on React internals

This is the main trade-off. The implementation mitigates it well with the sentinel probe, but it is still a liability if the project ever upgrades React and the helper needs revision. The comment block in the suite documents exactly what is being read and why, which is the right way to own the risk.

### 4.2 `structuredClone(router!.state.location)` could be fragile

`router.state.location` is a React Router object that may contain non-serializable fields in future versions. The current object is plain and the test passes, but a future upgrade could make `structuredClone` throw. A shallow copy of the relevant fields (`pathname`, `search`, `hash`, `state`, `key`) would be more robust. This is a maintainability note, not a current defect.

### 4.3 A module-scope holder that does not display is invisible to every render suite

`TR-T76-10` is killed only because the mutant also restores and displays the key on the next mount. A hypothetical mutant that stashed the key module-scope but never rendered it would survive both the state walk and the render assertions. That is a fundamental limit of black-box testing, not a flaw in this suite. The source pin on `dismiss()` and the absence of module-level assignment in the source are the only practical guards, and they are in place.

### 4.4 `committedHookStrings` recurses into objects that may include non-secret strings

The helper collects every string reachable to depth 6 from hook state. It will include the current pathname, the input value, status strings, etc. That is fine for a negative search, but it means the assertion is only as strong as the uniqueness of `KEY_ONE` and `SECRET_ONE`. The fixtures are deliberately distinctive (`ZQXJ`), so false positives are extremely unlikely.

---

## 5 · Per-acceptance-criteria assessment

| AC | Assessment |
|---|---|
| AC1 — gone after dismiss | Strong. Key absent from text, attributes, and committed hook state; source pin on `dismiss()`; sentinel probe before dismiss. |
| AC2 — later create outcomes | Strong. 403, 500, transport failure, unreadable 201, and local invalid name all tested; first key count is 0; own outcome rendered. |
| AC3 — navigation and remount | Strong. Away-and-back, history back/forward, and fresh mount all return empty form with no key. |
| AC4 — history integrity | Strong. Location deep-equal before and after; `historyAction` remains `'POP'`. |
| AC5 — no persistence | Strong. Storage, console searched; caches honestly cited via worker suite. |
| AC6 — required mutant killed | Strong. `TR-T75-33` / `TR-T76-2` killed by AC1. |

---

## 6 · Conclusion

T76's suite is rigorous and the implementation respects the frozen design. The fiber-walk instrument, while heavier than a pure source pin, is justified by the holders it catches and is made safe by its sentinel probe. The harness is clean, the whole suite is green, and no production or test code was modified during this review.

**Recommended next step: proceed to Phase 9 review resolution if any, or close the task.**

---

| | |
|---|---|
| **Named suite** | 14 / 14 |
| **Whole suite** | 2729 / 2729 |
| **Harness (independent run)** | 12 / 12 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Test code changed by this review** | None |
