<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T55 · Phase 6 — Implementation

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T55 — Change password needs current |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation.md` |

## Result

`2238 / 2238` passing (46 files), `tsc --noEmit` exit 0, `oxlint src` exit 0. The named suite
`changePasswordRequiresCurrentPassword.test.tsx` is 24 cases.

---

## 1 · The freeze's §3 was wrong, and this is the report it asked for

Phase 5 committed, in writing: *"`publicRouteSet…` is expected not to move — and if it does, the freeze's
§3 measurement was wrong and that is a finding, not a fix."*

**It moved.** The implementation was written first and the whole suite run *before* any pin was touched, to
see which actually broke. Twelve failures across nine files, where the freeze predicted ten across six —
and **three of the nine were files §3 said would not move**:

| File | Why the freeze missed it |
|---|---|
| `publicRouteSetIsExactlyTheDeclaredSet` | §3 reasoned the *public* set was unchanged. The suite also pins the set of **authenticated routes carrying a screen**, which is exactly what this task changes. Kimi's F10 flagged this as unverified and was right. |
| `failedRenewalTriggersCleanReauthWithoutHalfSession` | Nothing in the freeze connected "construct a boundary" to a suite about *renewal*. T33 had planted a scan for precisely this. |
| `signOutClearsMemoryAndEndsSasSession` | The freeze noted `tabSession.ts` would be the second module with module-scope mutable state, but not that a scan already enforced that fact. |

The common cause is one mistake: §3 predicted by **topic** (which suites are *about* this area) rather than
by **instrument** (which assertions read something this task changes). Kimi's F10 recommended replacing the
"not expected" claim with a grep. That advice was right and was not taken; taking it would have caught one
of the three.

## 2 · Four of the failures were pins written to fire on exactly this day

These were not stale pins. Each carried its own handover note in its failure message.

**T33's `AC12` named its own deletion condition:** *"pass `createRenewalFailureHandler(navigate)` as the
boundary's `onRenewalFailed`, give it a navigate backed by the router, **and delete this case**. Until then
every behavioural case in this file is a statement about how the hook WILL be called."* The scan found
exactly `['auth/tabSession.ts']`.

It was **not** deleted. Deleting it drops the claim; the case was a placeholder for a test Kimi's phase-11
F1 had asked for at T33 and which *"cannot pass today — nothing constructs it — so it would have to be
added broken."* It can pass today. AC12 now asserts the **one** module that constructs a boundary is
`auth/tabSession.ts`, **and** that it passes the handler as `onRenewalFailed` — the "how", not just the
"where", because a boundary built without the handler leaves a failed renewal going nowhere, which is the
state this file spent eleven tasks waiting to see the end of.

**T40's `AC11` demanded more than a bump:** *"whoever attached this one must show the guard still covers
it."* Extending the list to `[HOME_PATH, ACCOUNT_PATH]` only records that a screen appeared. The demand is
now **discharged**: the gate route is located and both elements asserted to be its descendants, with a
control that a public path is not. A screen attached *outside* the guard would satisfy the list and fail
this — the difference between noticing a change and proving the property survived it.

Finding the gate needed measuring, not assuming: there are **two** pathless routes with children (the root
layout and the gate), so pathlessness alone matched the root and made `toHaveLength(1)` a false alarm. The
gate is identified by owning the authenticated paths.

## 3 · Sign-out now ends the tab's renewal, closing a hole T39 deferred

`signOut.ts`'s header said:

> *"it does not clear the boundary's own pending-renewal map, which lives in a factory closure a
> zero-argument function cannot reach — so a tab that signs out mid-renewal clears its token while the
> boundary may still settle calls that were waiting. **Both belong with whoever wires the boundary up**;
> neither is reachable from here."*

**T55 is whoever wires the boundary up, and that made the claim false.** The boundary is no longer in a
caller's closure but in `tabSession.ts` at module scope, so `resetTabSessionBoundary()` is exactly the
zero-argument call the comment said could not exist. `signOut()` now calls it, **last**, after every clear,
for the same reason the sign-out latch is first: nothing below it can throw and strand a half-cleared tab.

A tab that signs out mid-renewal no longer leaves a boundary that can settle calls against an ended
session — the half-session R22 forbids. No import cycle: `cleanReauth` pulls in `routes`, `accessToken`,
`returnTarget` and `signInNotice`, none of which reach `signOut`.

**This falsified my own comment.** `resetTabSessionBoundary` was written "FOR TESTS… Production never calls
this." It has a production caller. The header now records why the test-only framing was wrong.

`signOutClearsMemoryAndEndsSasSession` then required **six** separate updates — inventory row, length pin,
caller allowlist, `DEFINERS`, derived-count pin — each a different instrument asking a different question
about the same one-line change. `DEFINERS` records the **third** time the same false positive has been
written down: `export function resetTabSessionBoundary(` matches a call-shaped needle, so the module that
*defines* a primitive is reported as one that *calls* it. T36 wrote it down, T39 wrote it down again.

## 4 · A scan's needle was a prefix, not an endpoint

`profileIsReadFromUserinfoAndAccountStatusFromMe` pins that exactly one production file names
`/accounts/me`. Its needle was `/\/accounts\/me/` — which matches `/accounts/me/password`, **a different
endpoint that merely starts with the same characters**. The old needle would have reported the
change-password screen as a second caller of `GET /accounts/me`: a true-looking failure about a claim
nothing had broken.

The needle is now bounded (`(?![\w/-])`), the sibling endpoint gets the same both-bounds treatment, and a
control asserts the *un*narrowed pattern still sees both files — so the narrowed case cannot pass because
the scan went blind.

## 5 · Two cases in the new suite were wrong when first written

**The byte-identical-markup case could not work as written.** React's `useId` counts across mounts, so the
`id`/`for` pairs differ per arrival and four identical screens produce four different strings. T54's
equivalent case had no such problem because its failure state has no form, and so no ids. The comparison
now normalises generated ids — and the **format had to be measured**: the first guess was React 18's
`:r1:`, the regex matched nothing, and the case went on failing with no sign the normalisation was inert.
React 19 emits `_r_m_`. An assertion now checks the replacement actually happened, so a regex that matches
nothing can never again masquerade as a sameness.

**The failure-focus case was vacuous.** It asserted focus was *not* on the heading after a failure — but
arrival puts focus there and jsdom's `.click()` moves focus nowhere, so it passed or failed on where focus
*started* rather than on anything the failure did. The claim is that failure does not **move** focus, so
the case now puts focus somewhere the screen did not choose, fails, and finds it still there.

## 6 · The chrome probes had to move off `/app/account`

Two cases in `unauthenticatedRoutesRedirectToSignIn` used `/app/account` precisely because nothing was
there: *"takes no focus where there is no screen at all"* and *"on a path where the chrome is the whole
page."* Both are repointed at `account/sessions`. This is the **second** time: T174 attached `home` and the
probe moved to `account`; T55 attached `account` and it moves again. Nine paths still have no screen, and
the day the last one is attached the case has no probe left and must be rewritten rather than repointed —
written down now, while the reason is visible.

## 7 · Files

**Created:** `auth/tabSession.ts`, `features/account/ChangePasswordScreen.tsx`,
`features/account/changePasswordRequiresCurrentPassword.test.tsx`.

**Modified (10):** `app/routes.tsx`, `i18n/catalogue.ts`, `auth/signOut.ts`, and seven suites carrying
pins — one more than the freeze's nine, and three of them unpredicted.

## 8 · Carried

`OQ-T53-5` is unchanged and now **blocks** rather than merely annotates: the contract declares only `204`
for `POST /accounts/me/password`, so AC7's uniformity is a contract gap, not L4. **TR86 is declared a
survivor before it runs** — see `05-implementation-plan.md` §4.

**Phase 6 complete.**
