<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T127 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T127 — Stream reopens after renewal (`tasks.md:234`; R59, L18) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamReopensAfterRenewal.test.tsx` | **4 / 4 passed** |
| `vitest run src/features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx` | **10 / 10 passed** |
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3896 / 3896 passed**, 109 files |

## 2 · Test suite summary

The named suite is `src/features/notifications/streamReopensAfterRenewal.test.tsx`:

- **4 vitest tests** across **4 ACs**.
- **5 mutation-harness rows**: 1 canary, 4 regular.
- Phase 10 reports **5 / 5 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage quality |
|---|---|---|---|
| AC1 | Stream 401 joins another call's renewal; one renewal, one reopen, new token | 1 | Strong. Two 401s, one `renew`, one reopen, bearer checked. |
| AC2 | Open stream not reopened by renewal elsewhere; next open uses new token | 1 | Strong. Renewal while stream open; no reopen; later reconnect with new token. |
| AC3 | Renewal landing after leaving reopens nothing | 1 | Strong. Leaves while renewal pending; resolves after unmount; no reopen. |
| AC4 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| AC1's "no second renewal" passes because the stream never got its 401 | Asserts the second open first. Row 2 fails it with 2 renewals. |
| AC2's "not reopened" passes because no renewal happened | Asserts the renewal, the new token held, and the list landed first. Row 4 fails it with 2 opens. |
| AC3's "reopens nothing" passes because the stream never joined | Asserts the 401 and the one renewal before leaving. Row 5 fails it with 3 opens. |

## 5 · Quality observations

### Strengths

1. **Test-only scope.** No production code was modified, satisfying OQ-T127-1 (a).
2. **Held-response ordering.** AC1 uses a held unread 401 so the list's renewal starts before the stream's 401, proving the stream joins rather than starts.
3. **Renewal count pinned.** AC1 asserts exactly one `renew()` despite two concurrent 401s, verifying L18's single-flight behavior.
4. **Token propagation checked.** AC1 asserts both the reopened stream and the retried list carry `Bearer ${RENEWED}`.
5. **Open stream left untouched.** AC2 advances 120 s while the stream is open and asserts only one open; only after the stream fails does it reopen with the new token.
6. **Unmount guard.** AC3 resolves the renewal after navigation and asserts the stream count does not increase.
7. **Harness mutates T126 code.** The regression rows target the boundary join, the reopen, the token read anew, and the healthy-stream guard, confirming the tests are tied to real behavior.
8. **REACHED before absence.** Every case asserts the positive state before claiming no extra renewal/reopen.

### Minor notes

1. Phase 7 crashed before completing the harness; Phase 8 completed it, and the final harness runs cleanly.
2. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T127's test suite is precise and vacuity-free. It pins the two renewal orderings and the unmount-during-renewal behavior without changing production code. The mutation harness killed every regression, and the whole suite remains at **3896 / 3896**.

**Recommended verdict: approve the tests for T127.**

---

| | |
|---|---|
| **Named suite** | 4 / 4 |
| **Whole suite** | 3896 / 3896 |
| **Harness (Phase 10 reported)** | 5 / 5 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
