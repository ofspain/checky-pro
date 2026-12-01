<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T55 · Phase 13 — PR Preparation

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/12-specification-verification.md` |
| **Produces** | `artifacts/13-pr-preparation.md` |

## Verdict: **CLOSED PASS**

| Gate | Result |
|---|---|
| Named suite | **24 / 24** |
| Whole suite | **2238 / 2238** (46 files) |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| Mutation harness | **18 / 18 regressions killed**, canary killed, **0 survivors**, **0 broken** |
| Disagreements | 1 (TR86), carried with its explanation |
| Cases held by the canary alone | **0 of 24** |

**Task text:** *"Change-password requires the current password first. Verifies
`changePasswordRequiresCurrentPassword`. Cites R16."*

---

## What shipped

**Created:** `auth/tabSession.ts` (the tab's one `SessionBoundary`),
`features/account/ChangePasswordScreen.tsx`, `features/account/changePasswordRequiresCurrentPassword.test.tsx`.

**Modified:** `app/routes.tsx`, `i18n/catalogue.ts` (a new flat `account` section), `auth/signOut.ts`, and
seven suites carrying pins.

This is **the first authenticated screen that calls the backend** — the first production caller of
`createAuthApi`, the first construction of a `SessionBoundary`, and the first request in the SPA to carry
a bearer.

## The seven things worth knowing

**1 · Four pins fired that earlier tasks wrote for this exact day.** T33's named its own deletion
condition and was *turned over* instead — into the positive wiring test Kimi's F1 asked for at T33 and
which *"cannot pass today — nothing constructs it."* T40's demanded the attacher *"show the guard still
covers it"*, discharged with a descendant proof rather than a list bump.

**2 · Sign-out now ends the tab's renewal.** `signOut.ts` said the pending renewal *"lives in a factory
closure a zero-argument function cannot reach"* and *"belongs with whoever wires the boundary up."* This
task is that wiring, and module scope made the claim false. A tab that signs out mid-renewal no longer
leaves a boundary able to settle calls against an ended session (R22).

**3 · TR81 never compiled, so AC4 was measured by nothing.** `createPublicAuthApi` was swapped in without
its import; the screen threw a `ReferenceError` and eleven cases died of that rather than of a missing
bearer. Both my self-review and Kimi's review stated the opposite. Fourth broken mutant credited as a kill
in this project.

**4 · Repairing it made coverage look worse.** While broken, TR81 "killed" three cases that had no other
targeted row. **A broken row inflates the apparent coverage of every case it touches**, so a repair
without a re-audit leaves fresh holes. TR97–TR99 closed them.

**5 · A mutant written to close a gap found a vacuous case instead.** TR96 survived: the success-focus
case asserted focus was on the heading *after* success, but arrival already put it there. Identical to the
failure-focus hole fixed in Phase 6 — that one **failed**, so I examined it; its mirror **passed**, so I
did not.

**6 · Five cases were held by the canary alone.** Phase 7 asked whether *any* row killed each case,
counting the canary; a canary that blanks the screen kills every rendering case regardless of its claim.
Asking for *targeted* rows found AC1's signed-in half, AC2's label **distinctness**, AC8's storage half
and both AC10 focus cases unmeasured.

**7 · `POST /accounts/me/password` is under-declared twice.** It declares only `204` (so the server's
`CURRENT_PASSWORD_MISMATCH` is unreadable — `OQ-T53-5`), and `ChangePasswordRequest` declares no length
bound while `PasswordAndTotpRequest.currentPassword` declares `maxLength: 128` — the same field, the same
password, one bound between them (`OQ-T55-6`).

## Deviations

- **D-T55-1** — R16 clause 2 ("a new password that meets policy") is not held by the client, because the
  contract declares no bound to hold it against. Precedent: T45's advisory finding.
- **D-T55-2** — AC7's uniform failure is a contract gap, not L4 uniformity.

## Carried

`OQ-T53-5`, **`OQ-T55-6` (new)**, `OQ-T55-5` (rate-limit notice unwired for the first authenticated
call — a `429` shows no copy), `FU-T43-2` (sixth copy of the transport helper), `FU-T42-1` (reproduced
twice today in two different files, both under full-suite load).

## Next

**Task 56 — "Breach rejection shows server copy"**, which inherits `OQ-T53-5` as a blocker: it must show
the server's message as returned, and the contract declares no response that carries one.

**Phase 13 complete. T55 CLOSED PASS.**
