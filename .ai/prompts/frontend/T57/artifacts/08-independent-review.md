<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T57 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/noClientSideBreachLookup.test.tsx` | **27 / 27 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2265 / 2265 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T57/artifacts/07-mutation-harness.py` | **12/13 regressions killed**, 1 canary killed, **1 declared survivor** (TR109), **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2265/2265 baseline.

---

## Findings

### I1 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only the new test file, the lint config, and the lint test as modified/added. The three password screens are unchanged.
· **Assessment:** Confirmed. T57 is test-only as designed.
· **Recommendation:** None.

### I2 — The lint ban extension is correctly scoped
· **Severity:** **Positive**
· **Evidence:** `.oxlintrc.json` adds `EventSource` and `WebSocket` as globals and on the seven window objects, and `navigator.sendBeacon` as a property only.
· **Assessment:** The ban does not overreach: `Image` and `Audio` are left to the source scan because they are ordinary UI constructors; `navigator` itself is not banned because `registerServiceWorker.ts` needs `navigator.serviceWorker`.
· **Recommendation:** None.

### I3 — The lint test was updated, not bypassed
· **Severity:** **Positive**
· **Evidence:** `lintRejectsHandWrittenBackendFetch.test.ts:215-264` now asserts the four banned globals and the extended property list, including `navigator.sendBeacon`. It also asserts every ban has a non-empty message and that the `EventSource` message names R59.
· **Assessment:** The test that pinned the old ban list was deliberately updated, as the brief predicted.
· **Recommendation:** None.

### I4 — AC1 has both upper and lower bounds
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:190-203` asserts exactly one caller of `subtle.digest` and that it is `auth/pkce.ts`. TR100 adds a second caller; TR101 removes `pkce.ts`'s call.
· **Assessment:** The lower bound (TR101) is essential: a scan that only checked "no more than one" would pass if the real caller disappeared.
· **Recommendation:** None.

### I5 — AC2 is tree-wide and case-insensitive
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:206-227` checks that `pkce.ts` contains `'SHA-256'` and that no production file names SHA-1 in any casing. A control verifies the regex catches every casing and does not catch SHA-256.
· **Assessment:** Correctly targets the breach-range algorithm while allowing the legitimate one.
· **Recommendation:** None.

### I6 — AC3 is behavioural, not just a source scan
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:229-252` calls `deriveCodeChallenge(PASSWORD)` and expects it to throw, then calls it with a valid verifier and expects success. A second case records the limit: a verifier-shaped password would still pass.
· **Assessment:** This is stronger than the source scan originally planned. The guard tests shape, not provenance, and the test honestly records that limit.
· **Recommendation:** None.

### I7 — AC4 breach-service needles are tree-wide
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:254-269` scans all production files for `pwnedpasswords`, `haveibeenpwned`, and `/range/`. A control proves the needles match the real service URL.
· **Assessment:** Correctly scoped and tested.
· **Recommendation:** None.

### I8 — AC5 alternative-transport scan is comprehensive
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:271-324` tests for `sendBeacon`, `EventSource`, `WebSocket`, `new Image`, `new Audio`, `performance.mark`, `innerHTML`, `document.write`, `<script`, and dynamic non-literal `import(`. Each needle has a control proving it matches a real violation.
· **Assessment:** The vocabulary is the union of the brief's list and T36's measured additions. Comments are stripped before scanning, and TR109/TR110 hold that specifically.
· **Recommendation:** None.

### I9 — AC6/AC7 derive the allowlist from the generated client
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:335-355` reads `libs/ts/api-client/src/generated/auth.ts` and extracts path strings with a regex. It asserts the extraction found more than 10 paths and contains the three expected password endpoints.
· **Assessment:** The extraction has a lower bound (TR108) so an empty allowlist cannot pass silently. The behavioural cases assert same-origin and declared-path for every recorded request.
· **Recommendation:** None.

### I10 — AC7 covers all three password flows
· **Severity:** **Positive**
· **Evidence:** `PASSWORD_FLOWS` at `:162-166` lists registration, reset confirmation, and change password. TR106 targets change password; TR112 and TR113 target registration and reset confirmation respectively.
· **Assessment:** Phase 7 correctly identified that AC7 was two-thirds unmeasured until TR112/TR113 were added. Every flow now has a targeted row.
· **Recommendation:** None.

### I11 — TR106 was correctly re-aimed
· **Severity:** **Positive**
· **Evidence:** The Phase 7 harness notes that TR106's first version put the password in a query param, but `openapi-fetch` drops undeclared query params, so AC7 never fired. The re-aimed version puts the password in the path.
· **Assessment:** The `inherited` attribution exposed the problem. A plain kill count would have hidden it.
· **Recommendation:** None.

### I12 — AC8 cites the owning case by exact assertion
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:396-405` reads `lintRejectsHandWrittenBackendFetch.test.ts` and asserts it contains `'bans exactly the four transports'` and `'EventSource'`.
· **Assessment:** Follows T173's attribution pattern. A rename of the owning assertion breaks this suite.
· **Recommendation:** None.

### I13 — TR109/TR110 hold comment-stripping
· **Severity:** **Positive**
· **Evidence:** TR109 plants a forbidden needle in a comment and is declared a survivor; TR110 plants the same needle in code and must kill. `noClientSideBreachLookup.test.tsx:316-323` explicitly tests that `innerHTML` in `AppShell.tsx`'s comment is not treated as a violation.
· **Assessment:** This prevents the suite from being "fixed" by excusing a file that contains no real violation.
· **Recommendation:** None.

### I14 — The canary is load-bearing
· **Severity:** **Positive**
· **Evidence:** TR114 disables the recorder and kills 7 behavioural cases. The control case at `:383-393` proves the recorder can see a third-party request.
· **Assessment:** A negative assertion over an empty recorded list is vacuous without this canary. The design correctly identifies the canary as the instrument for the control case.
· **Recommendation:** None.

### I15 — FU-T42-1 excusal is correctly scoped
· **Severity:** **Positive**
· **Evidence:** The Phase 7 harness notes that `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` fails 2 of 2265 due to load-sensitive flakiness. The harness excludes those specific cases by name from every attribution, not the whole file.
· **Assessment:** This prevents flaky cases from being credited to mutants while still allowing the rest of the file to register kills.
· **Recommendation:** None.

### I16 — The coverage audit found real gaps
· **Severity:** **Positive**
· **Evidence:** Phase 7's first complete run was 10/11 killed with no disagreements, but two criteria were unmeasured behind the clean-looking numbers. TR112/TR113 were added to cover registration and reset confirmation.
· **Assessment:** This is the central value of the harness: it exposes gaps that green counts hide.
· **Recommendation:** None.

---

## Summary

T57 is a well-executed test-only security task. The lint ban extension is correctly scoped, the source scans are tree-wide and have controls, and the behavioural recorder derives its allowlist from the generated client with a lower-bound guard. The Phase 7 harness correctly identified and closed gaps in AC7 coverage.

The most important process finding is that the harness's `inherited` attribution exposed TR106's first version as measuring nothing of this task's — a lesson that applies to every task using a harness.

Final verification is clean: **27/27** named suite, **2265/2265** whole suite, **12/13 regressions killed**, 1 declared survivor, no broken rows, no disagreements.

**Phase 8 complete.** No production code changed.
