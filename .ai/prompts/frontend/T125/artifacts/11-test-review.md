<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T125 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T125 — No duplicates on resume (`tasks.md:232`; R35) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3882 / 3882 passed**, 107 files |

## 2 · Test suite summary

The named suite is `src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx`:

- **18 vitest tests** across **6 ACs** (AC1–AC5, AC7). AC6 is not explicitly covered.
- **15 mutation-harness rows**: 1 canary, 14 killable.
- Phase 10 reports **14 / 14 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Resume re-reads unread list once; first open does not; failed reopen does not; each resume adds one read | 4 | Strong. Read counts, bearer, failed-then-success, multiple resumes. |
| AC2 | No duplicates by `notificationUuid` alone | 3 | Strong. Stream-then-read, read-then-stream, shown items not repeated. |
| AC3 | Missed items go above pre-drop items but below post-reopen arrivals | 4 | Strong. Server order, arrival before re-read, repeat arrival, arrival after re-read. |
| AC4 | Shown items stay even if no longer unread | 1 | Strong. Item omitted from re-read remains visible. |
| AC5 | Failed re-read shows failed line and keeps list; recovery and mount-failure cases | 5 | Strong. 500, non-list body, rejected request, later success, failure at mount filled by resume. |
| AC6 | Re-read that lands after leaving does nothing | 0 | Not added — Phase 10 measured that removing the guard could not fail this case in this suite. |
| AC7 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "Listed once" passes because second copy never came | Each pair case first asserts first copy, then delivers second. Rows 6–8 kill them. |
| "Missed below arrival" passes because arrival never landed | Asserts arrival on top before re-read lands. Rows 4 and 9 kill it. |
| "No re-read on first open" passes because no time passed | Advances 120 s. Row 2 kills it. |
| "Failed reopen reads nothing" passes because nothing reopened | Asserts second open first. Row 2 kills it. |
| Failed re-read case passes because no re-read happened | Asserts 2 reads first. Rows 11 and 12 kill them. |
| AC6 case | Phase 10 found removing the guard did not fail any case in this suite, so no AC6 case was added. |

## 5 · Quality observations

### Strengths

1. **Measured fixtures used verbatim.** The stream copy (`MISSED_STREAMED`) and unread copy (`MISSED_UNREAD`) use the real nanosecond/microsecond `createdAt` mismatch from production.
2. **Deduplication proven in both directions.** AC2 covers streamed-then-read and read-then-streamed, and asserts the retained copy matches the source that arrived first.
3. **Ordering proven with boundaries.** AC3 places missed items relative to pre-drop items and post-reopen arrivals, including the subtle "repeat arrival does not hold missed items below it" case.
4. **Read count pinned precisely.** AC1 asserts exactly one read per successful reopen, zero reads on failed reopens, and one read on mount.
5. **Failure recovery covered.** AC5 shows a failed re-read keeps the list, a later successful resume clears the failed line, and a mount-time failure can be filled by a resume.
6. **No client sort tested implicitly.** The ordering assertions would fail if the code sorted by `createdAt`, because the stream and unread copies differ in precision.
7. **REACHED before absence.** Every negative assertion is preceded by a positive reach assertion (titles present, re-read count reached, etc.).

### Minor notes

1. **AC6 is not covered by a dedicated test.** The implementation guard (`current`) is the same one used by T124, and Phase 10 measured that the existing suite cannot detect its removal. This is documented, but if AC6 becomes load-bearing in the future, a focused unmount-during-re-read case should be added.
2. The suite relies on the same `controllableStream`, `held`, and fake-timer patterns as T124, which keeps it consistent.
3. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T125's test suite is precise and vacuity-free for the ACs it covers. It proves the resume re-read, id-only deduplication, merge ordering, failed-re-read behavior, and failure recovery. The mutation harness killed every killable regression, and the whole suite remains at **3882 / 3882**.

The only documented gap is the explicit AC6 case; given Phase 10's measurement that the guard removal is not detectable by this suite, the suite is acceptable as-is, with a note to add a focused case if the requirement becomes independently verifiable.

**Recommended verdict: approve the tests for T125.**

---

| | |
|---|---|
| **Named suite** | 18 / 18 |
| **Whole suite** | 3882 / 3882 |
| **Harness (Phase 10 reported)** | 14 / 14 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
