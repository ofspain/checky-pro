<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T68 · Phase 8 — Independent Review

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T68 — Recovery codes shown once |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx` | **47 / 47 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2479 / 2479 passed**, 53 files |
| `python3 -I .ai/prompts/frontend/T68/artifacts/07-mutation-harness.py` | **31 / 31 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **1 disagreement (stronger than claimed)** |

The whole-suite and harness results match the Phase 7 claim exactly.

---

## Findings

### I1 · The parse fix is correct and well-justified
· **Severity:** **Positive**
· **Evidence:** `MfaEnrollmentScreen.tsx:189-192` keeps `parseAs: 'stream'` and parses the body with `response.clone().json().catch(() => undefined)`. The comment explains that `openapi-fetch` throws on an unparseable body, which would land in the failure arm and tell the visitor their enrollment failed after the server had already confirmed it atomically.
· **Assessment:** This is a better fix than simply removing `parseAs: 'stream'`. It preserves T175's invariant for non-readers while allowing the screen to safely consume the body on success. The census row `reader` / `streams: true` is the first of its kind, but it satisfies the invariant (non-readers must stream; this is a reader).
· **Recommendation:** None.

### I2 · The "exactly once" test is strong
· **Severity:** **Positive**
· **Evidence:** `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce.test.tsx:384-413` confirms success, unmounts, remounts at `account/mfa` with begin answering `409` already-enrolled, and asserts no recovery codes appear. `:415-430` seeds both stores with codes before remount and asserts they are not read back.
· **Assessment:** This tests the visitor-visible behaviour rather than merely counting requests. It covers both "not twice" and "not zero times" because the first showing is asserted before the remount.
· **Recommendation:** None.

### I3 · The warning is tested with both negative and positive constraints
· **Severity:** **Positive**
· **Evidence:** `:476-488` forbids nine remedy phrasings and requires the warning to say this is the only showing (`only time` or `once`).
· **Assessment:** Phase 7 correctly identified that a catalogue mutation moves both sides of render assertions together, making them invisible. The new case tests the sentence's content directly and is the only thing that can catch a false promise.
· **Recommendation:** None.

### I4 · Recovery-code fixtures are shaped like real codes
· **Severity:** **Positive**
· **Evidence:** `:84-98` generates 43-character base64url strings containing `l`, `I`, `1`, `O`, `0`, and asserts length, charset, confusable characters, and uniqueness.
· **Assessment:** This prevents the fixture from quietly drifting into short placeholders that would let the monospace and break-all claims pass vacuously.
· **Recommendation:** None.

### I5 · The client asserts no count
· **Severity:** **Positive**
· **Evidence:** AC2 (`:301-321`) tests 1, 10, and 17 codes, and scans source for `.slice(`, `length === 10`, literal `ten`, and literal `10`.
· **Assessment:** Correctly respects the contract's silence on `minItems`/`maxItems`. The source scan is the right complement to the behaviour cases.
· **Recommendation:** None.

### I6 · `codesMissing` is derived, not stored
· **Severity:** **Positive**
· **Evidence:** `MfaEnrollmentScreen.tsx:223` defines `const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;`. AC6's source case (`:497-519`) asserts there is exactly one `useState<readonly string[]>` and no boolean state, and pins the full derivation expression.
· **Assessment:** This prevents the illegal-state problem Phase 3 warned about. The status term is structurally redundant with the render guard, but it makes the predicate true on its own for any future reader.
· **Recommendation:** None.

### I7 · `RecoveryCodeList` is a well-designed primitive
· **Severity:** **Positive**
· **Evidence:** `app/ui/RecoveryCodeList.tsx` renders `<ul aria-label>` with one `<li>` per code. It takes `codes: readonly string[]`, `label: string`, and optional `aria-describedby`. It applies `font-mono` and `break-all` for correctness, not style.
· **Assessment:** Follows the design-system rules: no `className`/`style` props, ARIA contract set inside, copy passed from the screen. The choice of `<ul>` over `<ol>` is justified because order is not meaningful.
· **Recommendation:** None.

### I8 · Console and storage scans are correctly scoped
· **Severity:** **Positive**
· **Evidence:** AC7 spies on all `console.*` methods and AC8 spies on `Storage.prototype.setItem`, checks `document.cookie`, `localStorage`, and `sessionStorage`. Both include controls to prove the spy intercepts.
· **Assessment:** `agents.md:82` and `agents.md:58` are enforced. The controls prevent vacuous assertions.
· **Recommendation:** None.

### I9 · The predecessor-remainder pin is a real coupling
· **Severity:** **Observation**
· **Evidence:** AC14's last case (`:801-817`) asserts that T66 and T67 still forbid `/acknowledge/i`, `/\bdisable\b/i`, and `/regenerate/i`, and no longer forbid `/recovery/i`.
· **Assessment:** This is the third consecutive MFA task to narrow the same scan. The pin is valuable because it prevents a fourth task from emptying the scan one needle at a time. However, it couples T68 to the exact source text of two predecessor suites. A legitimate refactor of those suites could break this case.
· **Recommendation:** Accept for now, but note it as a coupling that may need relief in a future refactoring pass.

### I10 · The fixture guard is a test-quality case
· **Severity:** **Positive**
· **Evidence:** A top-level `it('uses fixtures shaped like real recovery codes...')` asserts the fixture properties before any other case runs.
· **Assessment:** Unusual but justified. The shape of the fixture is load-bearing for several cases, and asserting it explicitly is better than assuming it.
· **Recommendation:** None.

### I11 · Focus and reading order are correct
· **Severity:** **Positive**
· **Evidence:** AC10 asserts focus stays on the heading after success, the warning precedes the list in document order, and the form/QR/URI unmount. The list's `aria-describedby` points at the warning.
· **Assessment:** The heading focus lets the visitor read from the top; the describedby ensures a rotor user landing on the list hears the warning.
· **Recommendation:** None.

### I12 · The harness had one mutant committed mid-run
· **Severity:** **Positive / Process**
· **Evidence:** Phase 7 §1 records that `TR-T68-5` was committed live during a background harness run, and the author misdiagnosed the resulting failures as timing issues before reading the render output.
· **Assessment:** This is a valuable process lesson. The harness's `dirty()` guard cannot defend against the operator committing a mutant mid-run. The per-case audit and careful reading of output are what caught it.
· **Recommendation:** None for the code; the process lesson belongs in the project lore.

### I13 · TR-T68-26 disagreement is stronger than claimed
· **Severity:** **Positive / Process**
· **Evidence:** The harness expected `TR-T68-26` (barrel stops exporting the primitive) to be killed only by inherited suites, but T68's own suite also caught it.
· **Assessment:** A disagreement in the "stronger than claimed" direction is a good disagreement. The suite is more capable than the harness table gave it credit for.
· **Recommendation:** None.

### I14 · `TR-T68-7` is honestly recorded as inherited
· **Severity:** **Positive / Process**
· **Evidence:** The row that removes the codes reset on failure is killed by inherited suites because D7 unmounts the form on success, making the stale-array case unreachable.
· **Assessment:** Phase 7 records this honestly rather than inventing a behavioural case that would measure nothing. The source pin for `setRecoveryCodes(body?.recoveryCodes ?? [])` is the real protection.
· **Recommendation:** None.

### I15 · Copy-to-clipboard correctly deferred
· **Severity:** **Positive**
· **Evidence:** The implementation has no clipboard API usage. `FU-T68-1` recommends it for T70, which owns the acknowledgement gate.
· **Assessment:** Building copy-to-clipboard here would have forced T67's AC8 persistence scan to be narrowed and would annex T70's decision space.
· **Recommendation:** None.

---

## Summary

T68 is a small production change with a large testing burden, and the suite carries that burden well. The most consequential decisions are all correct:

- The parse fix keeps `parseAs: 'stream'` and manually parses, avoiding the false-failure bug T175 was built for.
- The "exactly once" requirement is tested by remount, not just request counting.
- The one-time warning is tested by content, not just key presence.
- Recovery codes are treated as secret material: not logged, not stored, not put in the catalogue.
- The list is a real accessible list, with monospace and break-all for transcribability.

The harness is clean: 31/31 regressions killed, the canary killed, no survivors, no broken rows, and one disagreement that is stronger than claimed. The only notable concern is the predecessor-remainder source pin, which is a coupling but a defensible one.

**No production code changes are required for Phase 8.**

| | |
|---|---|
| **Named suite** | 47 / 47 |
| **Whole suite** | 2479 / 2479 |
| **Harness** | 31 / 31 killed, 1 canary killed, 0 survivors, 0 broken, 1 disagreement (stronger) |
| **Production code changed by this review** | None |
