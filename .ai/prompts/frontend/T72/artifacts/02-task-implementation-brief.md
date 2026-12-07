<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T72 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **Produces** | `artifacts/02-task-implementation-brief.md` |

## Task

**T72 — Regenerate shows once.** Verifies `regenerateRecoveryCodesShowsOnce`. Cites **R13**.

## Purpose

An enrolled account can replace its recovery codes. The server deletes every existing code and mints ten
new ones, returning them **in their only appearance in plaintext**. R13 requires the SPA to show that new
set **exactly once, as in R11** — which imports three clauses: exactly once, with an explicit
acknowledgement, and not stored afterwards.

**The thing R11 never faced is a second set arriving over a first.** The screen already holds codes, a
passed acknowledgement gate and a used copy control from the first set. If the new set is shown without
displacing all three, a visitor either sees two sets, or sees ten new secrets under a gate they ticked for
ten different ones. **That displacement is this task's actual work; the display is already built.**

## Scope

**In**
- The regenerate affordance on `/app/account/mfa`, for an enrolled account.
- The credential pair (current password + TOTP code) required **before** the call.
- The call, its one 200, and its three mapped failures.
- Replacing the displayed set and **re-arming the acknowledgement gate**.
- `AUTH_FINAL_401_OPERATIONS` entry for the new operation.
- Narrowing the six predecessor scope scans and re-stating T70's union.

**Out**
- Any change to how codes are rendered, warned about, copied or gated — T68/T69/T70 own those.
- The disable flow — T71's, untouched beyond what one screen shares.
- `FU-T71-1` (a 404 on the disable path advising "try again"). **Found in T72 Phase 0; it is T71's, recorded, not fixed here.**
- `confirm`'s render-value guard (T67's), `FU-T43-2`, `FU-T70-1`, `R26`, T70's AC12 parse gap.
- Any `spec/**` edit, including the stale "Blocked on Q1" markers and `design.md:127-129`.
- A new route, a new primitive, any `app/ui/**` change, any contract change.

## Business Rules

| ID | Rule |
|---|---|
| **R13** | WHEN an authenticated user asks to regenerate recovery codes, THEN the SPA SHALL show the new set exactly once, as in R11. |
| **R11** | Supplies "as in R11": exactly once, explicit acknowledgement, not stored afterwards. |
| **R12** | Adjacent; establishes the password + live-code pair the contract requires on this body too. |

## Locked Decisions

**L2** (login is SAS-hosted; this password re-authenticates a management action — the **third** such case
after R16 and R12) · **L3** (tokens in memory) · **L6** (generated client only) · **L11** (WCAG AA,
keyboard, managed focus, and the new set **announced** not merely rendered) · **L14** (no new route;
`/app/account/mfa` is the management surface per `agents.md:50`) · **L16** (the carve-out excludes codes
and passwords) · **L13** (no new dependency).

## Dependencies

`POST /accounts/me/mfa/recovery-codes` · `security: [bearerAuth]` · body **required**,
`PasswordAndTotpRequest` (`currentPassword` ≤128, `code` ≤20, both required) · `200`
`RecoveryCodesResponse` (`recoveryCodes: string[]`, **no `minItems`/`maxItems`**) · `createAuthApi`,
`tabSessionBoundary(navigate)`, `AUTH_FINAL_401_OPERATIONS`, `isFinal401` · existing primitives only.

**Mapped failures, read from `MfaExceptionHandler`, documented nowhere in `auth.yaml`, checked in this
order and each mutating nothing:** **400** `current-password-mismatch` → **404** `mfa-not-enrolled` →
**401** `mfa-invalid-code`.

## Inputs

The visitor's current password (as typed, **untrimmed**) and TOTP code (**trimmed**) — T71's measured
asymmetry: a password may legitimately contain spaces, a `@NotBlank` TOTP code may not.

## Outputs

The ten new codes rendered once, the acknowledgement gate re-armed, and one of four announced outcomes:
the new set, the password refused, the code refused, or **MFA is not enrolled** — which is a distinct
statement, **not "please try again"**.

## State Changes

Client-only. The displayed code set is replaced; the acknowledgement gate returns to unticked; the copy
outcome returns to untried; both credentials are cleared on success. **Nothing is persisted anywhere.**

Server-side: every existing recovery code is deleted and ten new ones stored as SHA-256 hashes. **This is
irreversible and unrecoverable** — the previous codes stop working the instant the 200 is issued, which is
why the credential pair is required before the call and why the new set must not be lost to a display bug.

