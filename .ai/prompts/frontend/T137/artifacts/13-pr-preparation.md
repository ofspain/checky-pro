<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T137 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T137): the bundle gate derives the platform's real secret values from the repository instead of reciting one
```

## Commit message

```
Release gate for R58/L10. Today's production bundle holds no secret and no
non-public key. The real-value scan knew one value, recited in October, while
the repository held about 27; it now derives them at test time from the
git-tracked configuration, and reports a hit by setting and file:line, never
by value. Test-only change; no production file touched.
```

## Files

`frontend/src/app/bundleContainsNoSecretEnvKeys.test.ts` (37 → 45 cases).

## Verification

| | |
|---|---|
| Named suite | **45/45** |
| Whole frontend suite | **4093/4093** |
| Mutation harness | **13/13** killed |
| `tsc`, `oxlint` | clean |
