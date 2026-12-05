<!-- MODEL: Claude Opus 5 — Phase 13 (PR Preparation). -->

# frontend · T67 · Phase 13 — PR Preparation

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/12-specification-verification.md` (**PASS**) |
| **Produces** | `artifacts/13-pr-preparation.md` |

---

## Commit title

```
frontend(T67): confirming TOTP enrollment with a wrong code no longer ends the session
```

## Commit message

```
frontend(T67): confirming TOTP enrollment with a wrong code no longer ends the session

Implement R11 clause 2 - "require a live code to confirm" - and fix the defect
that clause could not be satisfied around.

Before this change, one mistyped digit ended the tab's session and told the
visitor something false. A wrong TOTP code answers 401; the tab's session
boundary renews on any 401 of a non-public operation; accessToken.renew() always
rejects (OQ-T33-2); the failure handler then clears the token, sets the
session-ended notice and navigates to sign-in. R11's sentence presupposes that
an invalid code leaves you able to try again, and it did not.

THE FIX IS NOT A CATCH IN THE SCREEN. agents.md:64 is LOCKED - "The client
boundary owns single-flight 401 renewal ... Screens do not reimplement them" -
so the declaration lives in api/client.ts and the mechanism in
api/sessionBoundary.ts. The screen sees response.ok and knows nothing about
renewal.

AND THE OPERATION ALONE CANNOT DECIDE IT, which is the substance of the task.
Two unrelated causes answer 401 on that one path:

  a wrong or stale TOTP code   problem+json body   no WWW-Authenticate
  an expired access token      empty body          WWW-Authenticate present

Both shapes were measured against the running auth service in T31 on 2026-10-31
and are recorded verbatim in the repository. An operation-keyed rule - the
mechanism this task's design challenge preferred - treats them alike, so a
visitor whose token expires mid-enrollment is told their code was rejected,
types a freshly generated and perfectly live one, and is told the same thing
forever. That is worse than the bug being fixed. So a 401 is final only when the
operation is declared AND the response carries no bearer challenge, and an
unrecognised shape falls through to renew, which is what every 401 did before.

Also adds the TotpCodeField primitive (type="text" so leading zeros survive, no
maxLength or pattern because the contract declares neither), five catalogue
keys, and one failure line that asserts nothing about the code - because for two
of the four statuses the server can answer, the code was never the problem.

A house scan found the one real defect: a call that never reads its body must
pass parseAs: 'stream', or a 200 whose body is not valid JSON reaches the
failure arm and the visitor is told their enrollment failed after the server
confirmed it and spent T68's one showing of the recovery codes.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## Files changed

**Production (6)**

| File | Change |
|---|---|
| `frontend/src/api/sessionBoundary.ts` | optional `final401Operations`; the named `isFinal401` holding D1's two terms; one guard in `onResponse` before any renewal |
| `frontend/src/api/client.ts` | `AUTH_FINAL_401_OPERATIONS` (one entry), passed in `createAuthApi`; the asymmetry with `createOidcApi` argued in place |
| `frontend/src/app/ui/TotpCodeField.tsx` | **new** — label + input, `useId` association, forwarded ref, `aria-invalid`/`aria-describedby` |
| `frontend/src/app/ui/index.ts` | exports it |
| `frontend/src/features/mfa/MfaEnrollmentScreen.tsx` | the confirm step: flat status, in-flight guard, trim guard, two focus effects, unmount-on-success, `parseAs: 'stream'`, `setCode('')` on success |
| `frontend/src/i18n/catalogue.ts` | five `mfa.*` keys |

**Tests (10)** — one new suite (`enrollmentConfirmRequiresLiveCode.test.tsx`, 1048 lines, 48 cases) and
nine existing suites whose tree-wide instruments T67 trips. Two of those edits are **deviations**:
`enrollmentBeginShowsProvisioningUriAndQr.test.tsx` (T66's, which pinned a scope-exclusion scan over a
file it shares with every later MFA task) — see Phase 6 §3.

Totals against the task's starting commit: **16 files, +1652 / −47**.

## Summary

T67 is a small surface change over a deep correctness problem. The surface: a code field and a submit
button on a screen that already existed. The problem: *what does a 401 mean here?* — and the answer turns
out to depend on a response header, because the operation is ambiguous by itself.

The work that mattered was proving that the obvious remedy, and the one the design challenge preferred,
would have shipped a worse bug than the one it fixed; and then building an instrument that can tell the
two mechanisms apart. The row that reverts to the rejected design is killed by exactly two cases in the
entire tree, both written for it.

## Testing performed

| | |
|---|---|
| Named suite `enrollmentConfirmRequiresLiveCode` | **48 / 48** |
| Whole frontend suite | **2432 / 2432**, 52 files (2382 before the task) |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Mutation harness (41 rows) | **39 / 39 regressions killed**, canary killed by this task's own suite, **1 declared unfalsifiable survivor**, 0 broken, 0 disagreements |
| **Per-case targeted coverage** | **40 / 43**, three exemptions argued in Phase 10 §4 |

**What the testing found that review did not.** Phase 7 closed at 27/27 with no survivors — clean by every
figure the harness prints. A per-case audit showed 17 of 43 cases targeted by no row, and the ten rows
written to close that found **three cases passing for the wrong reason**: a notice assertion that was
vacuous in exactly the direction it guarded, a literal-sentence scan that could not see JSX text, and a
no-password-field case asserted on the one render that contains no fields at all. Neither the independent
review nor the self-review caught any of them.

**One manual check remains**, and it is a server behaviour, not a client one: D1's second term rests on
T31's 2026-10-31 measurement of the two 401 shapes. Docker is down in this environment, so they could not
be re-measured. One `curl` of `POST /accounts/me/mfa/totp/confirm` against a running stack — once with a
wrong code, once with a malformed bearer — confirms it.

## Specification references

| | |
|---|---|
| **Task** | `spec/frontend/tasks.md:133` — task **67**, *"Confirm needs a live code"*, verifying `enrollmentConfirmRequiresLiveCode` |
| **Requirements** | **R11** (clause 2 implemented; clause 3 is T68's). Touches **R21**, **R29** without changing them |
| **LOCKED decisions** | **L3**, **L5**, **L6**, **L9**, **L11**, **L14**, **L16**, **L18** |
| **Standing rules** | `spec/frontend/agents.md:58`, **`:64` (the decisive one)**, `:66` |
| **Contract** | `contracts/api/auth.yaml:225-244` — `POST /accounts/me/mfa/totp/confirm`, `bearerAuth`, one declared response |
| **Not modified** | `spec/` (four stale blocking markers logged in Phase 12 §3, including a self-contradiction inside `design.md`), `contracts/`, `routes.tsx` |

## Branch

Work is on `spec/service-specs-and-ai-framework`, which branches off `main`. `main` stays deployable: no
commit in this task touches it, and the whole suite is green at every commit from Phase 6 onward.

**Phase 13 complete. T67 closed PASS — all 14 phases.**
