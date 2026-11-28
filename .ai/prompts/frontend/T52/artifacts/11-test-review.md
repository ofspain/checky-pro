<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T52 · Phase 11 — Test Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T52 — Reset request is uniform |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetRequestAcknowledgementIsUniform.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **25 / 25 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2169 / 2169 passed** — matches Phase 10 baseline |
| `python3 -I .ai/prompts/frontend/T52/artifacts/10-mutation-harness.py` | **10/10 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim of a fully green 2169/2169 baseline.

---

## What Phase 10 changed

Phase 10 made **no production code changes**. It added two cases to close the gaps identified in Phase 8.

### 1. TR47 — catalogue provenance closed at both ends

**Change:** A new case asserts two things about `PasswordResetRequestScreen.tsx`:
1. Every key in `en.passwordResetRequest` is looked up through `t('passwordResetRequest.<key>')`.
2. No English sentence from `en.passwordResetRequest` appears as a literal in the screen's source.

**Why it matters:** Phase 7's TR47 survived because every behavioural assertion compared the rendering to `en.passwordResetRequest.*`. A screen that hardcoded the same English would pass all nineteen behavioural cases while violating L11's catalogue-only requirement.

**Why both ends are needed:**
- End one alone (asserting every key is looked up) would miss a screen that keeps a hardcoded fallback beside the correct lookup.
- End two alone (asserting no literal English) would miss a screen that stops looking up a key and instead constructs the string dynamically.

The pair is proven by two mutants:
- **TR49** — a key stops being looked up. Kills 4 cases.
- **TR50** — a hardcoded fallback is added beside the correct lookup. Kills exactly 1 case (the literal scan), because the rendering stays byte-identical and all lookups remain.

### 2. I11 — the URL case's window half is now proven

**Change:** A control case writes a query and fragment through `history.replaceState` and asserts `window.location` sees them, then restores the original URL.

**Why it matters:** Phase 8 noted that the URL assertions read empty strings on every passing run, making them weaker than the storage case. The control proves the `window.location` column can actually move in this jsdom/memory-router suite.

**Why the two halves are not redundant:**
- A `navigate()` leak is seen by `router.state.location` but not by `window.location`.
- A `history.replaceState()` leak is seen by `window.location` but not by the memory router.

**New mutant:** TR51 leaks the email via `history.replaceState`. It kills 3 cases, including the AC6 URL assertion and the new control (contamination, but the kill that counts is the AC6 assertion).

---

## Test review findings

### R1 — TR47 is now killed
· **Severity:** **Positive**
· **Evidence:** The new provenance case at `passwordResetRequestAcknowledgementIsUniform.test.tsx:478-500` asserts both `t('passwordResetRequest.<key>')` lookups and the absence of catalogue literals.
· **Assessment:** This closes the only Medium-severity gap from Phase 8. L11's catalogue-only requirement is now held by a test.
· **Recommendation:** None.

### R2 — Both ends of provenance are necessary
· **Severity:** **Positive**
· **Evidence:** TR49 (remove a lookup) kills 4 cases; TR50 (add a hardcoded fallback beside the lookup) kills only the literal-scan case.
· **Assessment:** Confirmed. End two is the subtle half — a careful author might add a fallback "just in case" and every behavioural case would still pass. The literal scan catches it.
· **Recommendation:** None.

### R3 — The URL control closes I11
· **Severity:** **Positive**
· **Evidence:** The control at `passwordResetRequestAcknowledgementIsUniform.test.tsx:454-476` uses `history.replaceState` to move `window.location.search` and `window.location.hash`, then restores them.
· **Assessment:** Confirmed. The control proves the window half of the URL case can witness a leak, and TR51 proves it actually does.
· **Recommendation:** None.

### R4 — The existing mutants still kill
· **Severity:** **Positive**
· **Evidence:** Phase 10 re-runs TR41–TR46 and TR48. The report shows all kill as before.
· **Assessment:** Confirmed. The two new cases did not weaken the existing instruments.
· **Recommendation:** None.

### R5 — No production code changed
· **Severity:** **Positive**
· **Evidence:** `git status` shows only test file changes.
· **Assessment:** Phase 10 stayed within scope.
· **Recommendation:** None.

### R6 — The suite is now comprehensive
· **Severity:** **Positive**
· **Evidence:** Phase 10 reports 10/10 regressions killed plus a canary, with no survivors and no disagreements.
· **Assessment:** The harness covers:
  - Removing `parseAs: 'stream'` (TR41)
  - Consulting `response.ok` (TR42)
  - Making the reject arm acknowledge (TR43)
  - Removing the `submitting` status reset (TR44)
  - Putting the email in the heading (TR45)
  - Adding an outcome-dependent delay (TR46)
  - Hardcoded English (TR47)
  - Removing a catalogue lookup (TR49)
  - Adding a hardcoded fallback (TR50)
  - Leaking the email via `history.replaceState` (TR51)
  - Canary (TR48)
· **Recommendation:** None.

### R7 — Carried items are correctly left open
· **Severity:** **Positive**
· **Evidence:** Phase 10 deliberately did not add a second-locale case, patch FU-T52-1, or add a link to the screen.
· **Assessment:** Confirmed. A second-locale case would test a fixture, not the code. FU-T52-1 is not in this task's file. OQ-T52-3 was frozen out of scope.
· **Recommendation:** None.

---

## Open questions status

| Item | Status | Notes |
|---|---|---|
| TR47 provenance | **Closed** | Both ends of catalogue provenance now tested. |
| I11 URL control | **Closed** | `window.location` control added and proven by TR51. |
| FU-T52-1 flake | **Carried** | Not this task's file; recorded, not patched. |
| OQ-T52-3 link | **Carried** | Out of scope at freeze. |
| FU-T43-2 helper copy | **Carried** | Fourth copy still exists; no shared test-util module. |
| OQ-T43-9 | **Carried** | Out of T52 scope. |

---

## Verdict

Phase 10's test changes are minimal and complete. The catalogue-provenance case closes the only real gap from Phase 8 by holding both ends of the claim, and the URL control closes the weaker half of AC6. The harness set is now comprehensive: 10/10 regressions kill, with no survivors and no disagreements.

No further test changes are required for T52.

Final verification is clean: **25/25** in the affected suites, **2169/2169** in the whole suite, and **10/10 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 11 complete.** No production code changed.
