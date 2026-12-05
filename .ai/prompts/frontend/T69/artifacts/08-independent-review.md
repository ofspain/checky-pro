<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T69 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T69 — Recovery codes not persisted client-side |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` | **25 / 25 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2505 / 2505 passed**, 54 files |
| `python3 -I .ai/prompts/frontend/T69/artifacts/07-mutation-harness.py` | **23 / 23 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 7 claim exactly.

---

## Findings

### I1 · The suite lives in `features/mfa/`, not `auth/`
· **Severity:** Observation
· **Evidence:** `frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` exists; there is no corresponding file in `frontend/src/auth/`.
· **Assessment:** Phase 3 recommended `auth/` because the task is a package-wide sweep and `tokensAreNeverWrittenToAnyStorage.test.tsx` lives there. The implementation chose `features/mfa/`. The choice is defensible: the suite drives the real MFA route, uses fixtures and transport helpers matching the other MFA suites, and the cross-cutting storage sweeps are still asserted by reference. The risk is that a future reader treats it as a screen test rather than a package rule, but the header and AC naming make the scope explicit.
· **Recommendation:** None; accept the deviation, but keep the header's package-sweep framing current.

### I2 · The value-level sweep is the right instrument and is correctly controlled
· **Severity:** Positive
· **Evidence:** AC1 checks `Storage.prototype.setItem` arguments and full store contents for recovery-code substrings, not just keys. `writtenThrough` is shared between the sweep and its control (`TR-T69-14`).
· **Assessment:** This is exactly the gap identified in Phase 3: T26 filters keys, T22 filters writers, and neither checks values. The control plants a code into a permitted-looking key and confirms the sweep catches it. The shared helper prevents the "two copies of the mapping" problem Phase 7 found.
· **Recommendation:** None.

### I3 · `history.state` and URL are swept for the first time
· **Severity:** Positive
· **Evidence:** AC2 spies `history.pushState`/`replaceState` and reads `history.state`; AC3 records `window.location.href` before and after the flow.
· **Assessment:** These surfaces were unmeasured elsewhere. `react-router` puts data in `history.state` by design, and a URL leak reaches server logs and the Referer header. Both are real persistence surfaces for secrets.
· **Recommendation:** None.

### I4 · `window.name` and `document.title` are included
· **Severity:** Positive
· **Evidence:** AC5 checks both `window.name` and `document.title`, with controls.
· **Assessment:** Phase 3 added these explicitly because the brief missed them. `window.name` survives same-origin navigation and has no key inventory; `document.title` lands in history and is announced by screen readers. Both are correct additions.
· **Recommendation:** None.

### I5 · Durable-storage APIs are source-scanned honestly
· **Severity:** Positive
· **Evidence:** AC6 scans production source for `indexedDB`, `openDatabase`, `caches`, `cookieStore`. The header explicitly states jsdom does not provide these APIs.
· **Assessment:** This is the right way to handle APIs absent from jsdom: a labelled source scan rather than a vacuous runtime assertion. The case is titled and commented as TEXT, not behaviour.
· **Recommendation:** None.

### I6 · `stripComments` is load-bearing
· **Severity:** Positive
· **Evidence:** AC9 scans MFA production files for storage-API names after stripping comments. The control (`TR-T69-24`) verifies the comment that names those APIs is still present and is stripped.
· **Assessment:** `MfaEnrollmentScreen.tsx:40` contains prose listing the exact APIs the scan forbids. Without `stripComments`, the scan would falsely report a leak in the documentation. The control guarantees the function is doing real work.
· **Recommendation:** None.

### I7 · Two distinct fixture sets are load-bearing
· **Severity:** Positive
· **Evidence:** `CODES` and `OTHER_CODES` are generated with different prefixes. AC7 uses `OTHER_CODES` to distinguish a fresh enrollment from a surviving cache. `TR-T69-15` and `TR-T69-16` target this.
· **Assessment:** A single fixture set would let a sweep hard-code one code or miss cross-enrollment leaks. The fixture properties are asserted at the top of the file.
· **Recommendation:** None.

### I8 · The vacuity guard is source-pinned and honest
· **Severity:** Positive
· **Evidence:** AC10 asserts that `enrolAndShowCodes` loops over every code and checks each one is in the rendered text before any sweep runs.
· **Assessment:** This is the most important case in the file. Every other claim is negative; if the flow never rendered codes, they would all pass vacuously. The guard cannot be killed behaviourally (the flow is not broken), so it is pinned by source. The comment explains why.
· **Recommendation:** None.

### I9 · `TR-T69-9` is honestly recorded as inherited
· **Severity:** Positive
· **Evidence:** AC7's module-scope case is marked `inherited` because the actual surface is owned by `auth/signOutClearsMemoryAndEndsSasSession.test.tsx`.
· **Assessment:** The implementation tried to claim sole ownership and the harness proved it could not see module-scope caching behaviourally. Recording it as inherited is the correct, honest resolution. It avoids the decoration Phase 2 warned about.
· **Recommendation:** None.

### I10 · Predecessor-remainder pin is correctly scoped
· **Severity:** Positive
· **Evidence:** AC8 slices the `PERMITTED_WRITERS` table in T26 rather than searching the whole file for `/recovery/i`.
· **Assessment:** A file-scoped search failed on T26's own prose and its `A_RECOVERY_CODE` needle. Scoping the pin to the table makes it a structural claim about the allowlist rather than a fragile text search.
· **Recommendation:** None.

### I11 · T22 deferral is asserted by suite name
· **Severity:** Positive
· **Evidence:** AC13 asserts that `tokensAreNeverWrittenToAnyStorage.test.tsx` names `recoveryCodesNeverPersistedClientSide`.
· **Assessment:** Prose deferrals erode silently. Pinning the named owner prevents T22 from quietly taking back ownership or leaving the claim orphaned.
· **Recommendation:** None.

### I12 · Clipboard is a snapshot, not a ban
· **Severity:** Positive
· **Evidence:** AC14 asserts no production file calls `navigator.clipboard` or `clipboard.write` today, with a failure message explaining T70 should narrow rather than delete the case.
· **Assessment:** This correctly implements the boundary: T69 records today's absence, T70 decides whether to add copy-to-clipboard behind its acknowledgement gate.
· **Recommendation:** None.

### I13 · Authority is pinned to R11 clause 5
· **Severity:** Positive
· **Evidence:** AC15 asserts the header quotes R11 clause 5, records L3 as a token rule, and cites `package.md:194` mapping the verification name to R11 alone.
· **Assessment:** Prevents the suite from silently enforcing a requirement nobody wrote. The distinction is small but load-bearing for verification traceability.
· **Recommendation:** None.

### I14 · The limits are written down
· **Severity:** Positive
· **Evidence:** AC12 asserts the header states the bundle, `Set-Cookie`, `httpOnly`, and the three jsdom-absent APIs are outside the suite's reach.
· **Assessment:** A page of green invites over-reading. Recording what cannot be measured is as important as recording what can.
· **Recommendation:** None.

### I15 · Transport helper duplication remains
· **Severity:** Observation
· **Evidence:** The comment at `installTransport` calls it "the TENTH copy of this transport helper (FU-T43-2, still open)".
· **Assessment:** This is pre-existing technical debt, not introduced by T69. The suite correctly notes it rather than pretending the helper is unique. A future refactoring pass should centralise the MFA transport helper, but that is outside T69's scope and would require updating multiple MFA suites.
· **Recommendation:** Do not change for T69; track under FU-T43-2.

### I16 · `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` appears in many attributions
· **Severity:** Observation
· **Evidence:** The harness lists this file as failing for many T69 rows, including storage, history, URL, cookie, window.name, and title mutations.
· **Assessment:** This is inherited cross-suite noise, likely because the test exercises a flow sensitive to global `fetch` stubs or `retainAccessToken`. The harness correctly attributes: the named suite still has its own cases that kill each row. It is worth noting but not a defect.
· **Recommendation:** None.

---

## Summary

T69 is a verification-only task executed with unusual discipline. The implementation recognised that the central risk was decoration — a suite that passes while protecting nothing — and built instruments for the surfaces no existing suite covered:

- Values under permitted storage keys
- `history.state`
- The URL
- `window.name` and `document.title`
- Durable-storage APIs via labelled source scan

It also fixed its own overreach: AC7 was initially claimed to own module-scope caching, but the harness proved it could not, and the suite now honestly records that surface as inherited from `signOutClearsMemoryAndEndsSasSession.test.tsx`.

The harness is clean: 23/23 killed, canary killed, no survivors, no broken rows, no disagreements. The suite location differs from Phase 3's recommendation, but the deviation is acceptable and the header makes the scope clear.

**No production code changes are required for Phase 8.**

| | |
|---|---|
| **Named suite** | 25 / 25 |
| **Whole suite** | 2505 / 2505 |
| **Harness** | 23 / 23 killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
