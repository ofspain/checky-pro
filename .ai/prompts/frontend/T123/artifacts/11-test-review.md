<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T123 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T123 — Notification arrives in list (`tasks.md:230`; R35, R59, O7) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3839 / 3839 passed**, 105 files |

## 2 · Test suite summary

The named suite is `src/features/notifications/notificationArrivesInList.test.tsx`:

- **35 vitest tests** across **7 ACs**.
- **37 mutation-harness rows**: 1 canary, 36 killable.
- Phase 10 reports **36 / 36 killable killed**, 0 survivors, 0 broken, 0 disagreements.
- Phase 7 / Phase 10 fixed two vacuity issues by strengthening non-200 body cases and replacing a broad boundary row.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Initial unread list, empty, failures, generated-client bearer read | 7 | Strong. Exact titles, body deduplication, timestamps, failure copy, bearer pinned, single read. |
| AC2 | Arrivals appear on top, no duplication, before/after unread list | 4 | Strong. Covers late unread, duplicate id, two arrivals, no reload. |
| AC3 | SSE parser spec compliance through unit and screen tests | 17 | Very strong. All line endings, optional space, comments, blank lines, split chunks, UTF-8 splits, multi-event chunks, invalid events. |
| AC4 | Token in header, relative path, no token → no open, non-200 bodies ignored | 4 | Strong. Also asserts no token in URL. |
| AC5 | Stream aborted on leaving screen | 1 | Strong. Asserts signal aborted and late event renders nothing. |
| AC6 | Only `notificationStream.ts` calls `fetch`; no `EventSource`/`WebSocket` in production | 1 | Strong. Tree-walks all production `.ts/.tsx` and asserts > 50 files read. |
| AC7 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Delivers nothing" on a non-200 passes because the body was empty | Found in Phase 7 and fixed: each body is a valid event. Row 37 kills both 401 and 503 cases. |
| A bearer assertion reached only through a broken read | Found in Phase 7 and fixed: row 28 replacement fails only that case. |
| The drop cases pass because the stream died | Each sends a live event afterwards. Row 34 (bad JSON ends the stream) kills it. |
| The split-character case passes with no multi-byte character | It first finds the three-byte `…` in the bytes. Row 19 kills it. |
| The arrival-before-list case passes because the list never landed | It asserts the merged list after `land`. Rows 4 and 5 kill it. |
| The one-file `fetch` scan passes over an empty tree | It first asserts more than 50 files. Row 23 kills it. |
| The abort case passes on a missing signal | It first asserts the signal is not yet aborted. Row 9 kills it. |

## 5 · Quality observations

### Strengths

1. **REACHED before absence.** Every "not shown" or "empty" assertion is preceded by a positive reach assertion (list titles, signal present, files read, etc.).
2. **Controllable stream helper.** The `controllableStream()` helper lets cases enqueue chunks and await flushes deterministically.
3. **Parser unit tests are exhaustive.** 11 table-driven cases cover the SSE parsing surface directly, separate from screen behavior.
4. **Screen-level parser cases.** Two additional cases split a live event mid-string and split a multi-byte UTF-8 character across chunks, proving streaming `TextDecoder` usage.
5. **Invalid-event resilience.** Four cases prove the parser drops wrong event names, unnamed events, non-JSON data, and schema-invalid notifications while continuing to read.
6. **Token security.** AC4 asserts the stream path is relative, the `Authorization` header holds the bearer, the URL contains no token, and with no token no request is made.
7. **Cleanup correctness.** AC5 mounts the screen, navigates away, asserts the fetch signal is aborted, then sends a late event and asserts it does not render.
8. **Lint exception pinned.** AC6 scans all production source files and asserts exactly one file calls `fetch` and no file names `EventSource` or `WebSocket`.
9. **Whole-suite isolation.** The test stubs `globalThis.fetch` and restores it after each case, preventing leakage.

### Minor notes (no action required)

1. The suite uses `settle()` with six microtask turns; this is consistent with other frontend suites and is sufficient here.
2. The `tasks.md` record case reads the spec file directly; it is structural and not mutation-tested.
3. Row 24 is inherited through the existing lint-pin test and is not counted as a T123-owned kill; this is declared and correct.

## 6 · Conclusion

T123's test suite is comprehensive, vacuity-free, and green. It validates the generated-client list load, the fetch-based SSE reader, the screen's arrival handling, the one-file lint exception, and the cleanup lifecycle. The mutation harness killed every killable regression, and the whole suite remains at **3839 / 3839**.

**Recommended verdict: approve the tests for T123.**

---

| | |
|---|---|
| **Named suite** | 35 / 35 |
| **Whole suite** | 3839 / 3839 |
| **Harness (Phase 10 reported)** | 36 / 36 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
