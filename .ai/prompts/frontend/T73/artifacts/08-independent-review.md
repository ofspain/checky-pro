<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T73 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Independent verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` | **16 / 16 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2675 / 2675 passed**, 58 files |
| `git diff --stat HEAD -- frontend/src ':!*.test.tsx'` | **empty** (no production file changed) |
| `python3 -I .ai/prompts/frontend/T73/artifacts/07-mutation-harness.py` | **21 / 21 killed**, 1 canary killed, **0 survivors**, **0 broken**, **0 disagreements** |

---

## 2 · Executive verdict

**The suite is well-designed and the implementation is sound.** T73 correctly treats its task as a negative proof: no production code changes, no special fixture, no privileged UI. The path from `/app/home` through the ordinary MFA wizard is walked once, and the surrounding scans prove the absence of roles, requirement language and bootstrap surfaces. The harness is clean and every case is measured.

I have two minor observations about scope and robustness, neither of which changes the verdict.

---

## 3 · What the suite gets right

### 3.1 It rejects the wrong framing early

Phase 1 imagined USER-only and MERCHANT/ADMIN token fixtures. Phase 2 measured that the SPA never decodes the access token, reads the ID token only for `nonce`, and has no roles field in `AccountResponse`. The suite therefore uses a single opaque token and proves the negative in source, not by comparing renders that cannot differ.

### 3.2 AC1 walks the whole path with driver probes

`walkThePath` asserts every step before any case uses it: home rendered, no request left home, the wizard rendered, the URI appeared, the code field existed, the codes appeared, the acknowledgement released the account link. This prevents AC3's negative scans from passing over a screen that never reached the step it claims to scan.

### 3.3 AC2's import-graph scan has the right cut

The graph follows relative imports from the four path files but stops expansion at `app/routes.tsx`. That is the correct scope: the route table is scanned for role gates, but expanding it would pull in the whole application (54 modules, per the header), including legitimate future role reads in R27's admin area. The cut-honesty case proves the scanner can detect a component imported from the route table, so the cut is not assumed.

### 3.4 AC3 probes both rendered views and catalogue values

The requirement and role regexes are proven against synthetic sentences (including plurals, which the first draft missed) and against neutral sentences before being applied to the four views and every `mfa.*` catalogue value. Comments are stripped from source scans, so `MfaEnrollmentScreen.tsx`'s L5 header cannot trip or satisfy them.

### 3.5 AC4 and AC5 keep the bookkeeping honest

AC4 proves there is no bootstrap-named route and that `MFA_PATH` is the only MFA route behind the session gate. AC5 proves the screen still names exactly three MFA endpoints and that T70's judgement of T73 is still recorded. Both stop the task from silently growing a new surface.

---

## 4 · Observations the self-review did not surface

### 4.1 AC1 does not exercise the post-acknowledgement navigation

The suite asserts the account link appears but does not click it or assert its destination. That is a deliberate boundary: the link's behaviour is T70/T68's concern, and T73's claim is only that the gate releases. I note it here because a reader might expect an end-to-end click; the omission is correct given the cited ownership.

### 4.2 The route-table cut depends on the all-caps convention

The cut-honesty case checks that every name imported from `app/routes` matches `/^[A-Z][A-Z0-9_]*$/`. This is a good proxy for constants, but it is a convention rather than a type-system guarantee. If a future developer exports a component in `PascalCase` from `routes.tsx` and the path imports it, the case will catch it. That is the intended guard, and it is source-pinned.

### 4.3 The import-graph extractor handles only static relative imports

The `importSpecifiers` regex covers `from './x'` and `import './x'` forms. The path files use only static imports, so this is sufficient today. If the codebase later adds a dynamic import on the path, the graph scanner would need a second extractor. This is a maintainability note, not a current defect.

---

## 5 · Response to the harness broken row

Phase 7 reports that `TR-T73-12` was initially **BROKEN** because it added `MFA_PATH` to `PUBLIC_ROUTE_PATHS`, but `MFA_PATH` is declared after that list in `routes.tsx`, throwing in the temporal dead zone. The row was repaired to use the literal `'account/mfa'`, re-run, and killed. This is the right handling: a broken row is worse than a survivor because it can hide behind a misleading verdict. The final harness state is 21/21 killed with no broken rows.

---

## 6 · Per-acceptance-criteria assessment

| AC | Assessment |
|---|---|
| AC1 — path completes | Strong. Full walk from home to acknowledged codes; exactly two requests; bearer is opaque token; no role/factor in URL or body. |
| AC2 — no role/factor reaches path | Strong. Recursive import graph with route-table cut; needle sentinels; graph probe. |
| AC3 — no enrollment hint | Strong. Requirement and role regexes with sentinels; four views scanned; all `mfa.*` values scanned. |
| AC4 — no bootstrap UI | Strong. No bootstrap-named route; one MFA route; behind session gate. |
| AC5 — bookkeeping | Strong. Three endpoints only; T70 judgement preserved; task name pinned in spec. |

---

## 7 · Conclusion

T73's suite is a clean negative proof that satisfies R10 and L5 without touching production code. The scanning strategy is scoped correctly, every negative is probed, and the harness is clean. The two observations above are minor and do not change the verdict. No production or test code was modified during this review.

**Recommended next step: proceed to Phase 9 review resolution if any, or close the task.**

---

| | |
|---|---|
| **Named suite** | 16 / 16 |
| **Whole suite** | 2675 / 2675 |
| **Harness (Phase 7 reported)** | 21 / 21 killed, canary killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
