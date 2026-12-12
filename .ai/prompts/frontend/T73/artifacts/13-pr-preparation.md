<!-- MODEL: Claude Opus 5.5 — Phase 13 (PR Preparation). -->

# frontend · T73 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T73 — Privileged bootstrap path (R10, L5) |
| **Consumes** | `artifacts/12-specification-verification.md` — **PASS** |
| **Status** | **CLOSED — PASS** |

## Commit title

```
frontend(T73): prove the privileged bootstrap path is the ordinary wizard, with no hint (R10, L5)
```

## Commit message

```
Add privilegedBootstrapPathEnrollsWithoutEnrollmentHint. No production change.

L5 makes the bootstrap path for a future MERCHANT or ADMIN the ordinary
USER-level MFA wizard, with no separate UI. The suite walks it from
/app/home to acknowledged recovery codes under an opaque session, and
proves from source that nothing on the path's import graph reads a role
or factor claim or decodes a token. The route table is scanned but not
expanded, because it imports every screen; the cut is pinned by
declaration. No rendered view and no mfa.* value says enrollment is
required or names a role, and no route names a bootstrap.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

## Files changed

| File | Change |
|---|---|
| `frontend/src/features/mfa/privilegedBootstrapPathEnrollsWithoutEnrollmentHint.test.tsx` | **new**: 17 cases, AC1-AC5 |

## Testing performed

| | |
|---|---|
| Named suite | **17 / 17** |
| Whole suite | **2676 / 2676**, 58 files |
| `tsc --noEmit` / `oxlint src` | **0 / 0** |
| Mutation harness | **24 / 24 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **17 / 17** |
| Kimi gates | Phase 3: one design overruled (recursive graph). Phase 8: no defects; observation 4.2 was a real hole. Phase 11: accept |

### What the scoreboards read past

| Where | What was wrong |
|---|---|
| Phase 3 | The recursive graph was the whole app (54 modules) and already held a legitimate decode |
| Phase 6 | `ROLE` missed plurals; its own sentinel caught it |
| Phase 7 | TR-T73-12 was **BROKEN** (TDZ), not killed |
| Phase 8 → 9 | An all-caps re-export through the route table passed the suite **16 / 16** |

## Carried out of T73

| Item | Note |
|---|---|
| `OQ-T73-1` | Nothing links to the wizard; the spec asks for no link. Owner's call |
| `OQ-T73-2` | `assignRole`'s 409 is undeclared in `auth.yaml`. Belongs to R27 |
| **Spec defects, eighth review** | R11-R13 "Blocked on Q1"; `design.md:127-129` now contradicts L5 on T73's own endpoints |
| `FU-T43-2`, `FU-T71-1`, `OQ-T72-1/2` | Carried unchanged |

## Next

**T74: Create blocked without MFA** (`apiKeyCreationRejectedWithoutMfaShowsFixedCopy`, R24).

**T73: CLOSED, PASS.**
