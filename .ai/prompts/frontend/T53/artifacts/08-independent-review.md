<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T53 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T53 — Reset success is same-device |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx src/api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | **28 / 28 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2193 / 2193 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T53/artifacts/07-mutation-harness.py` | **8/8 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2193/2193 baseline.

---

## Findings

### I1 — The screen implementation is correct and complete
· **Severity:** **Positive**
· **Evidence:** `PasswordResetScreen.tsx:29-105` reads the token from `useSearchParams`, guards tokenless arrival as failure, submits `{ token, newPassword }` to `/accounts/password-reset` with `parseAs: 'stream'`, and reads only `response.ok`.
· **Assessment:** Confirmed independently. The screen correctly combines `VerifyScreen`'s token-from-query pattern with a form submission. It does not read the response body, so T175's scan classifies it as a non-reader with `parseAs: 'stream'`.
· **Recommendation:** None.

### I2 — D-T53-1 and D-T53-2 are well-justified
· **Severity:** **Positive**
· **Evidence:** The screen deliberately has no `handled` ref; the effect depends on `missingToken` rather than `params`, so a token arriving after a tokenless arrival still works (`passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:479-502`). The focus effect excludes `'submitting'` so focus is not yanked mid-flight (`:405-421`).
· **Assessment:** Confirmed. TR56 and TR57 each kill exactly one case, proving these deviations from Kimi's Phase 3 design were real defects, not stylistic preferences.
· **Recommendation:** None.

### I3 — Route and catalogue changes are in place
· **Severity:** **Positive**
· **Evidence:** `routes.tsx:89` promotes `'reset'` to `PASSWORD_RESET_PATH`; `routes.tsx:105` adds it to `PUBLIC_ROUTE_PATHS`; the element is attached in the route map. `catalogue.ts` has the flat `passwordReset` section.
· **Assessment:** Confirmed. The path stays public and resolves under `/app` only.
· **Recommendation:** None.

### I4 — Count-mirroring files are updated
· **Severity:** **Positive**
· **Evidence:**
  - `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`: `RENDER_SITES` is length 13, union is 26, `PasswordResetScreen.tsx` is listed, and the key-set pin includes the seven `passwordReset.*` keys.
  - `routesResolveUnderAppPrefixOnly.test.tsx`: `SCREENS_ATTACHED_SO_FAR` includes `'reset'`.
  - `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts`: census row for `PasswordResetScreen.tsx` is present.
· **Assessment:** Confirmed. The brief's measured list of ten files was followed.
· **Recommendation:** None.

### I5 — Credential scan added one row, not two, and the deviation is defensible
· **Severity:** **Observation**
· **Evidence:** `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx:300-312` adds only a `<Form>` row for `PasswordResetScreen.tsx`. The `why` explains that the scan looks for the literal `type="password"`, which lives in `app/ui/PasswordField.tsx` (already excused), not in the screen that merely names `<PasswordField>`.
· **Assessment:** The Phase 3 design predicted two rows; the implementation found one was sufficient by the scan's actual rules. The deviation is documented in the row's comment rather than left implicit.
· **Recommendation:** None — the comment should be preserved so a future reader does not re-add a vacuous row.

### I6 — The cross-device vocabulary is the load-bearing instrument for AC5
· **Severity:** **Positive**
· **Evidence:** `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:234-273` defines a 14-word forbidden vocabulary and a control that proves the vocabulary catches real violations and does not collide with R15's own sentence.
· **Assessment:** Confirmed. TR55 kills exactly this case by adding a second sentence with a forbidden phrase; the rest of the suite passes because the sentence is not in the catalogue. This is the only instrument that can catch that class of leak.
· **Recommendation:** None.

### I7 — Provenance is held at both ends
· **Severity:** **Positive**
· **Evidence:** `passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx:279-294` asserts every catalogue key is looked up via `t('passwordReset.<key>')` and no catalogue sentence appears as a literal in the source. TR59 kills the literal-scan end.
· **Assessment:** Confirmed. Same pattern as T52's Phase 10 closure of TR47.
· **Recommendation:** None.

### I8 — AC7/AC8 have controls but no mutants
· **Severity:** **Minor**
· **Evidence:** The storage case (`:300-315`) and URL case (`:317-346`) each have controls proving the spy and `window.location` can move, but no harness row leaks the token or password into either surface.
· **Assessment:** Phase 7 F4 correctly identifies this as the sharpest missing row. The controls are good; mutants would make them load-bearing in the harness.
· **Recommendation:** Phase 10 should add TR51-equivalent mutants for token/password leakage into storage and URL.

### I9 — AC2, AC3 StrictMode, and AC9 are unmutated
· **Severity:** **Minor**
· **Evidence:**
  - AC2: no row attaches an `Authorization` header.
  - AC3 StrictMode: the case exists but no mutant proves a double submit would fail it.
  - AC9: no row renders the token.
· **Assessment:** Phase 7 F4 lists these gaps. They are real but lower priority than I8 because the behaviours are asserted directly.
· **Recommendation:** Optional Phase 10 rows: attach bearer, double-submit under StrictMode, render token in DOM.

### I10 — The canary is too narrow
· **Severity:** **Minor**
· **Evidence:** TR60 suppresses only the success branch; the form and failure states still render, so only one case fails.
· **Assessment:** Phase 7 F3 is correct. The canary proves the success path is measured, but it does not prove the suite would notice if the screen stopped rendering entirely.
· **Recommendation:** Phase 10 should replace TR60 with a canary that blanks the whole screen.

### I11 — Failure state is minimal but present
· **Severity:** **Observation**
· **Evidence:** The failure state shows only `passwordReset.failureMessage` with no action link. T54 owns the uniform failure proof.
· **Assessment:** This matches the brief's scope: T53 must not contradict R4, but T54 proves the uniform failure. The failure case in this suite asserts no reason is named (`:504-512`).
· **Recommendation:** None for T53.

---

## Summary

T53's implementation correctly builds the password-reset confirmation screen, keeps the success message bounded to "this device" with a well-designed forbidden-word vocabulary, and handles tokens and focus correctly. The Phase 3 deviations (no `handled` ref, focus excludes submitting) are proven to be load-bearing by TR56 and TR57.

The main gaps for Phase 10 are:
1. Mutants for AC7/AC8 (token/password leak into storage/URL).
2. A broader canary.
3. Optional mutants for AC2, AC3 StrictMode, and AC9.

Final verification is clean: **28/28** in the affected suites, **2193/2193** in the whole suite, and **8/8 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 8 complete.** No code or contract changed.
