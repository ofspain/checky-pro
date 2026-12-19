<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T110 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T110 — Live state update (`tasks.md:208`, R32) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/invoices/paymentStateUpdatesWithoutReload.test.tsx` | **11 / 11 passed** |
| `vitest run` (all invoice suites) | **66 / 66 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **3654 / 3654 passed**, 94 files |
| `python3 -I .ai/prompts/frontend/T110/artifacts/07-mutation-harness.py` | **14 / 14 regressions killed**, canary killed, no survivors, no broken, no disagreements |

The whole-suite count is **3654 / 3654**, up by 11 tests from the T109 baseline of 3643, matching the new T110 suite.

## 2 · What the implementation does

### 2.1 `paymentState.ts`

- Adds `REFRESH_INTERVAL_MS = 5000` exported constant for the polling interval.

### 2.2 `InvoiceDetailScreen.tsx`

- Extends `useEffect` to poll while the document is visible.
- Uses a monotonic `cycle` counter to drop stale responses (a later-started read overwrites an earlier one only if it is the most recent cycle).
- Distinguishes first read from refresh: a failed first read shows `failed`; a failed refresh keeps the last good view.
- Adds/removes a `visibilitychange` listener: hidden tabs stop the interval; becoming visible re-reads immediately and restarts the interval.
- Clears the interval and listener on unmount.
- Adds a `changed` state for announcement lines; compares previous payment states to new ones and announces each changed or new payment.
- Does not call `focus()` on refresh.

### 2.3 `catalogue.ts`

- Adds `invoice.paymentStatusChanged: 'Payment status: {{status}}'` for the live-region announcement.

### 2.4 Test suite

- `paymentStateUpdatesWithoutReload.test.tsx` with 11 tests using fake timers for `setInterval`/`clearInterval`.
- Covers SEEN → FINALIZED → ATTESTED with invoice OPEN → PAID, reorg, HELD, failure resilience, stale-cycle dropping, visibility, unmount, announcement, and focus preservation.

## 3 · Test manifest

The named suite contains **11 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| AC1 | 3 | SEEN → FINALIZED → ATTESTED with invoice follow; reorg; HELD. |
| AC2 | 2 | Failed refresh keeps last good view; stale older read dropped. |
| AC3 | 2 | Hidden tab pauses; becoming visible re-reads; unmount stops requests. |
| AC4 | 3 | No announcement on arrival; changed status announced once; unchanged refresh preserves line; multiple/new payments announced correctly; focus not moved. |
| AC5 | 1 | `tasks.md` record. |

## 4 · Harness review

### 4.1 Independent run result

- **14 / 14 killable regressions killed.**
- **Canary killed.**
- **No survivors.**
- **No broken rows.**
- **No disagreements.**

### 4.2 Regression rows covered

| Row | What it checks | Verdict |
|---|---|---|
| TR-T110-1 | Canary: interval never starts | Killed |
| TR-T110-2 | No stale-cycle guard | Killed |
| TR-T110-3 | Failed payments refresh shows failure | Killed |
| TR-T110-4 | Invoice refresh follows first-read rules | Killed |
| TR-T110-5 | Invoice is not re-read into view | Killed |
| TR-T110-6 | Hiding tab does not stop interval | Killed |
| TR-T110-7 | Becoming visible does not read at once | Killed |
| TR-T110-8 | Unmount leaves interval running | Killed |
| TR-T110-9 | Unmount leaves visibility listener | Killed |
| TR-T110-10 | Announced on arrival too | Killed |
| TR-T110-11 | Every payment announced, changed or not | Killed |
| TR-T110-12 | Unchanged refresh clears the line | Killed |
| TR-T110-13 | New payment not announced | Killed |
| TR-T110-14 | Refresh refocuses heading | Killed |
| TR-T110-15 | Refresh applies payments only when count changes | Killed |

## 5 · Notable implementation strengths

### 5.1 Stale-cycle guard

The monotonic `cycle` counter ensures a slow older response cannot overwrite a newer one. This is critical for correctness with parallel polling reads.

### 5.2 Failure resilience

Refreshes fail quietly and keep the last good view; only the first read shows the failure state. This matches the brief's proposed rules.

### 5.3 Visibility-aware polling

The interval stops when the tab is hidden and resumes immediately on visibility, saving resources and avoiding stale updates.

### 5.4 Clean unmount

Both the interval and the visibility listener are removed on unmount, preventing leaks and post-unmount requests.

### 5.5 Announcement on change only

The live region announces only changed or new payment statuses, not on initial load and not on unchanged refreshes.

### 5.6 No focus churn

`focus()` is only called on initial arrival; refreshes do not move focus.

### 5.7 Named interval constant

`REFRESH_INTERVAL_MS` is exported from `paymentState.ts`, making tests and production align without magic numbers.

## 6 · Deviations from the frozen brief

None observed. The implementation chose option (a) for both OQ-T110-1 and OQ-T110-2 as proposed.

## 7 · Conclusion

T110's implementation correctly adds live polling to the invoice detail screen with staleness guards, visibility handling, failure resilience, and accessible change announcements. The whole suite is green at 3654 / 3654, and the independent harness killed every regression.

**Recommended verdict: accept the implementation.**

---

| | |
|---|---|
| **Named suite** | 11 / 11 |
| **All invoice suites** | 66 / 66 |
| **Whole suite** | 3654 / 3654 |
| **Harness (independent run)** | 14 / 14 killed, canary killed, no survivors, no broken, no disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
