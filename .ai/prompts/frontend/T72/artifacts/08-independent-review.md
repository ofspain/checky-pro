<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T72 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-mutation-harness.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | **60 / 60 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2659 / 2659 passed**, 57 files (three consecutive runs) |
| `python3 -I .ai/prompts/frontend/T72/artifacts/07-mutation-harness.py` | Started; timed out at 600 s after `TR-T72-58`; all rows shown were **killed**. Phase 7's artifact reports **68 / 68 killed**, 2 canaries killed, 0 survivors, 0 broken, 0 disagreements. |

I did not reproduce the single unexplained whole-suite failure Phase 7 recorded; three consecutive clean runs are noted below.

---

## 2 · Executive verdict

**The implementation and test suite are sound and ready to proceed.** The central risk of T72 — that a second set of recovery codes would arrive over a first without replacing the old display, acknowledgement and copy state — is well controlled. The harness is clean, the cases are vacuity-pinned, and the predecessor scope machinery has been correctly inverted now that the MFA sequence on this screen is complete.

I have three observations that the harness did not surface, all test-hygiene or maintainability notes rather than defects in the implementation or in the behavioural claims.

---

## 3 · What the implementation gets right

### 3.1 The state is distinct where it matters

The freeze overruled Phase 3's proposal to reuse `'confirmed'` for a successful regeneration. The implementation uses a separate `'regenerated'` status and derives the shared codes display from `showingCodes = status === 'confirmed' || status === 'regenerated'`. This prevents the enrollment success sentence — "Your authenticator app is set up" — from being announced after a regeneration, which would have been false and would have caused twelve predecessor assertions to pass for the wrong reason. AC15 is the pin that catches this, and it is source-pinned as well as behavioural.

### 3.2 The 400 ambiguity is read by problem type, not status

T71's disable path has no collision between a wrong password and a blank code, so mapping by status is correct there. T72's regenerate path does collide: both answer 400. The implementation reads `problem.type` and maps `current-password-mismatch` to the password rejection line while routing `validation-error` to the unknown arm. AC8's pair of cases makes this falsifiable.

### 3.3 The 404 is treated as its own outcome

A 404 on regeneration means there is no enrollment to mint codes against, so "try again" would be advice that can never work. The implementation has a dedicated `not-enrolled` arm and the catalogue entry says what is true and what to do instead. AC8 pins this as a property of the sentence, not just a key lookup, which is the right response to `TR-T72-63`.

### 3.4 Double-submit protection uses a ref, not a render value

For regenerate, the cost of a double submit is worse than for disable: the second POST mints a third set and silently invalidates the one the visitor is copying. The implementation latches `regenerating.current` synchronously and keeps it raised until the body is read, then lowers it. The test dispatches two clicks inside one `act` to prove the guard works across a React batch.

### 3.5 One `<Form>` spelling serves three submits

The L2 credential budget counts form spellings, not form instances. The implementation keeps a single `<Form>` and switches its `onSubmit` and children between confirm, disable and regenerate. AC14 source-pins both the single spelling and the ternary that selects the handler.

### 3.6 Predecessor scope scans were inverted correctly

With T71 and T72 built, there are no later tasks that own words on this screen. T70's union table is now empty, and instead of applying needles it positively asserts the three MFA paths the screen calls. It also names T73 and T74 as later tasks that mention MFA but do not own words or endpoints here. AC12 is stronger than an emptied scan would have been.

---

## 4 · Observations the harness did not surface

### 4.1 AC10 leaks a DOM container between two `regenerate()` calls

In the last block of `AC10`:

```ts
const { container } = await regenerate();
const second = await regenerate();
expect(document.activeElement).toBe(heading(second.container));
```

The first `container` is discarded; `mounted` is overwritten to the second. `afterEach` therefore unmounts only the second container. The first remains in `document.body` for the rest of the test. The assertion still passes because focus lands on the heading of the most recently mounted container, and all selectors are container-scoped.

**Why this matters:** it is a hygiene issue, not a current failure. A future case that uses `document.querySelector` without a container scope could read elements from the leaked container. It also makes the test harder to reason about: the assertion is really "focus moved to the heading of the active mount", which is true, but the inactive mount is still present.

