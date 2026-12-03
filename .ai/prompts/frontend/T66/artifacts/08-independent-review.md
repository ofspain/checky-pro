<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T66 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T66 — Enrollment shows URI and QR |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **42 / 42 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2380 / 2380 passed** — matches Phase 7 baseline |
| `python3 -I .ai/prompts/frontend/T66/artifacts/07-mutation-harness.py` | **28/28 regressions killed**, 1 canary killed (5 cases), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 7 claim of a fully green 2380/2380 baseline.

---

## Findings

### I1 — The QR encoder is correctly vendored and standard-cited
· **Severity:** **Positive**
· **Evidence:** `frontend/src/features/mfa/qr/encodeQr.ts` implements byte-mode QR encoding with EC level M, versions 1–20. The header cites ISO/IEC 18004 and explains the `pkce.ts` precedent.
· **Assessment:** The decision to vendor rather than depend follows the house pattern for security-adjacent primitives. The implementation is compact but complete enough for the task.
· **Recommendation:** None.

### I2 — Version range and boundary handling are correct
· **Severity:** **Positive**
· **Evidence:**
  - `encodeQr.ts:37` sets `MAX_VERSION = 20`.
  - `:74-81` `smallestVersionFor` uses `>=`, which is load-bearing because the default URI is exactly 152 bytes and version 8 capacity is exactly 152.
  - The test suite (`enrollmentBeginShowsProvisioningUriAndQr.test.tsx:90-99`) includes issuers of length 146, 152, and 186, crossing the version 8/9 and 9/10 boundaries.
· **Assessment:** The phase 3 concern about version range is resolved. Version 20 covers realistic issuer lengths, and the boundary comparison is tested.
· **Recommendation:** None.

### I3 — The decoder oracle is independent and proven before use
· **Severity:** **Positive**
· **Evidence:**
  - The test file includes a full decoder (`decodeQr`, `decodeCodewords`, `readMask`, etc.) that reimplements function-pattern geometry rather than importing from the encoder.
  - `:636-647` proves the oracle against published format information before trusting it.
  - `:649-669` proves it rejects corrupted and transposed symbols.
· **Assessment:** This is the strongest possible shape for AC2. A second encoder by the same author would repeat mistakes; a decoder with duplicated geometry catches them.
· **Recommendation:** None.

### I4 — Mask penalty is tested with hand-computed grids
· **Severity:** **Positive**
· **Evidence:** `enrollmentBeginShowsProvisioningUriAndQr.test.tsx:565-590` computes expected penalty scores for four small grids and asserts exact values.
· **Assessment:** Round trips are mask-agnostic, so a broken penalty rule would otherwise be invisible. The hand-computed grids close that gap.
· **Recommendation:** None.

### I5 — Pad codeword order is pinned
· **Severity:** **Positive**
· **Evidence:** `:603-609` decodes the codewords of a one-byte `'A'` payload and asserts the exact alternating `0xEC`/`0x11` pad sequence.
· **Assessment:** Pad bytes are invisible to round trips; this case prevents a swapped-pad mutant from surviving.
· **Recommendation:** None.

### I6 — `QrSymbol` is correctly placed in `app/ui` as a primitive
· **Severity:** **Positive**
· **Evidence:** `frontend/src/app/ui/QrSymbol.tsx` explains why it belongs in the design-system layer rather than `features/mfa/`. It has no `className`/`style` prop, sets `role="img"` internally, and takes `label` as a prop.
· **Assessment:** Respects the design-system rules. The contrast colours (`bg-white text-black`) are fixed for functional QR readability.
· **Recommendation:** None.

### I7 — The rendered SVG path is parsed back into a matrix
· **Severity:** **Positive**
· **Evidence:** `enrollmentBeginShowsProvisioningUriAndQr.test.tsx:320-339` parses the `<path d="...">` attribute and refuses geometry it does not recognise.
· **Assessment:** This tests what a scanner would see, not a convenience attribute that could be right while the drawing is wrong.
· **Recommendation:** None.

### I8 — Quiet zone is asserted in the rendered SVG
· **Severity:** **Positive**
· **Evidence:** `:702-714` asserts a four-module light border and includes the positive half (some dark modules inside the symbol).
· **Assessment:** Correctly implements ISO/IEC 18004 9.1 with both upper and lower bounds.
· **Recommendation:** None.

### I9 — Failure path uses `response.ok` only, with a justified `data` read
· **Severity:** **Positive**
· **Evidence:**
  - `MfaEnrollmentScreen.tsx:43-47` reads `response.ok` and `data?.provisioningUri`.
  - AC10 (`:957-970`) asserts the screen reads `response.ok` and no `status`, `error`, `detail`, `.json(`, or `classifyRejection`, and that `parseAs` is absent because the 201 carries a body.
  - The comment at `:950-956` explains why `data` is dropped from T59's forbidden list here.
