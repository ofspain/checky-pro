<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T73 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` | **17 / 17 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2676 / 2676 passed**, 58 files |
| `python3 -I .ai/prompts/frontend/T73/artifacts/07-mutation-harness.py` | **24 / 24 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite result matches the Phase 10 claim exactly.

---

## 2 · What Phase 10 changed

Phase 10 added **one behavioural case** and **three regression rows** to close a gap left by Phase 7's all-caps convention.

### 2.1 The route-table cut honesty gap

The original cut-honesty case asserted that every name imported from `app/routes` matches `/^[A-Z][A-Z0-9_]*$/`. The Phase 8 independent review noted this is a convention, not a guarantee: `export const REQUIRE_ROLE = RequireRole;` would pass while re-exporting code the graph never expands.

**Fix:** A new case verifies that each imported name is declared in `routes.tsx` as either a string literal or an `as const` array of string literals/path constants. The helper `plainRouteConstant` returns the declaration value, or `null` if the declaration is anything else (a component, a function call, etc.).

### 2.2 New test case

| Case | AC | What it proves |
|---|---|---|
| `takes only plain strings from the route table, so the cut hides no code behind a name` | AC2 | Every name the path imports from `routes.tsx` is declared as a string or a list of path constants; nothing executable is smuggled through an all-caps name. |

### 2.3 New rows

| Row | Why |
|---|---|
| `TR-T73-24` | Reverts the plain-string check to the all-caps-only check, so the convention-without-value gap survives. |
| `TR-T73-25` | Narrows the route-import reader so it sees only the wizard's import; killed by the all-caps case's own probe, whose sample specifier is `'../app/routes'`. This pins the reader's second role. |
| `TR-T73-PH10` | Targets the new case directly (details per harness). |

## 3 · The test manifest

The named suite contains **17 vitest tests** across **5 ACs**:

| AC | Tests | Coverage quality |
|---|---|---|
| Fixture guard | 1 | URI shape, secret length, issuer, code length, opaque token |
| AC1 | 3 | Path completes; exactly two requests in order; bearer only, no role/factor in URL/body |
| AC2 | 5 | Graph holds roots/token holder/route table; all-caps cut; plain-string cut; needle sentinels; negative scan over graph |
| AC3 | 3 | Requirement/role sentinel probes; four rendered views scanned; all `mfa.*` values scanned |
| AC4 | 3 | Bootstrap sentinel; no bootstrap route; one MFA route behind gate |
| AC5 | 2 | Three MFA endpoints only; T70 judgement preserved and spec-cited |

## 4 · Harness review

### 4.1 All 24 regressions killed

Phase 10's run is clean. Row families:

- **AC1 driver and requests (1, 3, 4, 15, 16):** the path renders, sends exactly begin + confirm, bearer is opaque, no role/factor parameter.
- **AC2 graph and cut (2, 5, 17, 18, 19, 24, 25):** no role/factor reads, route table scanned but not expanded unless it exports code, needles stay sharp, route imports are plain strings.
- **AC3 hints (6, 7, 8, 9, 20):** no requirement or role words in rendered views or `mfa.*` values.
- **AC4 route set (10, 11, 12, 21):** no bootstrap route, one MFA route, wizard stays behind gate.
- **AC5 bookkeeping (13, 14):** three MFA endpoints, T70 judgement preserved.
- **Fixture (22):** begin fixture matches measured shape.

### 4.2 Every row is killed by this suite

Every regression is killed by T73's own suite. The per-case audit shows **17 / 17** cases kill at least one row.

### 4.3 The canary is live

`TR-T73-1` makes begin go to a non-existent path; it is killed by AC1's driver probes. A surviving canary would mean every negative claim in the file is free.

## 5 · Notable test-design strengths

### 5.1 The route-table cut is now pinned in two directions

The all-caps case catches non-constant imports. The plain-string case catches all-caps names that hide components or function calls. Together they make the frozen-D1 cut honest.

### 5.2 The reader is probed before it is trusted

`namesFromRoutes` and `plainRouteConstant` are both tested against synthetic inputs that include the failure modes they must catch. This is the same pattern T72's needle parser used.

### 5.3 Sentinels cover both plural and singular forms

The role regex was extended to catch plurals after Phase 6 found the gap. The sentinel case verifies `merchants`, `admins`, `administrators`, `privileges` and `roles`.

## 6 · Conclusion

T73's suite is rigorous and now audited to the point where every case can fail for the reason it states. The privileged bootstrap path is proven to be the ordinary USER-level wizard, with no role gate, no enrollment hint and no separate UI. The Phase 10 addition closes the last convention-based gap in the route-table cut.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 17 / 17 |
| **Whole suite** | 2676 / 2676 |
| **Harness (Phase 10 reported)** | 24 / 24 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
