<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T52 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T52 — Reset request is uniform |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetRequestAcknowledgementIsUniform.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **23 / 23 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2167 / 2167 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T52/artifacts/07-mutation-harness.py` | **6/7 regressions killed**, canary killed, **TR47 survived**, **1 disagreement** (TR47), **0 broken** |

The whole-suite result matches the Phase 7 claim of a fully green 2167/2167 baseline.

---

## Findings

### I1 — The screen implementation follows the established pattern
· **Severity:** **Positive**
· **Evidence:** `PasswordResetRequestScreen.tsx:61-99` mirrors `ResendVerificationScreen.tsx`: one `Heading` whose text changes, `EmailField` + `SubmitButton` inside `Form`, `StatusRegion` for `submitting`/`unsent`, focus move on acknowledgement, and `parseAs: 'stream'` on the POST call.
· **Assessment:** Confirmed independently. The response is never read; the settle handler takes no argument; the failure arm is reached only on transport failure.
· **Recommendation:** None.

### I2 — The route and catalogue changes are correct
· **Severity:** **Positive**
· **Evidence:** `routes.tsx:78` promotes `'reset/request'` to `PASSWORD_RESET_REQUEST_PATH`; `routes.tsx:93` uses it in `PUBLIC_ROUTE_PATHS`; `routes.tsx:156-157` attaches the element. `catalogue.ts:215-223` adds the `passwordResetRequest` section.
· **Assessment:** Confirmed. The path stays in the public set, the spelling is unchanged, and the literal `'reset'` for task 53 is untouched.
· **Recommendation:** None.

### I3 — T175's scan is updated with the new call
· **Severity:** **Positive**
· **Evidence:** `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts:242` lists `features/account/PasswordResetRequestScreen.tsx` as a non-reader with `streams: true`.
· **Assessment:** Confirmed. The census pins the new screen to the same invariant as its siblings.
· **Recommendation:** None.

### I4 — TR42 is the load-bearing mutant for AC4
· **Severity:** **Positive**
· **Evidence:** Phase 7 F1 reports TR42 inverts `response.ok` and kills the 15-arm byte-comparison case and the source-scan case.
· **Assessment:** Confirmed. A screen that branched on `response.ok` would render two different acknowledgements, violating R14. The mutant catches both the behavioural and source-level instruments.
· **Recommendation:** None.

### I5 — TR46 proves the timer scan is a real backstop
· **Severity:** **Positive**
· **Evidence:** Phase 7 F2 reports TR46 kills six cases across two files, including the tree-wide timer scan.
· **Assessment:** Confirmed. `agents.md` bounds L4's timing clause to the SPA's own rendering, and the timer scan actively prevents this screen from introducing an outcome-dependent delay. This is a strong argument for AC8.
· **Recommendation:** None.

### I6 — TR47's survival is a genuine L11 gap
· **Severity:** **Medium**
· **Evidence:** Phase 7 F3 reports TR47 survives: a screen that hardcodes the same English strings would pass every assertion, because every comparison is against `en.passwordResetRequest.*` and never asserts the strings come from `t()`.
· **Assessment:** Confirmed. L11 requires catalogue-only strings, and this task has no instrument that holds provenance. The Phase 7 author correctly identified this as the Phase 10 priority.
· **Recommendation:** Close in Phase 10 with a source scan for `t('passwordResetRequest.` calls or a second-locale case.

### I7 — The 15-arm comparison is well-guarded
· **Severity:** **Positive**
· **Evidence:** `passwordResetRequestAcknowledgementIsUniform.test.tsx:345-366` guards the baseline (length > 100, contains `ACK_TEXT`, no `<form`, focus on `h1`) before comparing all arms.
· **Assessment:** Confirmed. The baseline guard prevents a uniformly broken or empty screen from passing. The comparison covers markup, pathname, focus target, and live-region text.
· **Recommendation:** None.

### I8 — The server-words leak detector avoids false positives
· **Severity:** **Positive**
· **Evidence:** `passwordResetRequestAcknowledgementIsUniform.test.tsx:368-392` checks that no server-sent words appear in the DOM, and first verifies those words are not part of the screen's own acknowledgement text.
· **Assessment:** Confirmed. This avoids the false positive the author hit when the declared arm's message happened to contain "Check your email".
· **Recommendation:** None.

### I9 — Transport-failure cases are correct
· **Severity:** **Positive**
· **Evidence:** `passwordResetRequestAcknowledgementIsUniform.test.tsx:398-437` assert the neutral `unsent` line, no cause-named words, form stays mounted, and stale line clears on retry.
· **Assessment:** Confirmed. The decision follows `ResendVerificationScreen` (D-T50-1) and is orthogonal to L4.
· **Recommendation:** None.

### I10 — Source-scan cases cover the right shapes
· **Severity:** **Positive**
· **Evidence:** `passwordResetRequestAcknowledgementIsUniform.test.tsx:478-501` forbid reading the response (`json()`, `response.ok`, `response.status`, `data`, `text()`), assert the settle handler takes no argument, assert `parseAs: 'stream'`, and assert no bare elements.
· **Assessment:** Confirmed. These are the exact edits that could silently break R14's uniformity.
· **Recommendation:** None.

### I11 — AC6's URL half lacks a control
· **Severity:** **Minor**
· **Evidence:** `passwordResetRequestAcknowledgementIsUniform.test.tsx:443-452` checks `router.state.location.search/hash`, `window.location.search/hash`, and `window.location.href`, but there is no control proving these values can move in a jsdom/memory-router test.
· **Assessment:** Phase 7 F5 identified this gap. The assertions are not vacuous — a real leak would be caught — but they are weaker than the storage case, which has a control proving the spy intercepts.
· **Recommendation:** Optional Phase 10: add a control that writes a query param or hash and shows the assertions see it.

### I12 — No case proves the screen is reachable by a link
· **Severity:** **Observation**
· **Evidence:** OQ-T52-3 is accepted at the phase 4 gate; `SignInScreen` has no "Forgot password?" link.
· **Assessment:** This is a demo-path gap, not a correctness gap. The screen is reachable by typing the URL. A future task that adds the link should add a case that follows it.
· **Recommendation:** None for T52.

### I13 — FU-T52-1 (flake risk) is noted but not measured
· **Severity:** **Minor**
· **Evidence:** Phase 7 F5 mentions the harness asserts a zero baseline and a flake could abort or misattribute a run.
· **Assessment:** This is a process risk, not a code defect. No action is required unless flakiness is observed.
· **Recommendation:** Monitor in Phase 10 if harness runs become unstable.

---

## Summary

T52's implementation correctly builds the password-reset request screen, keeps the acknowledgement uniform across fifteen server/proxy/edge outcomes, and integrates with T175's source scan. The only Medium-severity gap is TR47: nothing proves the strings come from the catalogue rather than being hardcoded English. Phase 7 correctly scheduled this for Phase 10.

Minor gaps are the URL case's lack of a control and the accepted demo-path hole (OQ-T52-3). The harness shows TR42, TR46, and the other mutants killing as designed, with TR47 surviving exactly as expected.

Final harness result: **6/7 regressions killed**, canary killed, **TR47 survived**, and **1 disagreement on TR47**. The disagreement is itself evidence: the harness expected TR47 to be killed, but nothing in the current suite detects a hardcoded-English screen, so the gap is measured rather than assumed. No broken rows.

**Phase 8 complete.** No code or contract changed.
