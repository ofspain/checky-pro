<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T69 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T69 — Recovery codes not persisted |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |
| **Produces** | `artifacts/05-implementation-plan.md` |

---

## 1 · Production

**Nothing.** D1. The plan's only production step is the *scan that tests the claim* (AC9) — if it finds a
storage call, the freeze is wrong and Phase 6 reports that instead of this.

## 2 · Files

| | |
|---|---|
| **create** | `frontend/src/features/mfa/recoveryCodesNeverPersistedClientSide.test.tsx` |
| **modify** | `frontend/src/auth/tokensAreNeverWrittenToAnyStorage.test.tsx` — its prose deferral of *"recovery codes (69)"* becomes a named owner (D11/AC13) |
| **do not touch** | `MfaEnrollmentScreen.tsx`, `RecoveryCodeList.tsx`, `catalogue.ts`, `spec/**` |

## 3 · Order of work

1. **Scaffolding first, and the flow driver before any sweep.** `enrolAndShowCodes` drives begin → type →
   confirm and **asserts every code rendered**. Every case below sweeps a surface for a code; if the flow
   never produced one, every sweep finds nothing and every case passes. The flow proving it reached the
   state is the difference between this suite and a vacuous one.
2. **Each sweep with its control in the same block.** Not a separate AC10 section — a sweep read without its
   control is what lets a dead instrument look finished.
3. **Source scans last**, each through `stripComments`, because one of them is measured to fail without it.
4. Named suite → whole suite → `tsc` → `oxlint` → **commit** → harness.

## 4 · Instruments, and which freeze AC each serves

| | Instrument | AC |
|---|---|---|
| stored **values** | `setItem` spy over key **and** value; full store contents after the flow | AC1 |
| `history.state` | spies on `pushState` and `replaceState`, plus the settled state | AC2 |
| the URL | `location.href` sampled before and after the flow | AC3 |
| cookies | `document.cookie` | AC4 |
| `window.name`, `document.title` | read after the flow | AC5 |
| three absent APIs | source scan over every production file, **labelled text** | AC6 |
| module scope | enrol, unmount, **enrol again with the second fixture set** | AC7 |
| the two permission tables | pins on T22's allowlist and T26's carve-out | AC8 |
| the no-change claim | source scan of both MFA files **plus a control proving the comment is still there** | AC9 |
| controls | one per sweep, inside its own block | AC10 |
| fixtures | two distinct sets, guarded | AC11 |
| the written limits | header pinned against itself | AC12 |
| T22's deferral | pin naming this suite | AC13 |
| the clipboard | snapshot with instructions for T70 in the failure message | AC14 |
| the authority | header + `requirements.md` + `package.md` pins | AC15 |

## 5 · Risks carried from the freeze

| | Mitigation |
|---|---|
| the suite is decoration | built on the five uncovered surfaces, not the covered ones |
| a sweep passes because no flow ran | `enrolAndShowCodes` asserts the codes rendered |
| a source scan matches its own documentation | `stripComments`, and AC9's control proves it strips something real |
| a sweep hard-codes one fixture | two sets, and AC7 uses the second to catch the first surviving |
| the clipboard assertion annexes T70 | worded as a snapshot, with the narrowing instruction in the message |

**Phase 5 complete.**
