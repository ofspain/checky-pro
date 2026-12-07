<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T72 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T72 — Regenerate shows once (R13) |
| **Consumes** | `artifacts/04-frozen-task-brief.md` (FROZEN) |
| **Produces** | `artifacts/05-implementation-plan.md` |

**No code here.** Every file traces to the frozen brief §2's authorised list.

## 0 · Two counts corrected before they reach the implementation

**It is five predecessor suites, not six.** Phases 1 and 2 both said six carry `/regenerate/i` and/or
`/recovery-codes/`. Grepped:

| Suite | Needles it holds |
|---|---|
| `enrollmentBeginShowsProvisioningUriAndQr` | `/regenerate/i` (loop), `/mfa\/recovery-codes/` |
| `enrollmentConfirmRequiresLiveCode` | `/regenerate/i` (loop), `/mfa\/recovery-codes/` |
| `voluntaryEnrollmentShowsRecoveryCodesExactlyOnce` | `/regenerate/i`, `/recovery-codes/` |
| `recoveryCodesRequireAcknowledgement` | `/mfa\/recovery-codes/` + the `LATER_TASKS` T72 row |
| `disableMfaRequiresPasswordAndCode` | asserts predecessors **contain** `/regenerate/i`; asserts the screen matches neither |
| `recoveryCodesNeverPersistedClientSide` | **none** |

**And the census already holds two POST rows for this screen**, not one — begin (`reader`, `streams: false`)
and confirm (`reader`, `streams: true`). The comparator is `file` then `method` with **no tiebreak**, and
`sort` is stable, so the three POST rows keep **source order**. The regenerate call sits after `disable`,
so its row goes **third among the POSTs**, after confirm's. T71 lost a run to this exact ordering rule with
`DELETE` vs `POST`.

## 1 · Files to create

| Path | What |
|---|---|
| `frontend/src/features/mfa/regenerateRecoveryCodesShowsOnce.test.tsx` | the named suite, AC1–AC15 |

## 2 · Files to modify

| Path | Change |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | the two new statuses, a fourth `failureContext`, the affordance, the credential pair, the call, the outcome arms, `showingCodes` |
| `i18n/catalogue.ts` | new `mfa.regenerate*` keys |
| `api/client.ts` | `'POST /accounts/me/mfa/recovery-codes'` into `AUTH_FINAL_401_OPERATIONS`, with the measured shapes recorded |
| `api/generatedClientCallsDoNotParseBodiesTheyNeverRead.test.ts` | the third POST row — `reader` / `streams: true`, placed per §0 |
| `auth/loginChallengeRunsInsideSasFlowAndResumesAtCallback.test.tsx` | credential-row reason gains **R13**; copy-budget hit counts; new `PERMITTED_MFA_COPY` rows |
| `auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx` | `PERMITTED_COPY` rows for the new keys; the `two-factor` count if any new value uses the phrase |
| `app/screensRenderThroughDesignSystemPrimitivesOnly.test.tsx` | catalogue key-set pin |
| the five suites in §0 | remove what R13 now requires; re-state T70's union |

## 3 · State and functions

**New state** (names chosen so T71's source pins on `setDisablePassword('')` are untouched):

```
status            += 'regenerating' | 'regenerated'
failureContext    += 'regenerate'
regeneratePassword, regenerateCode          : string
regenerateRejection: 'password'|'code'|'not-enrolled'|'incomplete'|'unknown'
regenerating       : useRef<boolean>
```

**Derived** (not stored — D4's precedent in the file):

```
showingCodes      = status === 'confirmed' || status === 'regenerated'
regenerateFailed  = status === 'failure' && failureContext === 'regenerate'
offeringRegenerate= status === 'regenerating' || regenerateFailed
codesMissing      = showingCodes && recoveryCodes.length === 0
```

**New function** — `regenerate(): void`, mirroring `disable()`'s shape:

1. `if (regenerating.current) return;`
2. trim the code; if either credential is empty → `'incomplete'`, `failureContext='regenerate'`,
   `status='failure'`, **return without raising the ref** (T71's second bug);
3. raise the ref, `status='regenerating'`;
4. `.POST('/accounts/me/mfa/recovery-codes', { body: {currentPassword, code: trimmed}, parseAs: 'stream' })`;
5. on settle lower the ref, then:
   - **200** → `response.clone().json()`, replace `recoveryCodes`, `setAcknowledged(false)`,
     `setCopyOutcome('untried')`, clear both credentials, `status='regenerated'`;
   - **400** → parse the problem; `type` ends `current-password-mismatch` → `'password'`, else `'unknown'`;
   - **401** → `'code'`; **404** → `'not-enrolled'`; anything else → `'unknown'`; then `status='failure'`;
   - rejection → `'unknown'`, `status='failure'`.

**One affordance handler** — the `ActionButton`'s `onClick` sets `status='regenerating'` and clears any
prior rejection. The primitive supplies `type="button"` itself (D4).

**Render changes:**

- `<Heading>`: the condition gains the regenerate states; **stays outside `t()`**.
- `StatusRegion`: `mfa.regenerating` in flight, `mfa.regenerateSuccessMessage` on `'regenerated'`, and
  **five** rejection lines sharing `id="mfa-regenerate-failure"` — one per arm, each its own literal
  `t('key')`, as T71's four are.
- `mfa.confirmSuccessMessage` **keeps** its `status === 'confirmed'` condition (AC15).
- The codes block (`line 557`'s branch) keys off `showingCodes`.
- The one `<Form>`: `onSubmit={offeringRegenerate ? regenerate : offeringDisable ? disable : confirm}`,
  with a third children branch. **Still one `<Form>` spelling** (AC14).
- The `ActionButton` for regeneration renders inside the `'offering'` branch, below the disable fields.

## 4 · Tests required

`regenerateRecoveryCodesShowsOnce`, 15 ACs. Harness shape per the frozen brief: a transport stub answering
`begin` with 409 and the regenerate POST from a table; `arriveEnrolled()` driver asserting the affordance
rendered before any negative claim; **disjoint `FIRST_CODES` / `SECOND_CODES`** (43-char, as measured); a
fixture guard pinning the measured 400/401/404 shapes including `validation-error`.

Cross-suite: the eight files in §2.

## 5 · Execution order

Front-loaded so each step's gate can fail for its own reason:

1. **`api/client.ts`** — the final-401 entry first, with the measured shapes in its comment. Smallest
   change, and AC9's declaration half passes immediately.
2. **`i18n/catalogue.ts`** — the keys, so the screen has copy to render and the key-set pin fails once,
   loudly, rather than mixed in with behaviour.
3. **`MfaEnrollmentScreen.tsx`** — state, derived values, `regenerate()`, then render. `showingCodes`
   before the new status, so the existing confirmed path keeps passing at every intermediate step.
4. **The census row** — run it to see the ordering fail if §0 is wrong, then place it.
5. **The five predecessor suites** — one at a time, each run to see it fail first (T71's method).
6. **The three budget/census suites** — counts measured from the failure output, **counted not recited**
   (my own permitted-hit count was 3 against a measured 6 in T71).
7. **`tsc`, `oxlint`, whole suite.**
8. **The named suite** — AC1 → AC15, run after each AC block.
9. **Commit**, then Phase 7's harness (36th copy): anchors derived by `grep`, `preflight()` asserting one
   match, per-case audit, canary.

**Entities / repositories / services:** none — this is a browser client with no persistence, no events and
no transactions. The server-side work (`MfaService.regenerateRecoveryCodes`) is built and is not touched.

**Ready for Phase 6.**
