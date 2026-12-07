<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T72 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | **60 / 60 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2659 / 2659 passed**, 57 files |
| `python3 -I .ai/prompts/frontend/T72/artifacts/07-mutation-harness.py` | **72 / 72 killed**, 2 canaries killed (`TR-T72-50`, `TR-T72-68`), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

Phase 10 added **no new behavioural tests**. It made **four existing claims able to fail** and added **three regression rows** (`TR-T72-70`, `-71`, `-72`) to make them falsifiable. The fourth fix came from Phase 9 and is included here for completeness.

### 2.1 AC12's needle parser stopped at the first `]`

| Before | After |
|---|---|
| `/for \(const forbidden of (\[[^\]]*\])/g` | `/^\s*for \(const forbidden of (\[[\s\S]*?\])(?:\s*as RegExp\[\])?\)\s*\{/gm` |

**Why:** the predecessor suites hold lists of regexes. Regexes spell `]` inside character classes such as `/\[^0-9\]/`. The old parser truncated T67's, T68's and T66's lists, so needles after a `]` were invisible. **Measured:** appending `/regenerate/i` after `/type="number"/` in T67 passed **107 / 107** across this suite and T67's own.

**Fix:** the parser reads to the `]) {` that closes the loop header, is anchored to the start of a line (so T70's string spelling of the loop header is not mistaken for a list), and is probed with a synthetic list before it is trusted.

### 2.2 AC12's per-suite "has a list" guard was satisfied by a string fragment

| Before | After |
|---|---|
| `expect(lists, …).not.toHaveLength(0)` per suite | A synthetic parser probe plus a count across all five suites `expect(scanned).toBeGreaterThan(4)` |

**Why:** T70 has no `for (const forbidden of` loop at all — its scope rule is the `LATER_TASKS` table. The old guard matched T70's string `'for (const forbidden of ['` and returned a fragment, so it passed for the wrong reason. The new count (measured: 4 + 2 + 6 + 0 + 1 = 13) proves real lists were found.

### 2.3 AC14's guard could not fire

| Before | After |
|---|---|
| `const row = budget.slice(budget.indexOf(...)); expect(row, …).not.toBe('');` | `const at = budget.indexOf(...); expect(at, …).toBeGreaterThan(-1);` |

**Why:** a missing row gives `indexOf` = `-1`, and `slice(-1)` returns the file's last character, never `''`. The next line's `/count: 1,/` still failed, but with the wrong message. The guard now asserts on the index.

### 2.4 AC10's success-focus tail was true before the click

| Before | After |
|---|---|
| Called `regenerate()` twice, leaking the first mount; assertion was true because opening the form already focused the heading | One mount; focus put on the submit control first; then submit and assert focus moved to the heading |

**Why:** deleting `'regenerated'` from the heading-focus effect passed all sixty cases. Neither `type()` nor `.click()` moves focus in jsdom, so the test now starts focus where a real click leaves it — on the submit button — and proves it moves to the heading after success. This also fixes the first-mount leak noted in Phase 8.

## 3 · Rows added

| Row | Why |
|---|---|
| `TR-T72-70` | Re-forbids `/regenerate/i` in T67 after a regex containing `]`. The row that found finding 1. |
| `TR-T72-71` | Reverts the parser to `[^\]]*`. The synthetic probe is what makes this falsifiable. |
| `TR-T72-72` | Drops the line anchor. T70's string spelling then becomes a "list". |

## 4 · The test manifest

The named suite contains **60 vitest tests** across **15 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | Problem types, disjointness, lengths, no challenge header |
| AC1 | 5 | Offered on enrolled view; not on enrollment; withdrawn when form open; not beside gate; empty-set case |
| AC2 | 6 | No request without both; whitespace code refused; whitespace password sent; form usable after refusal |
| AC3 | 3 | One POST, exact body, code trimmed, double-submit refused |
| AC4 | 3 | Ten codes once; success announced; in-flight announced |
| AC5 | 6 | New set replaces old; absent-key + empty-array shapes; action offered again; credentials cleared; disable credentials untouched |
| AC6 | 3 | Acknowledgement unticks; copy outcome resets; clipboard gets new codes |
| AC7 | 4 | No storage, URL, or DOM residue; storage APIs absent from source |
| AC8 | 8 | 400 by type; 401→code; 404 not-enrolled without "try again"; unknown; transport; values kept; retry works |
| AC9 | 3 | Final-401 declaration; no renewal on credential 401; renewal on expired-token 401 |
| AC10 | 4 | Heading + focus on open; password rejection focus/invalid; code rejection focus/invalid; failure wiring + success focus |
| AC11 | 3 | Regenerate keys bidirectional; no literal sentences; no route, primitives only |
| AC12 | 3 | Needles gone from five suites; T70 empty table reasoned; three MFA paths only |
| AC13 | 2 | Header quotes R13 and records measurements; budget + census rows updated |
| AC13b | 2 | Driver probes source-pinned |
| AC14 | 2 | One `<Form>` spelling; budget permits one form |
| AC15 | 3 | State distinct; no enrollment copy; no enrollment heading |

## 5 · Harness review

### 5.1 All 72 regressions killed

The harness is clean. The row families match the ACs:

- **Completeness (1–9):** incomplete forms do not send.
- **Probe correctness (10–12, 16–17):** correct path, method, body shape; affordance offered and withdrawn in the right states.
- **Single request (13–14):** ref guard prevents double submit and local-refusal wedge.
- **Replacement (18–24):** old codes gone; new codes rendered; gate and copy reset.
- **Credential lifecycle (25–27):** cleared on success, not on failure, not swapped with disable state.
- **Outcome reading (28–33):** 400 by type; 401→code; 404→not-enrolled; transport not success.
- **Copy and catalogue (34–37):** keys visible to scans; in-flight, success and not-enrolled lines present.
- **State distinction (38–43):** one `<Form>`; `showingCodes` correct; `'regenerated'` not `'confirmed'`.
- **Focus (44–46):** correct field focus; heading focused on form open.
- **Final 401 (47, 54):** declaration and both `isFinal401` halves.
- **Instruments and budgets (48–49, 55–63):** autofill pattern, census row, copy budget, route budget, scope scans, header documentation.
- **Canaries (50, 68):** driver probes and form-driver probes stripped; both killed.

### 5.2 Every row is killed by this suite

Every regression is killed by T72's own suite. There are no inherited kills, no survivors and no disagreements. This is the result of the Phase 10 parser fix: `TR-T72-70` now dies here instead of passing across two suites.

### 5.3 The canaries are live

- `TR-T72-50` removes `arriveEnrolled`'s rendered assertion. It is killed by AC13b's source pin.
- `TR-T72-68` removes `openRegenerateForm`'s field probes. It is killed by AC13b's source pin.

A surviving canary would mean negative claims in the file are satisfied by a screen that rendered nothing.

## 6 · Notable test-design strengths

### 6.1 The parser is probed before it is trusted

AC12's synthetic probe (`[/\[x\]/, /a[bc]d/, /regenerate/i]`) must come back whole. This is the right response to a parser defect: prove the instrument works before using its output.

### 6.2 The count guard replaces the per-suite guard

When one of five suites truthfully has no list, a per-suite guard is the wrong shape. The count across all suites is simpler and cannot be satisfied by a string fragment.

### 6.3 Focus assertions now start from realistic focus positions

AC10's success-focus tail puts focus on the submit control before clicking, because that is where a real click leaves it. This fixes both the vacuity hole (`TR-T72-69`) and the first-mount leak noted in Phase 8.

### 6.4 The 400 is read by problem type and pinned two ways

AC8 has one case that expects the password-rejection line and one case that expects it **not** to appear for the validation-error 400. The fixture collision is asserted in the fixture-guard case. This is stronger than a single positive assertion.

## 7 · Minor observations

### 7.1 Carried items remain open

- `FU-T43-2` (transport / `Request` shim duplication) — not T72's to fix.
- `FU-T71-1` (T71's own 404 says "try again") — noted in T72's catalogue as the opposite choice.
- T67's render-value guard in `confirm` — still present; T72 does not reach into it.

### 7.2 The screen file continues to grow

As noted in Phase 8, the component is dense. The test suite is now rigorous; future changes should consider extracting the management credential form.

## 8 · Conclusion

T72's suite is rigorous and now audited to the point where every case can fail for the reason it states. The task's central claim — that a new set of recovery codes replaces the old display, acknowledgement and copy state exactly once — is protected by multiple rows. The predecessor scope machinery has been correctly inverted. The parser and guard fixes in Phase 10 close the last instrument holes.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 60 / 60 |
| **Whole suite** | 2659 / 2659 |
| **Harness** | 72 / 72 killed, 2 canaries killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
