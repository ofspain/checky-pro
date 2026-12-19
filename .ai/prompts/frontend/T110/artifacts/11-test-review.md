<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T110 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T110 — Live state update (`tasks.md:208`, R32) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `vitest run src/features/invoices/paymentStateUpdatesWithoutReload.test.tsx` | **11 / 11 passed** |
| `vitest run` (all invoice suites) | **66 / 66 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3654 / 3654 passed**, 94 files |

## 2 · Test suite summary

The named suite is `paymentStateUpdatesWithoutReload.test.tsx`:

- **11 vitest tests** across **5 ACs** (AC1-AC5).
- **15 mutation-harness rows**: 1 canary, 14 killable.
- Phase 10 reports **14 / 14 killable killed**, 0 survivors, 0 broken, 0 disagreements.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | State changes appear without reload | 3 | Strong. SEEN → FINALIZED → ATTESTED with invoice OPEN → PAID; reorg; HELD. Asserts same `<h1>` node survives. |
| AC2 | Failed/bad refresh keeps last good view; stale older read dropped | 2 | Strong. Network failure, 404, 500, and rejected body each keep view; explicit release of slow older answer proves it is dropped. |
| AC3 | Only while open and visible | 2 | Strong. Hidden tab stops requests; becoming visible re-reads immediately; unmount stops interval and listener. |
| AC4 | Announced on change, never on arrival; focus kept | 3 | Strong. No announcement on arrival; changed status announced once; unchanged refresh preserves line; multiple/new payments announced correctly; focus stays on externally focused element. |
| AC5 | `tasks.md` record | 1 | Strong. Structural check. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| "No request when hidden/unmount" passes because interval never ran | Each case first shows interval running. The canary kills all 11. |
| "Failed refresh keeps view" passes because nothing refreshes | Script's last step applies, ATTESTED and Paid. Rows 3-5 kill it. |
| "Stale dropped" passes because slow answer never resolves | Slow answer is released explicitly after newer one applied. Row 2 kills it. |
| "Same line" passes when no line exists | Line is asserted as the announcement first. Row 12 kills it. |
| "Focus kept" passes when heading refocused onto itself | Focus is first moved to another element. Row 14 kills it. |
| "No reload" passes vacuously | Same `<h1>` node holds across refreshes. |
| Fake-timer leak passes later suites | Only `setInterval`/`clearInterval` are faked, restored in `afterEach`. Whole suite green. |

## 5 · Quality observations

### Strengths

1. **Real fixture progression.** Uses live T105, T106, and T108 bodies for the forward, reorg, and HELD scenarios.
2. **Staleness test is explicit.** A controllable slow promise is released after the newer cycle applies, proving the older answer is discarded.
3. **Failure matrix.** Network failure, 404, 500, and malformed body are all tested as refresh failures.
4. **Visibility lifecycle.** Hidden/visible/unmount cases verify both the interval and the listener are managed correctly.
5. **Announcement precision.** Tests distinguish arrival, change, unchanged refresh, multiple payments, and new payments.
6. **Focus preservation.** Focus is moved to an external button before refreshes; the test asserts it stays there.
7. **No reload assertion.** The same heading DOM node is asserted across refreshes.
8. **Fake timer isolation.** Only `setInterval`/`clearInterval` are faked, and real timers are restored after each test.

### Minor notes (no action required)

1. The suite size did not change between Phase 8 and Phase 10.
2. The `tasks.md` record case is a structural file read, measured by hand, and passed.
3. The visibility tests rely on spying `document.visibilityState`, which is a robust pattern for jsdom.

## 6 · Conclusion

T110's test suite is thorough, vacuity-free, and green. It covers live polling behaviour, failure resilience, visibility lifecycle, announcements, and focus preservation. The mutation harness kills every killable regression, and the whole suite remains at **3654 / 3654**.

**Recommended verdict: approve the tests for T110.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **All invoice suites** | 66 / 66 |
| **Whole suite** | 3654 / 3654 |
| **Harness (Phase 10 reported)** | 14 / 14 killable killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
