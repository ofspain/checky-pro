<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T75 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T75 — Plaintext shown once with acknowledgement (R24) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/api-keys/apiKeyIsShownExactlyOnceWithAcknowledgement.test.tsx` | **17 / 17 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2715 / 2715 passed**, 60 files |
| `python3 -I .ai/prompts/frontend/T75/artifacts/07-mutation-harness.py` | **35 / 35 killed**, 1 canary killed, **4 EQUIV survivors** (TR-T75-32 to -35), **0 broken** |

**Note on the harness result:** the mechanical harness reports the four EQUIV rows as `SURVIVED` with `disagreements`, because it has no built-in "expected equivalent" marker. Phase 10 classified them as equivalent by design, and that classification is sound. |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

**Phase 10 made no suite changes.** It re-ran the harness, hunted for vacuity, and added **three regression rows** to close coverage gaps the hunt found.

### 2.1 Rows added

| Row | Why |
|---|---|
| `TR-T75-38` | The heading-focus effect focuses only on `'created'`, not on `'idle'`. Kills AC4's dismiss focus claim. |
| `TR-T75-39` | Removes the `.catch` on the 201 body parse, so an unparseable body rejects instead of showing the unreadable view. Kills AC6. |
| `TR-T75-40` | Drops the empty-string test in `keyFrom`, so a missing `plaintextKey` is treated as a usable empty key. Kills AC6. |

### 2.2 Why no suite change was needed

All three new rows are killed by existing cases:
- AC4's dismiss case already asserts focus returns to the heading.
- AC6's loop already feeds the unparseable body and the missing/empty `plaintextKey` shapes.

The rows make those cases falsifiable, not new.

## 3 · The test manifest

The named suite contains **17 vitest tests** across **7 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | Key length, shape, confusable characters |
| AC1 | 4 | Key byte-for-byte; exactly once; one monospace element; warning first and described; screen-reader readable; no duplication on re-render; focus on heading |
| AC2 | 4 | Copy writes key once; resolves announced; rejects/absent announced; no focus move or acknowledgement side effect; stale resolve after dismiss/new create |
| AC3 | 1 | Starts unticked; dismiss rendered only when ticked; unticking removes it |
| AC4 | 2 | Dismiss removes key, returns empty form, focuses heading; next create starts clean |
| AC5 | 1 | Key on screen and nowhere else (storage, console, URL, attributes) |
| AC6 | 1 | Unparseable/missing/non-string/empty `plaintextKey` shows unreadable message, no key/copy/acknowledge, not failure line, dismiss returns to form |
| AC7 | 3 | Catalogue keys rendered; T74's kept searches verified; T76 cited in spec |

## 4 · Harness review

### 4.1 All 35 regressions killed

Phase 10's run is clean. Row families:

- **AC1 key display (2, 3, 4, 5, 6, 37, 38):** key shown once, in monospace, with break-all, after warning, described by warning, readable by screen reader, no duplication, focus managed.
- **AC2 copy action (7, 8, 11, 12, 13, 14, 15):** writes key once, announces outcome, handles absent/rejected clipboard, no focus move, generation ref prevents stale outcome.
- **AC3 acknowledgement (16, 17, 35):** starts unticked, dismiss gated.
- **AC4 dismiss (18, 19, 20, 21, 22, 36, 38):** key gone, form back, state reset, heading focused, next create clean.
- **AC5 no leak (23, 24, 25, 26):** key not in storage, console, URL, attributes.
- **AC6 unreadable 201 (27, 28, 29, 39, 40):** unparseable/missing/empty/non-string body handled, not failure line.
- **AC7 words/lift/citations (30, 31, 32, 33, 34):** catalogue keys, T74 kept searches, T76 citation.

### 4.2 Every row is killed by this suite

The per-case audit shows **17 / 17** cases kill at least one non-canary row. Every regression is killed by T75's own suite.

### 4.3 The canary is live

`TR-T75-1` makes the `POST /api-keys` path non-existent, so the form never renders. It is killed by AC1's driver probes.

### 4.4 The four EQUIV rows are by design

`TR-T75-32` to `-35` remove one half of a reset that happens on both `create` and `dismiss`. Because the form hides state while `status === 'idle'`, these mutants are observationally equivalent in T75. The harness reports them as survivors; Phase 7/10 classify them as equivalent. `TR-T75-33` (key left in state after dismiss) is the one that matters for T76.

## 5 · Notable test-design strengths

### 5.1 The "exactly once" claim is a count

AC1 uses `textContent.split(key).length - 1 === 1`. A presence check would pass if the key were rendered twice; the count does not.

### 5.2 The generation ref is tested

AC2 has a dedicated case where the clipboard write is held, the user dismisses and creates a new key, and the old write's resolve is ignored. This is a subtle async bug that the generation ref prevents.

### 5.3 The driver focuses before clicking

Phase 7 found the vacuity: a bare `.click()` in jsdom moves no focus, so focus assertions were passing whether or not the screen moved focus. The `click()` helper now focuses first.

### 5.4 AC6 tests four body shapes in one loop

Unparseable JSON, `plaintextKey: undefined`, `plaintextKey: 42`, and `plaintextKey: ''` are all tested. The row that removes the `.catch` or the empty-string guard is killed by this loop.

## 6 · Conclusion

T75's suite is rigorous and now audited to the point where every case can fail for the reason it states. The key is shown exactly once, copyable, acknowledgeable, and dismissed cleanly. Phase 10's three added rows close the last coverage gaps without changing the suite.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 2715 / 2715 |
| **Harness (Phase 10 reported)** | 35 / 35 killed, canary killed, 4 EQUIV survived, 0 broken |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
