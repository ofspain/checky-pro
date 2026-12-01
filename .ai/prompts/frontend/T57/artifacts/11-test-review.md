<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T57 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T57 — No client breach lookup |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-mutation-harness-rerun.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/noClientSideBreachLookup.test.tsx` | **29 / 29 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2267 / 2267 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T57/artifacts/10-mutation-harness.py` | **15/16 regressions killed**, 1 canary killed, **1 declared survivor** (TR109), **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim of a fully green 2267/2267 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. It widened the source-scan roots and added three mutants to measure that widening.

### 1. `SCAN_ROOTS` now includes the shared api-client

**Change:** `noClientSideBreachLookup.test.tsx:75-78` now walks both `frontend/src` and `libs/ts/api-client/src`, with an `api-client/` prefix so failures name the root.

**Why it matters:** The SPA ships `@themistra/api-client`, which lives outside `frontend/src`. A breach lookup placed in the shared client was invisible to the original scan. T57's whole contribution was widening a scoped scan to a tree; "tree" had quietly become one directory.

### 2. Three new rows make the widening a measurement

| Row | Target | Kills | Assessment |
|---|---|---|---|
| **TR115** | `sendBeacon` range lookup in `libs/ts/api-client/src/index.ts` | AC4 host scan, AC5 beacon scan, behavioural flows | Proves the widened scan actually fires |
| **TR116** | `SCAN_ROOTS` narrowed back to `frontend/src` | Exactly one case — `reaches BOTH frontend/src and the shared api-client, by name` | Proves the regression cannot return silently |
| **TR117** | Second inline `<script>` in `index.html` | Exactly one case — AC5b | Closes the one channel AC5's `<script` needle cannot judge |

### 3. Every Phase 7 row kept its outcome

TR100–TR108 and TR110–TR113 killed; TR109 survived as declared; TR114 canary killed 7 behavioural cases. No disagreements, nothing broken, on either run.

### 4. Coverage claim

29 cases. **16 of 17 non-control cases have a targeted kill.** The one that does not is the recorder control (`CONTROL: the recorder sees a request to a third party...`), whose instrument is the canary by design.

---

## Test review findings

### R1 — The SCAN_ROOTS widening is the most important fix in the task
· **Severity:** **Positive**
· **Evidence:** `noClientSideBreachLookup.test.tsx:56-78` now documents why `frontend/src` alone was insufficient and lists both roots. `noClientSideBreachLookup.test.tsx:234-261` adds AC1b cases that fail if a root is dropped.
· **Assessment:** This closes the central hole Phase 9 found. A scan that calls itself tree-wide while reading one directory is a false claim.
· **Recommendation:** None.

### R2 — TR115 proves the widening fires
· **Severity:** **Positive**
· **Evidence:** TR115 plants a `sendBeacon` range lookup in `libs/ts/api-client/src/index.ts` and kills AC4, AC5 beacon scan, and the behavioural change-password flow.
· **Assessment:** A broad row that reaches through the shared client is the right way to prove the widened scan is not just clean but observed.
· **Recommendation:** None.

### R3 — TR116 is precision work
· **Severity:** **Positive**
· **Evidence:** TR116 narrows `SCAN_ROOTS` back to `frontend/src` and kills exactly the case `reaches BOTH frontend/src and the shared api-client, by name`.
· **Assessment:** The case's entire value is its scope assertion. A broad row would not prove this case carries information.
· **Recommendation:** None.

### R4 — TR117 closes the index.html script-tag channel
· **Severity:** **Positive**
· **Evidence:** TR117 adds a second inline `<script>` to `index.html` and kills exactly `the SPA has exactly one HTML entry and it loads one script (AC5b)`.
· **Assessment:** The module entry script is the one `<script` the source scan cannot judge by absence. Counting script tags in `index.html` closes this channel honestly.
· **Recommendation:** None.

### R5 — The Phase 7 instrument set remained stable
· **Severity:** **Positive**
· **Evidence:** Every Phase 7 row kept its outcome in the Phase 10 rerun.
· **Assessment:** The new rows did not destabilise existing instruments.
· **Recommendation:** None.

### R6 — TR109 has survived twice, as declared
· **Severity:** **Positive**
· **Evidence:** TR109 plants a forbidden needle in a comment and survives because comments are stripped. `noClientSideBreachLookup.test.tsx:316-323` tests this explicitly.
· **Assessment:** The instrument is confirmed: the scan reads code, not prose.
· **Recommendation:** None.

### R7 — The coverage claim is honest
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 16 of 17 non-control cases have targeted kills, with the recorder control's instrument being the canary.
· **Assessment:** The claim distinguishes a case whose instrument is the canary from cases that are canary-only by accident.
· **Recommendation:** None.

### R8 — No disagreements or broken rows on either run
· **Severity:** **Positive**
· **Evidence:** Phase 7 and Phase 10 both report 0 disagreements and 0 broken.
· **Assessment:** The harness bookkeeping is clean.
· **Recommendation:** None.

### R9 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test file and artifact changes.
· **Assessment:** Phase 10 stayed within scope.
· **Recommendation:** None.

### R10 — Phase 8's review missed the SCAN_ROOTS issue
· **Severity:** **Observation**
· **Evidence:** Phase 8 returned 16 positive findings and did not ask what `production()` could not reach. Phase 9 found that the scan was scoped to one directory while claiming to be tree-wide.
· **Assessment:** This is a lesson in review scope, not a defect in the current tests. A review that raises nothing is not the same as a review that found nothing. The Phase 10 artifact states this explicitly and correctly.
· **Recommendation:** None for T57; carry the lesson forward.

### R11 — The `REVERT_PATHS` widening is a harness-process finding
· **Severity:** **Positive**
· **Evidence:** Phase 10 notes that `REVERT_PATHS` had to include `libs/ts/api-client/src` and `frontend/index.html` before the new rows could run safely.
· **Assessment:** This is correct harness hygiene. A mutant outside the revert set would contaminate subsequent rows.
· **Recommendation:** None.

---

## Gap ledger status

| Gap | Status |
|---|---|
| Scan scoped to `frontend/src` only | **Closed** by `SCAN_ROOTS` widening |
| Shared api-client not observed | **Closed** by TR115 and AC1b case |
| `index.html` script tag channel | **Closed** by AC5b case and TR117 |
| All other Phase 7/8 gaps | **Closed** or **carried as design decisions** |

---

## Verdict

Phase 10 turned Phase 9's widening from a fix into a measurement. TR115, TR116, and TR117 are each precisely aimed: one broad row proves the widened scan fires, and two narrow rows prove the new cases carry information. The Phase 7 instrument set remained stable, and the coverage claim is honest.

The standout process lesson is that Phase 8's clean-looking review missed the scan-scope issue — a reminder that a review with no findings is not evidence of completeness.

No further test changes are required for T57.

Final verification is clean: **29/29** named suite, **2267/2267** whole suite, **15/16 regressions killed**, 1 declared survivor, no broken rows, no disagreements.

**Phase 11 complete.** No production code changed.
