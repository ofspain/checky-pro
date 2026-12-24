<!-- MODEL: Kimi 2.7 — Phase 8 (Independent Review). -->

# frontend · T137 · Phase 8 — Independent Review

| | |
|---|---|
| **Task** | T137 — Bundle gate (`tasks.md:250`; L10, R58) |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/07-self-review.md`, `artifacts/06-implementation-notes.md`, `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/08-independent-review.md` |

## 1 · Verification performed

| Command | Result |
|---|---|
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **clean** |
| `vitest run` (whole frontend unit suite) | **4093 / 4093 passed**, 116 files |
| `vitest run src/app/bundleContainsNoSecretEnvKeys.test.ts` | **45 / 45 passed** |
| Mutation harness spot check (`HARNESS_ROWS=1`) | canary killed, disagreements none |
| Mutation harness spot check (`HARNESS_ROWS=13`) | real-leak row killed, disagreements none |
| Self-reported full mutation harness | **13 / 13 killed**, no survivors, no broken |

## 2 · What the implementation does

T137 replaces the stale, hand-maintained `REAL_PLATFORM_VALUES` list in `bundleContainsNoSecretEnvKeys.test.ts` with a derivation that reads the repository's own git-tracked configuration at test time. The bundle is already clean; the instrument is what had drifted. The change is confined to the test file.

### Production changes

- **None.** The production bundle was already clean.

### Test changes

- **Modified:** `frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts` (37 → 45 cases).
- **Added:**
  - `deriveRealValues(entries)` — pure derivation from `{ path, text }` entries.
  - `repositoryRealValues()` — reads `git ls-files` under `infra/local`, the four services' `src/main/resources`, and `frontend/e2e`; skips binary files; never reads `infra/deploy/`.
  - `KNOWN_PUBLIC_VALUES` — today only `ETHEREUM`, excluded by name with reason.
  - New cases: floor of 20, named-location checks, public-value exclusion check, no `infra/deploy/` read, planted-tree control, every-derived-value control, hit-does-not-print-value control, and the `tasks.md` record.

## 3 · Test manifest

The suite remains the 37-case T13 bundle gate plus 8 new T137 cases:

| Block | Cases | Purpose |
|---|---|---|
| Artifact / build setup | 4 | Confirms production build, no VITE_ env, no sourcemap, whole tree scanned. |
| Negative control (scanner) | 9 | Proves `scanBundle` reports env keys, `process.env`, secret shapes, derived real values, platform URLs, sourcemap-body secrets, binary secrets, and refuses an empty tree. |
| Positive control (inlining) | 2 | Proves Vite inlines the value, not the key, and that the scanner catches it. |
| Environment keys / allowlist | 8 | R58 key half: no key outside §4c, allowlist parsed from spec, set equality. |
| Real-value derivation (T137) | 8 | Floor, named locations, public exclusion, no deploy read, planted-tree, every-value scanned, no value printed, record. |
| Inlining mechanisms closed | 5 | `envPrefix`, no `define`, no `.env`, no `import.meta.env.`, no sourcemap. |
| Absolute URLs / platform hosts | 4 | Set equality on known URLs; no platform host. |

**Total: 45 cases.**

## 4 · Code-review findings

### 4.1 · Derivation is pure and testable

`deriveRealValues(entries)` takes plain `{ path, text }` objects, so the same function is used for the live repository scan and for the planted-tree control. This is clean and avoids needing to edit real config files for controls.

### 4.2 · Git-tracked scope correctly excludes untracked build output

By using `git ls-files`, the derivation naturally excludes untracked artifacts like `chain/out/MockUSDC.json` (which contains bytecode hex runs) while including tracked source. It also never reads `infra/deploy/secrets/`, satisfying the scope rule.

### 4.3 · Two extraction shapes cover the actual config formats

The implementation recognizes:
- **Quoted assignments anywhere on a line:** `password: '...'` inside object literals (the e2e case).
- **Bare assignments at line start:** `KEY=value` in properties/shell/compose, `key: value` in YAML.
- **`${X:default}` default values** are captured; bare `${X}` references are skipped.
- **64-hex runs** catch anvil private keys and similar.

### 4.4 · Public-value exclusion is auditable

`KNOWN_PUBLIC_VALUES` mirrors the existing `KNOWN_ABSOLUTE_URLS` pattern: each excluded value must still be derived, and the test asserts it is. Today only `ETHEREUM` is excluded, with a clear reason.

### 4.5 · Failure hygiene is correct

A hit reports the setting name and source `file:line`, never the value. The independent spot-check of row 13 confirms that when the e2e password is planted in `main.tsx`, the scanner reports it without printing the password in the failure message.

### 4.6 · Mutation harness is sound

Spot-checking the canary (row 1) and the real-leak row (row 13) both reproduced the self-reported `KILLED/own` verdicts. The canary killed 7 cases, proving the instrument is not inert. The real-leak row was caught by the real-value half of the scanner and by the existing "contains no secret-shaped value and no real platform value" assertion.

### 4.7 · Phase 7 corrected a measuring defect

Row 10 originally killed, but not by the intended "a hit never prints the value" case, because that case only tested the `realHit` helper rather than `scanBundle`'s actual report. It was rewritten to plant the value in a temp tree and read `scanBundle`'s output. This correction is reflected in the current file.

## 5 · Strengths

1. **Solves the stale-list problem** by deriving values from the repository at test time.
2. **Pure derivation function** enables deterministic controls without editing real files.
3. **Git-tracked scope** excludes untracked build artifacts and `infra/deploy/secrets/`.
4. **Covers multiple config formats** with two assignment shapes and 64-hex runs.
5. **Public-value exclusions are auditable** and must still be derived.
6. **Failure messages never print the value**.
7. **Preserves all 37 existing T13 mechanism-closure cases**.
8. **Mutation-verified**: 13 rows, all killed; independent spot-check of rows 1 and 13 succeeded.
9. **Fast enough**: named suite passes in ~1–2 s on a cached build; whole suite in ~11 s.
10. **No production code changed**.

## 6 · Notes and limitations

1. The named suite's runtime in this review (~1.3 s) suggests Vite's build may have been cached from an earlier run; the assertions about the artifact still passed. A fresh CI run should confirm the build-from-scratch timing.
2. The derivation relies on naming conventions (`SECRET_NAME` regex). A secret assigned to a non-matching key would not be derived. The existing secret-shape patterns and mechanism-closure cases provide defence in depth.
3. The 8-character floor means very short local placeholders (e.g., `test`) are not scanned, which is intentional but should be monitored.

## 7 · Conclusion

T137 correctly upgrades the bundle gate from a recited list to a derived, maintainable real-value scan. The test file is the only file changed; no production code was modified. The derivation is pure, the exclusions are auditable, and the failure messages are safe. The frontend unit suite passes at **4093 / 4093**, and the mutation harness confirms the new instrument is not inert.

**Recommended verdict: accept the implementation.**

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
