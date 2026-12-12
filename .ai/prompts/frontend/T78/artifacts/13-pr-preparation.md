<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T78 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T78 — List never shows a secret (R25) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T78): no secret anywhere in the API-key list (R25)
```

## Commit message

```
A key is <prefix>.<secret>, and the prefix is listed. The list now shows
a prefix only up to its first dot, so a backend that wrongly sent the
whole credential in `prefix` would show only the public handle;
well-formed prefixes have no dot and are unchanged.

Seven cases in the shared suite, every needle the SECRET HALF: absent
after create-and-dismiss, present exactly once (the key view) while
shown, absent for extras of any name or shape, for a create response
returned to the list read, and from storage, URL, router state and
every console method.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/api-keys/ApiKeysScreen.tsx` | `prefixForDisplay`, used for the one prefix render |
| `frontend/src/features/api-keys/apiKeyListShowsOnlyContractFieldsAndNeverSecrets.test.tsx` | a T78 `describe`, 7 cases; two T77 helpers hoisted unchanged; `arrive()` records the router |

## Testing performed

| | |
|---|---|
| Named suite | **26 / 26** (T77 19 + T78 7) |
| Whole suite | **2759 / 2759**, 62 files |
| `tsc` / `oxlint` | 0 / 0 |
| Harness | 15 regressions, **15 / 15 killed, all own**, canary live |

## Open, carried

`OQ-T78-2` (flake, first whole run after a harness run) · `design.md:131` · `OQ-T74-4`, `OQ-T74-5`, `OQ-T75-3`,
`OQ-T76-1`, `OQ-T76-3`.

## Next

**T79 — Revoke needs confirmation** (`tasks.md:148`, R26).
