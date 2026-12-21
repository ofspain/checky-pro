<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T126 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T126 — Stream auth without token in URL (`tasks.md:233`; R59, L6) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx` | **10 / 10 passed** |
| `vitest run src/features/notifications/streamDropShowsReconnectingState.test.tsx` | **25 / 25 passed** |
| `vitest run src/features/notifications/notificationsReconnectWithoutDuplicates.test.tsx` | **18 / 18 passed** |
| `vitest run src/features/notifications/notificationArrivesInList.test.tsx` | **35 / 35 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3892 / 3892 passed**, 108 files |

## 2 · Test suite summary

The named suite is `src/features/notifications/streamNeverPlacesTokenInUrlAndReopensAfterRenewal.test.tsx`:

- **10 vitest tests** across **6 ACs**.
- **12 mutation-harness rows** after the stale TR-T126-6 row was removed: 1 canary, 11 regular.
- Phase 10 reports **12 / 12 regular rows killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | Stream 401 and list 401 together make one boundary renewal | 1 | Strong. Two 401s, one `renew` call. |
| AC2 | Successful renewal reopens at once with new token; catch-up; schedule reset; later 401 renews again | 4 | Strong. Covers bearer, line clear, T125 merge, schedule reset, and delayed second renewal. |
| AC3 | Failed renewal is clean re-auth; rejection handled | 1 | Strong. Listens for `unhandledRejection`, asserts sign-out, no further opens. |
| AC4 | Renewed token still refused backs off, one renewal per step | 1 | Strong. No tight loop; schedule advances. |
| AC5 | Token never in URL on any open; leaving during renewal reopens nothing | 2 | Strong. Four opens checked; unmount during pending renewal. |
| AC6 | `tasks.md` record | 1 | Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Swallow measured by exit code alone | Fixed: case listens for `unhandledRejection`. Row 11 kills it. |
| 1 s case passes because nothing advanced schedule | Fixed: two backoffs come first. Row 14 kills it. |
| "One renewal" passes because only one 401 happened | Asserts both stream and list 401s first. Row 2 kills it. |
| "Reopened at once" passes because time advanced | No timer advanced before assertion. Row 4 kills it. |
| "No tight loop" passes because nothing refused | Asserts renewal and reopen first, then 999 ms. Row 5 kills it. |
| "Leaving reopens nothing" passes because no renewal pending | Holds renewal, asserts open, leaves, then lands it. Row 8 kills it. |
| URL loop passes over no opens | Asserts four opens first. Rows 12 and 13 kill it. |

## 5 · Quality observations

### Strengths

1. **Boundary renewal shared.** AC1 proves the stream 401 and list 401 converge on a single `renew()` call, matching the "one renewal per tab" rule.
2. **Successful renewal injected through the seam.** The test stubs `accessToken.renew` to resolve and retain a new token, without touching `auth/accessToken.ts` or `api/sessionBoundary.ts`.
3. **Measured 401 fixture used.** The unauthorized response includes the `www-authenticate: Bearer` challenge header and the problem+json body from production.
4. **No timer advance for "at once."** AC2 asserts the second open exists before any `advanceTimersByTimeAsync`, proving the reopen is immediate.
5. **Schedule reset after backoffs.** AC2 advances two backoff steps before a 401 and renewal, then asserts the next drop waits 1 s again.
6. **Clean re-auth test listens for unhandled rejection.** AC3 captures any unhandled rejection and fails the case if one occurs.
7. **URL guarantee exhaustive.** AC5 checks four opens (first, after renewal, after two backoffs) for relative path and `Bearer` header, and asserts neither old nor new token appears in the URL.
8. **Unmount during renewal.** AC5 leaves while `renew()` is pending and asserts the stream is never reopened, even after the promise resolves.
9. **T124 re-pinned correctly.** The T124 401 cases now assert renewal + sign-out, and still pass.
10. **REACHED before absence.** Every negative assertion is preceded by a positive reach assertion.

### Minor notes

1. The harness row TR-T126-6 was removed because its anchored production line was eliminated as equivalent in Phase 7. The remaining 12 rows provide full coverage.
2. The `tasks.md` record case is structural and not mutation-tested.

## 6 · Conclusion

T126's test suite is precise and vacuity-free. It validates boundary renewal, immediate reopen with the new token, clean re-auth on rejection, backoff after a post-renewal 401, and the URL guarantee. The mutation harness killed every remaining regression, and the whole suite remains at **3892 / 3892**.

**Recommended verdict: approve the tests for T126.**

---

| | |
|---|---|
| **Named suite** | 10 / 10 |
| **Whole suite** | 3892 / 3892 |
| **Harness (Phase 10 reported)** | 12 / 12 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