· **Assessment:** The exception is well-justified by the contract. Consistency with T59 is maintained for everything else.
· **Recommendation:** None.

### I10 — T59 is cited by exact assertion
· **Severity:** **Positive**
· **Evidence:** `:973-982` asserts T59's file contains the exact response.ok scan string and names both `VerifyScreen.tsx` and `PasswordResetScreen.tsx`.
· **Assessment:** Follows the T173 pattern.
· **Recommendation:** None.

### I11 — No second origin and no persistence are enforced as enumerations
· **Severity:** **Positive**
· **Evidence:**
  - AC4 (`:773-803`) checks for `img`, `iframe`, `script`, `link`, etc., asserts one same-origin request, and scans production source for off-origin patterns.
  - AC7 (`:843-872`) spies on `Storage.prototype.setItem`/`removeItem`, checks cookies, and scans source for persistence APIs.
· **Assessment:** Both ACs use enumeration rather than spot checks, as risk 3 in the brief required.
· **Recommendation:** None.

### I12 — Route activation and session gating are correct
· **Severity:** **Positive**
· **Evidence:**
  - `frontend/src/app/routes.tsx:119` exports `MFA_PATH = 'account/mfa'`.
  - `:214` attaches `<MfaEnrollmentScreen />` for `MFA_PATH` inside `RequireSession`.
  - AC8 (`:876-894`) asserts the route resolves to the screen and that an unauthenticated arrival redirects to sign-in without calling the backend.
· **Assessment:** The path stops being inert and stays behind the gate.
· **Recommendation:** None.

### I13 — Catalogue-only strings are enforced with upper and lower bounds
· **Severity:** **Positive**
· **Evidence:** AC9 (`:898-926`) asserts the set of `t('mfa.*')` keys used equals the set declared in `en.mfa`, that no literal sentence appears in production files, and that every declared key reaches the screen or the symbol's aria-label.
· **Assessment:** Stronger than a simple "no literals" scan.
· **Recommendation:** None.

### I14 — Scope exclusions are cited by verification name
· **Severity:** **Positive**
· **Evidence:** AC11 (`:986-1019`) lists T67/T68/T69/T70/T71/T72/T135 by verification name and asserts each still appears in `spec/frontend/tasks.md`. It also scans the screen source for recovery/confirm/disable/regenerate patterns and asserts only one `POST` call.
· **Assessment:** Prevents T66 from quietly annexing later tasks.
· **Recommendation:** None.

### I15 — First harness pass left nine cases unmeasured despite 19/19 killed
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §2 records that the first pass scored 19/19 but only 33 of 42 cases had targeted kills. Rows 22–30 were added to reach 42/42.
· **Assessment:** This validates the per-case audit approach. Kill count and coverage are not the same.
· **Recommendation:** None.

### I16 — TR-T66-30 required three attempts to measure the ungated-route risk
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §3 documents three versions: v1 added a public route that was shadowed by the gated one; v2 deleted the entry and scored BROKEN; v3 renamed the entry so `account/mfa` became public and killed exactly the redirect case.
· **Assessment:** Honest process recording. The BROKEN category correctly prevents counting a row that stops tests from existing.
· **Recommendation:** None.

### I17 — TR-T66-18 defends the oracle itself
· **Severity:** **Positive**
· **Evidence:** Phase 7 §4 notes TR-T66-18 reverts `readMask` to its original bug (reading positions 4–0 instead of 14–10), killing the published-value case.
· **Assessment:** This is a strong meta-instrument: it proves the oracle's mask-5 half is load-bearing.
· **Recommendation:** None.

### I18 — Production code is unchanged by the harness
· **Severity:** **Positive**
· **Evidence:** Phase 7 states `REVERT_PATHS` covers `frontend/src` only and the tree is clean.
· **Assessment:** Correct for a measurement phase. T66's production code was written in earlier phases.
· **Recommendation:** None.

---

## Summary

T66 is an impressive production-code task. The QR encoder is vendored, standard-cited, and tested against published figures and an independent decoder. The suite avoids every major trap named in the brief: self-referential tests, mask-agnostic round trips, pad-byte invisibility, convenience attributes, and off-origin leaks.

The standout design decisions are:
- placing `QrSymbol` in `app/ui` as a design-system primitive;
- parsing the SVG `d` attribute back into a matrix rather than trusting a data attribute;
- proving the decoder oracle before using it;
- testing mask penalty with hand-computed grids.

The harness process is also notable: the first pass looked perfect (19/19) while leaving nine cases unmeasured, and TR-T66-30 required three versions to measure the ungated-route risk correctly. Both are lessons in reading coverage rather than kill counts.

Final verification is clean: **42/42** named suite, **2380/2380** whole suite, **28/28 regressions killed** in the harness with no survivors, no broken rows, and no disagreements.

**Phase 8 complete.** No code changed by this phase.
