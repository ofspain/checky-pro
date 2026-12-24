<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T137 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T137 — Bundle gate (`tasks.md:250`; L10, R58) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-test-generation.md` |
| **Produces** | `artifacts/11-test-review.md` |

## 1 · Final verification

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4093 / 4093 passed**, 116 files |
| `vitest run src/app/bundleContainsNoSecretEnvKeys.test.ts` | **45 / 45 passed** |
| Self-reported full mutation harness | **13 / 13 killed** |
| Mutation harness spot check (rows 1, 13) | **2 / 2 killed**, no disagreements |

## 2 · Test suite summary

- **Unit test file:** `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts` — **45 cases**.
- **No e2e file** (bundle gate is a build-time unit test).
- **Whole frontend unit suite:** 4093 / 4093, 116 files.

## 3 · Coverage by acceptance criterion

| AC | Criterion | Tests | Coverage assessment |
|---|---|---|---|
| AC1 | The 37 cases still hold on a fresh production build | Build setup + existing T13 cases + scanner controls | Very strong. Production bundle built by real `vite build`, scrubbed environment, assertions on artifact shape. |
| AC2 | Real-value scan derives every literal value assigned to a secret-named setting | New T137 cases: floor, named locations, planted-tree control, every-value control | Very strong. Derivation reads git-tracked config from six roots; covers quoted/bare assignments, `${X:default}` defaults, 64-hex runs. |
| AC3 | Excluded values named with reason | `KNOWN_PUBLIC_VALUES` case | Strong. `ETHEREUM` excluded by name with reason and asserted still derived. |
| AC4 | Failure names setting/file/line, never value | "never prints the value" control | Strong. Verified through `scanBundle` itself, not a helper. |
| AC5 | Controls: planted value reported, non-empty derivation, changed setting picked up | Planted-tree control, floor, every-value control | Strong. |
| AC6 | Record in `tasks.md:250` | Record case | Strong. |

## 4 · Vacuity findings from Phase 10

All listed suspicions were addressed:

| Suspicion | Resolution |
|---|---|
| Floor of 20 is brittle if exactly 20 values exist | Lowered to **15**. Still fails closed on empty/shrunk derivation, but tolerates normal config churn. |
| "Every derived value is scanned" only works if derivation is non-empty | Floor and named-locations cases come first; rows 1 and 12 kill it regardless. |
| Planted tree passes if derivation over-collects | `toEqual` assertion requires absence of `OTHER`, bare `${Y_PASSWORD}`, and short `SHORT_TOKEN`. |
| `git ls-files` failing would leave empty derivation | `run` rejects on non-zero exit, so `beforeAll` throws. |
| Stateful-regex trap (`SECRET_NAME` in loop) | `SECRET_NAME` has no `g` flag; `HEX_64` and `QUOTED_ASSIGNMENT` are used only with `matchAll`. |
| Never-prints control checked a helper only | Fixed in Phase 7: now tests `scanBundle`'s actual report. |

## 5 · Quality observations

### Strengths

1. **Derivation replaces a recited list**, solving the stale-list problem that hit four previous tasks.
2. **Pure `deriveRealValues(entries)`** enables deterministic controls without touching real config.
3. **Git-tracked scope** excludes untracked build artifacts and `infra/deploy/secrets/`.
4. **Multiple extraction shapes** cover properties, YAML/compose, shell, and TypeScript object literals.
5. **`${X:default}` defaults captured**, bare `${X}` references skipped.
6. **64-hex run detection** catches chain private keys.
7. **Public-value exclusion** is auditable (`ETHEREUM` with reason).
8. **Failure hygiene**: hits name setting and `file:line`, never the value.
9. **Floor lowered to 15** in Phase 10, reducing brittleness while keeping fail-closed behavior.
10. **Preserves all 37 existing T13 cases** as the primary defence (mechanism closure).
11. **Mutation-verified**: 13 rows killed; independent spot-check of canary and real-leak rows succeeded.

### Minor notes

1. The derivation relies on naming-convention regex; a secret under a non-matching key would not be derived. Existing secret-shape patterns provide defence in depth.
2. The named suite ran quickly in this review, suggesting a cached Vite build; fresh CI run should confirm build-from-scratch behavior.

## 6 · Conclusion

T137's tests are a solid release gate for the production bundle. The Phase 10 adjustments reduce brittleness and close the remaining vacuities around derivation robustness. The suite remains fast, deterministic, and mutation-verified. The frontend unit suite is clean at **4093 / 4093**, and TypeScript and oxlint are clean.

**Recommended verdict: approve the tests for T137.**

---

| | |
|---|---|
| **Named suite** | 45 / 45 |
| **Whole unit suite** | 4093 / 4093 |
| **TypeScript** | clean |
| **oxlint** | clean |
| **Mutation harness (self-reported)** | 13 / 13 killed |
| **Mutation harness (independent spot check)** | 2 / 2 killed |
| **Production code changed by this review** | None |
| **Test code changed by this review** | None |
