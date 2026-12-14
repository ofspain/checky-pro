<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T99 · Phase 13 — PR Preparation

| | |
|---|---|
| **Consumes** | `12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T99): the invoice amount travels wire to screen as a string (R31, L7)
```

## Commit message

```
Test-only. Amounts no Number can hold render digit for digit; spies see
no numeric conversion during a render; a source scan over every module
in src that names an amount finds none, with its reach pinned so later
amounts must join it; a JSON number on the wire is never shown. BigInt
is allowed, as agents.md says - and T98's scan, which banned it, is
corrected.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Testing performed

Named **26 / 26**; whole **3360 / 3360**; `tsc` / `oxlint` 0 / 0; harness **10 / 10 killable killed**, one legal
survivor, canary live; per-case 20 / 26.

## Next

T100 (`tasks.md:195`): an underpaid invoice shows the shortfall.
