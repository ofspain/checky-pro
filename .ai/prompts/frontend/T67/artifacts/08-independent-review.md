<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T67 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T67 — Confirm needs a live code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/enrollmentConfirmRequiresLiveCode.test.tsx` | **47 / 47 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2431 / 2431 passed**, 52 files |
| `python3 -I .ai/prompts/frontend/T67/artifacts/07-mutation-harness.py` | **27 / 27 regressions killed**, 1 canary killed, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 7 claim exactly.

---

## Findings

### I1 · The final-401 mechanism is correctly placed in the boundary, not the screen
· **Severity:** **Positive**
· **Evidence:** `frontend/src/api/client.ts:36-38` declares `AUTH_FINAL_401_OPERATIONS` with exactly `POST /accounts/me/mfa/totp/confirm`. `frontend/src/api/sessionBoundary.ts:122-124` implements `isFinal401` as `listed operation && !response.headers.has('www-authenticate')`. `MfaEnrollmentScreen.tsx` has no `catch` for 401 and no knowledge of renewal.
· **Assessment:** This is the only shape that satisfies `agents.md:64` while fixing the wrong-sign-out bug. The screen sees `response.ok` only; the boundary owns the distinction.
· **Recommendation:** None.

### I2 · The two-term condition is the right discriminator
· **Severity:** **Positive**
· **Evidence:** `sessionBoundary.ts:122-124` requires both operation-list membership AND absence of `WWW-Authenticate`. The test suite (`enrollmentConfirmRequiresLiveCode.test.tsx:381-469`) has three cases proving the two shapes differ only in the header.
· **Assessment:** Either term alone would fail in practice. Operation-only would tell an expired-token visitor their code is wrong forever. Header-only would treat any unlisted operation's wrong-credential 401 as final.
· **Recommendation:** None.

### I3 · AC4's scoping case is load-bearing
· **Severity:** **Positive**
· **Evidence:** `:437-463` drives a 401 on `GET /accounts/me` through the real `createSessionBoundary` with a stubbed renewal and asserts it renews, while a confirm 401 does not. TR-T67-5 is killed by 34 cases across the tree, but this is the only one in T67's own suite that proves the rule is scoped to the operation rather than the client.
· **Assessment:** Without this case, TR-T67-5 would be inherited from boundary suites only. The own-suite scoping case makes the harness result meaningful for T67.
· **Recommendation:** None.

### I4 · The canary was replaced after discovery and is now valid
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §3 records that the original canary edited `mfa.confirmAction` and was killed only by accident in T66's literal scan. It was replaced with one that makes the submit control render the heading's words, killed by AC13's per-state case.
· **Assessment:** This is an excellent example of canary hygiene. A canary that passes by accident is worse than no canary.
· **Recommendation:** None.

### I5 · TR-T67-3 is honestly declared unfalsifiable
· **Severity:** **Positive / Process**
· **Evidence:** The harness records TR-T67-3 (moving final-401 check above public check) as SURVIVED because no operation is in both sets. It is declared unfalsifiable in the table, not counted as killed.
· **Assessment:** Honest accounting. The order is documented as a reader-clarity claim, not a behavioural one.
· **Recommendation:** None.

### I6 · Recovery codes are not read, rendered, or stored
· **Severity:** **Positive**
· **Evidence:**
  - `MfaEnrollmentScreen.tsx:145` destructures only `{ response }` on the confirm call.
  - `:142` uses `parseAs: 'stream'` so the body is never parsed.
  - AC12's case (`enrollmentConfirmRequiresLiveCode.test.tsx:795-849`) injects ten unmistakable recovery codes and asserts none appears in rendered output or storage, while also asserting the confirmed state is reached.
· **Assessment:** The positive assertion paired with the negative scan is the right shape for AC11/AC12.
· **Recommendation:** None.

### I7 · The TOTP field respects the contract's openness
· **Severity:** **Positive**
· **Evidence:** `TotpCodeField.tsx` uses `type="text"`, `inputMode="numeric"`, `autoComplete="one-time-code"`, and no `maxLength`/`pattern`/filter. AC11 sends a 20-character non-numeric string and asserts it reaches the wire.
· **Assessment:** The contract declares `maxLength: 20` with no `minLength` or `pattern`; the UI must not invent constraints. This is enforced both by behaviour and by the design-system suite's source scan.
· **Recommendation:** None.

### I8 · Trimmed-vs-raw is pinned
· **Severity:** **Positive**
· **Evidence:** AC5's pasted-whitespace case (`:491-504`) types `'  123456  '`, expects the wire to carry `'123456'`, and expects success. TR-T67-15 exists specifically for this gap.
· **Assessment:** A subtle but real bug: a guard that trims for its own decision but submits the raw value would reject live pasted codes. The case closes it.
· **Recommendation:** None.

### I9 · Focus management is deliberate and tested
· **Severity:** **Positive**
· **Evidence:**
  - Heading focus on begin ready and confirm success (`MfaEnrollmentScreen.tsx:105-107`).
  - Field focus on confirm failure (`:109-111`).
  - AC10's focus case (`enrollmentConfirmRequiresLiveCode.test.tsx:705-727`) asserts each transition.
· **Assessment:** The asymmetry (failure → field, success → heading) is correct for the retry flow.
· **Recommendation:** None.

### I10 · The failure line is carefully non-specific
· **Severity:** **Positive**
· **Evidence:** AC6 (`:508-563`) asserts the line equals the catalogue value, leaks no problem-document field, and does not blame the code with any of six phrasings. It also contains both "try again" and "start the setup again" because the screen cannot tell 404/409 from 400/401.
· **Assessment:** Correctly implements `agents.md:66` and the contract's single-declared-response design.
· **Recommendation:** None.

### I11 · The confirmed state unmounts the secret
· **Severity:** **Positive**
· **Evidence:** `MfaEnrollmentScreen.tsx:171-199` renders QR/URI/field only when `status` is `ready`, `confirming`, or `confirmFailed`. On `confirmed`, only the heading and success line remain. AC12's unmount case asserts this.
· **Assessment:** D4 is a security decision, not tidiness. The URI is the secret; once confirmed it has no remaining use.
· **Recommendation:** None.

### I12 · Catalogue set equality is enforced
· **Severity:** **Positive**
· **Evidence:** AC13 (`:853-903`) asserts the set of `mfa.*` keys used in the screen equals the set declared in `en.mfa`, and that neither file carries a literal sentence.
· **Assessment:** Stronger than a simple "no literals" scan; it also catches unused declared keys.
· **Recommendation:** None.

### I13 · Scope exclusions are cited by verification name
· **Severity:** **Positive**
· **Evidence:** AC16 (`:934-972`) lists T68/T69/T70/T71/T72 by verification name, asserts each present in `spec/frontend/tasks.md`, scans the screen for recovery/acknowledge/disable/regenerate/password patterns, asserts exactly two POSTs, and asserts no password field is rendered.
· **Assessment:** Prevents T67 from quietly annexing later tasks.
· **Recommendation:** None.

### I14 · Phase 7 self-review findings are honest and mostly deferred
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §6 lists F1 (code stays in React state after success) as the only medium finding recommended for Phase 9 fix, with F2/F4/F5/F6 as no-change and F3 as optional `useMemo`.
· **Assessment:** The self-review is measured and honest. None of the findings affects the correctness of the shipped task; F1 is a consistency/security polish.
· **Recommendation:** None for Phase 8; F1 should be addressed in Phase 9 as recommended.

### I15 · Ten rows are killed by exactly one case
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §5 lists ten rows with single witnesses, each tied to a specific criterion.
· **Assessment:** This is the desired shape for a well-instrumented suite: each subtle defect has one honest owner.
· **Recommendation:** None.

### I16 · The harness found and fixed three gaps before the final run
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §2 records TR-T67-15, TR-T67-21, and TR-T67-24 gaps discovered while writing the table, with cases added for each.
· **Assessment:** Confirms the value of writing mutation rows before running the harness, not after.
· **Recommendation:** None.

---

## Summary

T67 is a small surface change (add a field and a submit) over a deep correctness problem (what does a 401 mean here?). The implementation and test suite get both halves right:

- The boundary-level fix keeps `agents.md:64` intact.
- The two-term discriminator is tested against both the application-401 and resource-server-401 shapes.
- The suite can tell the chosen mechanism from the rejected alternatives.
- Recovery codes pass through without being read, rendered, or stored.
- Focus, copy, catalogue discipline, and scope exclusions are all strongly enforced.

The Phase 7 harness is clean: 27/27 regressions killed, the canary killed, one honestly unfalsifiable survivor, no broken rows, no disagreements. The only meaningful follow-up is F1 from the self-review — clearing the code from React state on success — which belongs to Phase 9.

**No production code changes are required for Phase 8.**

| | |
|---|---|
| **Named suite** | 47 / 47 |
| **Whole suite** | 2431 / 2431 |
| **Harness** | 27 / 27 killed, 1 canary killed, 1 declared unfalsifiable survivor, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
