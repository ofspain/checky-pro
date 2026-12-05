<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T71 · Phase 6 — Implementation Notes

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/04-frozen-task-brief.md`, `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation-notes.md` |
| **Verification** | `disableMfaRequiresPasswordAndCode` |

## 1 · What was built

`MfaEnrollmentScreen.tsx` gained a second job. `begin`'s **409** — the only enrollment signal this client
has — now means *enrolled*, and the screen offers a password field, a code field, and a submit that
refuses to send while either value is missing.

| File | Change |
|---|---|
| `features/mfa/MfaEnrollmentScreen.tsx` | three new statuses, a third `failureContext`, two field values, a rejection arm, a ref guard, the 409 branch, the disable call, four rejection lines, one switched `<Form>` |
| `api/client.ts` | `'DELETE /accounts/me/mfa/totp'` added to `AUTH_FINAL_401_OPERATIONS`, with the measured 401/400 shapes recorded |
| `i18n/catalogue.ts` | ten `mfa.disable*` keys |
| `features/mfa/disableMfaRequiresPasswordAndCode.test.tsx` | **new** — 51 cases, AC1–AC14 |
| 8 sibling suites | eighteen cross-suite gates (§4) |

**One flat status union, not the three the design challenge proposed.** Phase 3 §5.3 wanted a separate
`disableStatus` to keep the flows "orthogonal". They are not orthogonal: they are two mutually exclusive
views of one screen reached through one `begin` call, and two unions would make four of the nine
combinations unrepresentable-but-typable. The file's own header already said this about `failureContext`,
so the frozen brief kept one union and added `'disable'` as a third context.

## 2 · Two bugs, and the second was mine

**The suite found a double-submit bug the implementation had.** The guard was
`if (status === 'disabling') return;` — a *render* value. Two clicks dispatched before React commits the
first `setStatus` both read `'offering'`, both pass, and **two removals leave for one action**. It matters
more here than for a retry: the first call destroys the enrollment, so the second is sent against
something that no longer exists, and the visitor sees one action produce a success and then a failure,
**failure last**. Fixed with a ref, written synchronously.

**Then my fix introduced a second bug, which the same suite caught on the next run.** Latching the ref
before the completeness check meant one local refusal wedged the form shut for the rest of the screen's
life. The ref is now raised *after* that check, because a local refusal sends nothing.

Both are now rows `TR-T71-9` and `TR-T71-10`, so neither fix can be undone by a reader who finds the ref
noisy. **`confirm` has the same shape and the same hole.** It is T67's, and T71 does not reach into it;
the fact is recorded beside the ref's declaration.

## 3 · Three things the measurement changed

Docker came up for the first time in this package's history during Phase 4, so these are measured rather
than inferred.

1. **The 400/401 split is real.** A wrong password answers **400** `current-password-mismatch`; a wrong
   code answers **401** `mfa-invalid-code`. That is why this screen has two rejection lines where
   `confirm` deliberately has one: `confirmFailureMessage` says in the catalogue that "there is no
   declared `type` to tell them apart with", and here there is.
2. **The `AUTH_FINAL_401_OPERATIONS` entry is necessary, not prudent.** Without it a mistyped digit
   renews, re-sends, takes the second 401 as final, and ends the tab's session.
3. **Two fixtures asserted a problem shape the server has never sent.** `urn:themistra:mfa-already-enrolled`,
   titled *"MFA already enrolled"*; the server sends `https://checky.pro/problems/mfa-already-enrolled`,
   titled *"MFA **is** already enrolled"*. It survived two tasks because nothing read the `type` on that
   path. T71 branches on this exact response, so it is now load-bearing — pinned by AC13 and by
   `TR-T71-40`.

## 4 · The eighteen cross-suite gates, and the two that were findings

Each was run to see it fail first. Sixteen were bookkeeping — permitted-hit counts, census rows, path
counts. Two were not:

**T66 forbade `/response\.status/` file-wide** because `begin` declares only a 201. The premise was wrong
rather than the scope: the server answers 409 on a confirmed account, and R12 needs it. The *status* half
of that rule is gone; the *document* half stays, and its reason is now sharper, since the two fixtures
above carried a `type` the server never sent.

**`/\.DELETE\(/` sat outside the loop T70's AC12 parses** — as do `/mfa\/recovery-codes/` and the `.POST(`
count. So three T71/T72 claims were enforced by a "union" that never stated them. T70's pin read something
real and said it about something else, which is the defect class T70 itself found four times. Recorded as
T70's AC12 parse gap; `TR-T71-37` through `-39` are the rows that now exercise the union for real.

**Two of my own mistakes, both the recited-table kind.** I wrote a permitted count of `3` by reading the
head of a failure's output instead of counting **six**; and I reworded `disableSuccessMessage` to keep one
spelling of *two-factor*, justified by a comment claiming the budget keys are case-sensitive — `hitsOf`
lower-cases `match[0]`, so they are not. The reword is reverted and the false comment deleted rather than
softened.

## 5 · Catalogue keys are reached through literal `t('key')` forms only

Writing `t(cond ? 'a' : 'b')` made **both** keys invisible to the usage scans and silently dropped
`mfa.confirmAction` from the used set. Every condition in this screen now sits *outside* `t()` — which is
also why there are four separate rejection `<Text>` lines rather than one choosing its key. `TR-T71-32`
is that mutation: behaviourally identical, renders the same words, blinds every catalogue scan.

## 6 · One `<Form>` spelling

`loginChallengeRunsInsideSasFlow…` budgets credential-shaped hits per file with a **case-insensitive**
`/<\s*form\b/`, so `<Form>` counts and two conditionally-rendered forms still read as two. The enroll and
disable fields are children of one `<Form>` whose `onSubmit` switches. `TR-T71-35` splits it.

## 7 · Deliberate asymmetry: the code is trimmed, the password is not

A leading or trailing space can *be* part of a password — nothing forbids one and a password manager may
hold one — so trimming would send a credential the visitor did not type and then report a rejection they
could not account for. The server is the authority on whether a password is right. The code has no such
case: `TotpCodeRequest.code` is `@NotBlank`, and T67's confirm step trims for exactly that reason.
`TR-T71-4` trims the password; `TR-T71-3` stops trimming the code.

## 8 · Not done, and why

| | |
|---|---|
| **No client bound on `currentPassword`** | Phase 3 §4.1 was impossible twice over: `PasswordField` has no `maxLength` prop and `PASSWORD_MAX_LENGTH` does not exist (the real exports are `countCodePoints`, `ADVISORY_MINIMUM_CODE_POINTS`, `ADVISORY_MAXIMUM_CODE_POINTS`). Adding the prop would edit `app/ui/**`, which Phase 3's own file list forbids. Frozen as **no client bound**. |
| **`confirm`'s identical ref hole** | T67's. Recorded, not fixed. |
| **`FU-T43-2`** | The twelfth transport copy. Restated with T70's measurement: 22 definitions in 20 files, 17 distinct bodies, only 5 exactly redundant. |
| **T67's `F6`, `FU-T70-1`, `R26`, the five stale `spec/` markers, `recoveryCodes`' unconstrained array, T70's AC12 parse gap** | Carried. |

## 9 · Gates

| | |
|---|---|
| Named suite | **51 / 51** |
| Whole suite | **2597 / 2597**, 56 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