## Files to Create

`frontend/src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx`

## Files to Modify

`features/mfa/MfaEnrollmentScreen.tsx` · `i18n/catalogue.ts` · `api/client.ts` ·
the six predecessor MFA suites (scope scans) · `loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx`
(credential-budget reason: add R13; copy budget) · `screensRenderThroughDesignSystemPrimitivesOnly.test.tsx`
(catalogue key-set pin) · `generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` (**this call reads a
body**, unlike T71's).

## Files NOT to Modify

`spec/**` · `contracts/**` · `libs/ts/api-client/src/generated/**` · `app/ui/**` · `api/sessionBoundary.ts`
· `app/routes.tsx`.

## Acceptance Criteria

| # | Criterion |
|---|---|
| AC1 | Regeneration is offered to an enrolled account on the MFA route, and not to an unenrolled one. |
| AC2 | **No request leaves without both credentials**; a whitespace-only code is refused locally, a whitespace-only password is sent. |
| AC3 | Exactly one POST per action, body exactly `{currentPassword, code}`; a double submit sends one. |
| AC4 | The 200's codes are all shown, exactly once, and never re-fetched. |
| AC5 | **The new set replaces the old**: no visitor sees two sets, and no code from the first survives. Fixtures must be **disjoint**. |
| AC6 | **The gate re-arms** — a gate passed for the first set does not carry over to the second; the copy outcome resets with it. |
| AC7 | No storage write, nothing in the URL, nothing left in the DOM or state after the visitor is done. |
| AC8 | 400 → password; 401 → code; **404 → not enrolled, stated as such**; transport failure → nothing changed. **Every failure leaves the existing display untouched**, because the server mutated nothing. |
| AC9 | The operation is declared final-401 and **both halves** of `isFinal401` hold. |
| AC10 | The new set is **announced in the live region**; focus is managed; the refused field is focused. |
| AC11 | All copy from the catalogue; no new route. |
| AC12 | The six predecessor scans no longer forbid what R13 requires; T70's union is re-stated; the screen reaches no further MFA endpoint. |
| AC13 | The header records what the client cannot know, and why "exactly once" is a claim about this client. |
| AC14 | One `<Form>` spelling; the budget still permits one; its reason names R11 clause 2, R12 **and R13**. |

## Required Tests

`regenerateRecoveryCodesShowsOnce`, plus the boundary cases: disjoint first/second sets; a response with
fewer than ten codes and with zero; each of 400/401/404/transport with the prior display asserted intact;
the gate in both directions across a regeneration; a double submit; whitespace-only code and
whitespace-only password.

## Constraints

**Security.** Ten plaintext single-use secrets and a password exist only in component state. L16's
carve-out excludes both twice over. Nothing may reach storage, a URL, a log, an analytics call or the DOM
after use. The server keeps only SHA-256 hashes, so **a set lost to the client is lost permanently** — and
unlike T68's case, regenerating again is not a remedy, it is another irreversible replacement.

**One request per action — with a ref, not a render value.** T71 measured that two clicks dispatched before
React commits the first `setStatus` both pass a `status` guard. Here the cost is higher than a duplicate: a
second POST would **replace the set the visitor is reading**, and the codes on screen would silently stop
working.

**Announcement over rendering.** L11, and T70's measured lesson that `textContent` containing a message
says nothing about whether anything announces it.

**Module boundaries.** Screens render through primitives; conditions stay **outside** `t()` or the
catalogue scans go blind to both keys; copy lives in the catalogue.

**Null handling.** `recoveryCodes` has no `minItems`/`maxItems`; the client must not assume ten, and
`codesMissing` must not be read as "no enrollment".

**Performance / thread-safety / transactions.** Not applicable client-side beyond the single-flight rule
above.

## Open Questions

**No blockers.** Two design questions are carried to Phase 3 as the decisions it exists to make, and one
measurement to Phase 4:

- **OQ-T72-1** — where the affordance sits and what state it occupies, given that the codes display is
  currently keyed to `status === 'confirmed'` meaning "you just enrolled".
- **OQ-T72-2** — whether `acknowledged` and `copyOutcome` reset, and by what mechanism. AC6 requires the
  gate to re-arm; the mechanism is Phase 3's.
- **OQ-T72-3** — the 400/401/404 shapes and the array's real length, measurable against the running stack
  in Phase 4.
