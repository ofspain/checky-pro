<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T59 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |

Planned **by instrument**. Both surfaces arrive by URL with `?token=…`; `verify` POSTs from a `useEffect` on
mount, `reset` POSTs on submit after a password is typed.

---

## Files

**Create:** `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx`
**Modify:** none expected (measurement-only lock).
**Never:** `spec/**`, `contracts/api/auth.yaml`, the two existing uniformity suites, T58's suite, T29's suite.

## Module-scope values (pinned per FU-T39-1)

```
TOKEN_STATES   three fixtures: { state, status, detail }  - bad | expired | used
SURFACES       two rows: { route, endpoint, marker, trigger, canReadError }
```

`canReadError` carries §4 of the freeze: `false` for verify (the contract declares no failure, so
openapi-fetch's typed `error` is effectively `never`), `true` for reset. **It is a field, not a comment**, so
the asymmetry is in the data the cases read rather than in prose a reader may skip.

## Private helpers

```ts
installTransport(reply: () => Response): { sent: string[] }
arriveAtVerify(fixture): Promise<Outcome>      // mount-triggered; no interaction
submitReset(fixture): Promise<Outcome>         // types a password, clicks submit
outcomeOf(container, pathname): Outcome        // { text, pathname, shape, styles }
withoutComments(code: string): string
```

Two drivers, not one — the freeze's F15. A single generic driver would have to branch on trigger anyway, and
the branch is clearer as two named functions.

## Case plan

| AC | Cases | Notes |
|---|---|---|
| **AC2** | three fixtures; distinct `detail`s; each names its own state and no other's | **first in the file** |
| **AC1** | per surface: three states → outcome identical **and** each reached `failureMessage` | the two halves in **one** case, per the freeze — a bare equivalence passes under an `ok: true` canary |
| **AC3a** | `verify-email` declares exactly one response, no reachable `ProblemDetail` | lower bound on the parse |
| **AC3b** | `password-reset` declares `204` + `400`; enum of two values naming no token state | |
| **AC4** | per surface: forbidden reads absent, `response.ok` present; **and** the `canReadError` asymmetry asserted from `SURFACES` | comments stripped |
| **AC5** | styles identical across three states **and non-empty**; control proving the collector sees class and inline style | |
| **AC6** | each outcome at clock zero; `DeferredSentence` control | |
| **AC7** | both existing suites cited by exact assertion | |
| **AC8** | T58's boundary cited by exact assertion | |

## Planned harness rows — mirrored from the start

| Row | Mutant | Must kill |
|---|---|---|
| TR-T59-1 / **-2** | verify / reset settle reads the body and branches on the token state | AC1 and AC4, **one row per surface** |
| TR-T59-3 / **-4** | verify / reset defers the failure behind a `setTimeout` | AC6, per surface |
| TR-T59-5 | a `TOKEN_STATES` row **renamed** (never deleted — deleting removes an `it.each` row and scores `BROKEN`) | AC2 |
| TR-T59-6 | the third fixture's `detail` made equal to the second's | AC2's distinctness gate |
| TR-T59-7 | the style collector stops reporting `class` | AC5's **sameness** half |
| TR-T59-8 | the collector returns `[]` | AC5's **non-emptiness** half |
| TR-T59-9 | `verify-email` gains a `400` with a `ProblemDetail` ref | **AC3a** — the row the premise rests on |
| TR-T59-10 | the `ProblemDetail` enum gains a token-shaped third value | AC3b |
| TR-T59-11 | `response.ok` replaced by `response.status === 204` on one surface | AC4's positive assertion |
| TR-T59-12 | a `SURFACES` row's `canReadError` flipped | AC4's asymmetry claim |
| TR-T59-13 / -14 | an existing suite's cited assertion renamed; T58's boundary case renamed | AC7, AC8 |
| **canary** | every reply answers `ok: true` | every AC1 case, AC5, AC6 |

`REVERT_PATHS` must include `frontend/src` **and** `contracts/api/auth.yaml` (TR-T59-9, -10).
**Every anchor derived from the file, with a single-match assertion over all rows before the run.**

## Risks, named now

1. **AC3a's "no reachable `ProblemDetail`" needs care.** The schema exists in the document and is referenced
   by *other* endpoints, so the claim is about reachability **from verify-email's own block**, not absence
   from the file. Slice the block, then assert.
2. **`verify` renders failure for a tokenless arrival too** (`VerifyScreen.tsx:94`). The three fixtures must
   all carry a token, or a case could pass for the wrong reason — the tokenless path is the existing suite's.
3. **The `ok: true` canary makes reset render success**, which still contains `passwordReset.successAction`.
   AC1's marker must be `failureMessage`, never "some text", for exactly this reason.
4. **Two surfaces, one `it.each`** — the T58 blind spot. Every shared AC iterates `SURFACES`; no case names
   one surface unless the claim is genuinely single-surface (AC3a is, deliberately).

## Order

AC2 → AC1 → AC4 → AC3a/b → AC5 → AC6 → AC7/AC8. Gate after each with `tsc`, `oxlint`, full suite.
**Commit before the harness runs.**

**Phase 5 complete.** No code written.
