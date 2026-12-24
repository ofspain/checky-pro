<!-- MODEL: Claude Opus 5.5 — Phase 12 (Specification Verification). -->

# frontend · T137 · Phase 12 — Specification Verification

## 1 · Kimi's Phase 11, checked

The verdict, **approve**, is agreed. Its minor note 2, "the quick run suggests a cached Vite build", repeats 08 §6.1, which
was **measured and closed** in 09: a fresh build into a new empty directory takes 1.21 s. Note 1 (names the pattern
misses) is the accepted limit from 09. The named suite re-run at this phase: **45/45**.

## 2 · Against the specification

| Requirement | Evidence | Verdict |
|---|---|---|
| **T137** "no secret or non-public key is in the production bundle" | a fresh production build scanned: no key outside §4c, no secret shape, none of the 19 scanned real values | **met** |
| **R58**, key half | T13's allowlist cases, parsed from §4c, set equality | **met** |
| **R58**, value half | the real values are now **derived** from tracked configuration (20; 1 public, excluded by name), not recited (1). A planted derived-only value in `main.tsx` is caught (07 row 13) | **met**, and for values T13 could not see |
| **L10** | the mechanism closure (envPrefix, no `define`, no `.env`, no `import.meta.env.`, no sourcemap) unchanged and green | **met** |
| **`bundleContainsNoSecretEnvKeys`** | 45/45; harness 13/13; whole suite 4093/4093 at Phase 7 | **met** |

## 3 · Verdict

**PASS.** OQ-T137-1 (a) and OQ-T137-2 (a) were frozen on the default. No follow-up.
