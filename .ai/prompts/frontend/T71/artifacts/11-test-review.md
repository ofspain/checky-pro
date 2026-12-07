<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T71 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T71 — Disable needs password and code |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | **53 / 53 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2599 / 2599 passed**, 56 files |
| `python3 -I .ai/prompts/frontend/T71/artifacts/07-mutation-harness.py` | **52 / 52 regressions killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 10 claim exactly.

---

## 1 · What Phase 10 changed

Phase 10 added **no new tests**. It made **three existing claims able to fail** and added **three regression rows** to make them falsifiable.

### 1.1 AC8's `tabindex` assertion

| Before | After |
|---|---|
| `expect(control.getAttribute('tabindex')).not.toBe('-1')` | `expect(control.getAttribute('tabindex')).toBeNull()` |

**Why:** a fresh `<input>` returns `null` for `getAttribute('tabindex')`; the design system sets no explicit value. The old assertion compared against a value that never appears, so it could not fail. The new assertion states the real fact: the attribute is absent, keeping the control in document tab order. `TR-T71-52` makes this falsifiable by adding an explicit `tabIndex`.

### 1.2 AC11's nine `.not.toContain` assertions

| Before | After |
|---|---|
| Nine negatives across three predecessor suites, with no probe that the files were read | Same nine negatives, preceded by a probe that the read succeeded and the files contain the expected structure |

**Why:** nine negatives over an empty string all pass. The predecessor scans are the only thing standing between this task and a sibling suite that contradicts it, so the read must be probed first.

### 1.3 The L2-header documentation pin

| Before | After |
|---|---|
| Read the header through `stripComments` | Read the raw header for documentation assertions; use `stripComments` only for the code row |

**Why:** the sentence under examination lives in a block comment. `stripComments` removed the very text the pin was checking, and `R12`/`R16` also appeared in the rows' `why` strings, so those assertions passed for the wrong reason. `TR-T71-53` restores the false sentence and survives the stripped version, proving the corrected pin can fail.

## 2 · Rows added

| Row | Why |
|---|---|
| `TR-T71-51` | Adds a `disable` route to the real route table. AC10's `routes.tsx` scan was a real claim that had never been made to fail. |
| `TR-T71-52` | Adds an explicit `tabIndex` to the primitive's input, making the corrected AC8 claim falsifiable. |
| `TR-T71-53` | Restores the false L2 header sentence. The row that proves the documentation pin can fail. |

## 3 · The test manifest

The named suite contains **53 vitest tests** across **14 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | 409 problem type pinned to measured shape |
| AC1 | 4 | Disable form on 409; no setup material; enrollment on 201; begin failure on other |
| AC2 | 6 | No request without both credentials; whitespace-only code refused; whitespace password sent; code trimmed; form usable after refusal |
| AC3 | 2 | One DELETE with exact body; double-submit refused |
| AC4 | 3 | Success in live region and form gone; success line says what changes next time; in-flight state |
| AC5 | 6 | Wrong password on 400; wrong code on 401; unknown arm on 404/500/transport failure; fields kept for retry |
| AC6 | 5 | No storage writes; no values in DOM after success; credentials cleared on success (source pin); no values in URL; no storage API names |
| AC7 | 3 | Operation declared final-401; no renewal on credential 401; renewal on expired-token 401 |
| AC8 | 5 | Focus to heading on view switch; focus to refused field; focus to password on incomplete; `aria-invalid` on refused field only; keyboard reachable |
| AC9/AC10 | 4 | Catalogue keys used and declared; no screen-carried copy; no new route; generated client only |
| AC11 | 4 | Predecessors no longer forbid T71 words; T70 union updated; predecessors still forbid T72; screen does not reach T72 |
| AC12/AC13 | 3 | R12 quoted; limits recorded; fixture shape corrected in T68/T70; driver guards source-pinned |
| AC14 | 3 | One `<Form>` spelling; budget permits one form; reason no longer false; design-system primitives only |

## 4 · Harness review

### 4.1 All 52 regressions killed

The harness is clean. Key row families:

- **Completeness (1–5):** incomplete forms do not send.
- **Probe correctness (6–8, 44):** 409→disable, 201→enroll, other→failure.
- **Single request (9–11):** ref guard prevents double submit.
- **Body shape (12–13):** credentials not swapped, no extra field.
- **Outcome reporting (14–18):** 400→password, 401→code, other→unknown, transport not success.
- **Credential lifecycle (19–20, 46):** cleared on success, not on failure, not persisted.
- **Focus and ARIA (21–27, 52):** correct focus, invalid only on refused field, describedby wired.
- **Live region and copy (28–31, 45):** outcomes announced, heading and submit labels correct.
- **Final 401 (33–34):** declaration and both `isFinal401` halves.
- **One form (35, 50):** single `<Form>` spelling and budget.
- **Predecessors (37–40, 49):** union updated, T72 still guarded, fixture corrected.
- **Instrument (41, 42, 43, 48, 51, 53):** driver guards, header limits, fixture, generated client, no new route, no false L2 sentence.

### 4.2 Every row is killed by this suite

The `inherited` column is empty. Every regression is killed by T71's own suite. This is the result of fixing `TR-T71-38`, which was originally killed only from outside because AC11 used a `toBeGreaterThan(0)` threshold.

### 4.3 The canary is live

`TR-T71-41` removes the driver's rendered assertions; it is killed by AC13's source pin. A surviving canary would mean every negative claim in the file is free.

## 5 · Notable test-design strengths

### 5.1 Documentation is pinned differently from code

Phase 10's sharpest lesson: a scan asserting what code **does** must strip comments; a scan asserting what documentation **says** must read them. The same suite now does both, deliberately and separately.

### 5.2 Negative assertions are backed by probes

AC11's nine `.not.toContain` assertions now have a probe that the files were read. AC8's `tabindex` assertion now checks the actual attribute value and has a row that falsifies it.

### 5.3 The L2 prose and row were corrected

Phase 9 updated the `loginChallenge...` header to distinguish interactive login (never), account creation (R1), and re-authentication of an already-authenticated account (R16, R12). The `MfaEnrollmentScreen.tsx` credential row now names both R11 clause 2 and R12. Phase 10 pinned this so it cannot rot silently.

### 5.4 The suite handles the 400/401 distinction

Unlike the confirm step, which deliberately collapses four failures into one line because the contract gives no `type`, T71's server was measured returning 400 for wrong password and 401 for wrong code. The suite preserves that distinction and focuses the correct field.

## 6 · Minor observations

### 6.1 Transport helper duplication remains

`FU-T43-2` is still open. T71 did not introduce it and should not fix it.

### 6.2 `confirm` still uses a render-value guard

T67's existing double-submit hole remains in `confirm`. T71 fixed it for `disable` but did not reach into the predecessor function. Noted as carried.

### 6.3 The status union is large

Eight values in the `status` union. It follows the file's existing flat pattern and works, but the route is accumulating modes.

## 7 · Conclusion

T71's suite is rigorous and now audited to the point where every case can fail for the reason it states. The task's central claim — that the client requires both credentials **before** calling the disable operation — is protected by multiple rows. The final-401 behaviour is declared and both halves are tested. The predecessor scope scans are consolidated and pinned. The L2 credential prose and row have been corrected and are now guarded against silent rot.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 53 / 53 |
| **Whole suite** | 2599 / 2599 |
| **Harness** | 52 / 52 killed, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