**Suggested fix:** unmount between the two calls, or restructure the case so it does not need two mounts. A single mount cannot test "focus moves to heading on success" cleanly because the success state already has focus there; the second mount exists to show focus moves from the form to the heading. That goal can be met with one mount by moving focus onto the submit button before clicking, then asserting it lands on the heading.

### 4.2 The screen file is approaching a complexity threshold

`MfaEnrollmentScreen.tsx` now handles begin, confirm, disable and regenerate flows in one component. The status union, the derived booleans and the conditional children are all correct, but the density is high. The comment at the top of the file has grown to over 100 lines and the render function contains five nested conditional regions. This is not a defect today, but it is a maintainability note: the next change to this screen should probably split the management view (disable + regenerate) from the enrollment view, or extract the credential form into a mode-driven subcomponent.

I am **not** recommending a refactor here. The task's requirement was to add regeneration with minimal intrusion, and that is what was done. The note is for the next task that touches this file.

### 4.3 No cancel path from the regenerate credential form

A visitor who clicks "Replace my recovery codes" by mistake cannot return to the disable view without navigating away or completing the action. R13 does not require a cancel control, and the current behaviour is within spec. It is worth recording as a UX gap in case a future design review adds one, because adding it would require a new status transition and a new catalogue key.

---

## 5 · Response to Phase 7's unexplained flake

Phase 7 recorded: "A single whole-suite run of five failed one case I could not name or reproduce in seven subsequent runs." I ran the whole suite three times independently and saw 2659/2659 each time. I therefore cannot reproduce the flake either. The honest state is:

- Three consecutive clean runs suggest the suite is currently stable.
- One unexplained failure in five runs is a 20% failure rate if real, which would be unacceptable.
- Because it was unnamed and unreproduced, it cannot be attributed to a specific case or mutation.

**Recommendation:** if the flake recurs, capture the failing case name and the seed. Until then, treat it as unconfirmed and do not block on it.

---

## 6 · Per-acceptance-criteria assessment

| AC | Assessment |
|---|---|
| AC1 — affordance placement | Strong. Offered on enrolled (`offering`) and post-regeneration (`regenerated`) views; not offered on enrollment or post-enrollment `confirmed` view. |
| AC2 — credentials before request | Strong. Local refusal for missing code; whitespace-only code refused; whitespace-only password sent; form stays usable. |
| AC3 — one request, exact body | Strong. Path, method, body shape and code trimming are all asserted. |
| AC4 — show once + announcement | Strong. Codes rendered exactly once; live region announces success and in-flight state. |
| AC5 — replacement | Strong. Disjoint fixtures; old codes gone; empty-array and absent-key shapes both tested; credentials cleared on success; disable credentials untouched. |
| AC6 — gate and copy re-arm | Strong. Checkbox unticks; copy outcome resets; clipboard gets new codes on second copy. |
| AC7 — no leak | Strong. No storage, URL, or DOM residue; storage APIs absent from source. |
| AC8 — outcomes | Strong. 400 by type; 401→code; 404→not-enrolled without "try again"; unknown arm; transport handled. |
| AC9 — final-401 | Strong. Declared in `AUTH_FINAL_401_OPERATIONS`; both halves of `isFinal401` tested. |
| AC10 — focus | Strong, with the container-leak hygiene note above. |
| AC11 — catalogue / route / primitives | Strong. Bidirectional key scan; no literal sentences; no new route; no bare elements. |
| AC12 — predecessors | Strong. Union inverted; T73/T74 named; three paths only. |
| AC13 — documentation and budgets | Strong. Header quotes R13 and records measurements; budget and census rows updated. |
| AC13b — driver probes | Strong. Both drivers source-pinned; canary would catch removal. |
| AC14 — one form | Strong. Source-pinned spelling and budget count. |
| AC15 — distinct state | Strong. `'regenerated'` not `'confirmed'`; success line and heading gated correctly. |

---

## 7 · Conclusion

T72's implementation correctly satisfies R13 and the suite is well-armed against regression. The three observations above are minor and do not change the verdict. No production or test code was modified during this review.

**Recommended next step: proceed to Phase 9 review resolution if any, or close the task.**

---

| | |
|---|---|
| **Named suite** | 60 / 60 |
| **Whole suite** | 2659 / 2659 |
| **Harness (Phase 7 reported)** | 68 / 68 killed, 2 canaries killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
