<!-- MODEL: Claude Opus 5 — Phase 7 (Self Review + mutation harness). -->

# frontend · T67 · Phase 7 — Self Review and Mutation Harness

| | |
|---|---|
| **Task** | T67 — Confirm needs a live code |
| **Consumes** | `artifacts/06-implementation-notes.md` |
| **Produces** | `artifacts/07-mutation-harness.md`, `artifacts/07-mutation-harness.py`, `artifacts/07-mutation-run.txt` |

The phase prompt names `07-self-review.md`. T66 named this file `07-mutation-harness.md` and this one
follows, because the review's substance *is* the harness: a findings list that nothing tried to falsify is
the kind of document this pipeline has learned not to trust.

| | |
|---|---|
| **Regressions** | **27 / 27 killed** |
| **Survivors** | **none** (one row declared unfalsifiable, and it survived as declared) |
| **Broken rows** | **0** |
| **Disagreements (final run)** | **none** |
| **Canary** | killed, by this task's own suite |
| Named suite | **47 / 47** |
| Whole suite | **2431 / 2431**, 52 files |
| `tsc --noEmit` / `oxlint src` | 0 / 0 |

---

## 1 · What the harness was aimed at

Not the form. The form is the easy half. The task's substance is that **a 401 on one operation has two
unrelated causes and the client must tell them apart by a header**, so the table is built around the four
ways to get that wrong while leaving a screen that looks correct:

| Row | The wrong thing it does | Killed by |
|---|---|---|
| **TR-T67-1** | drops the header term, leaving an **operation-keyed** rule — Kimi's Phase 3 Option A, which the freeze rejected | **exactly two cases**, both AC4's |
| **TR-T67-2** | inverts it: final only when the 401 **is** the resource server | 10 cases |
| **TR-T67-4** | keeps both terms, moves the check **below** the renewal — the right response over a dead tab | 9 cases |
| **TR-T67-5** | keys on the **client** rather than the operation | AC4's scoping case |
| **TR-T67-9** | leaves the declaration in place and stops passing it | 10 cases |

**TR-T67-1 being killed by two cases and nothing else is the most important number in this document.** It
is the row that separates the design the freeze chose from the one it rejected, and the only cases that can
see it are the two AC4 wrote for that purpose:

```
renews, and runs the session-ended path, when the 401 carries a bearer challenge
and the two shapes differ in NOTHING but the header, which is why the header is the test
```

Had either been written as "a 401 shows the failure line", both would have passed under the mutant, and the
suite would have certified a client that tells a visitor with an expired token that their live code is
wrong, forever.

## 2 · Three rows had nothing to kill, and the suite is what changed

Found while writing the table — before the run, which is the only reason the coverage figure means
anything.

| Row | The gap | What was added |
|---|---|---|
| **TR-T67-15** | `body: { code }` instead of `{ code: trimmed }`. The two differ **only** when surrounding whitespace survived the guard, which no case supplied. A visitor pasting a code with a trailing space from a password manager would get a 401 for a code that was live. | AC5 pastes `'  123456  '` and requires `'123456'` on the wire |
| **TR-T67-21** | `aria-describedby` hardcoded to the failure id. AC10's case was **titled** "and at nothing when there is not" and asserted only the failure half. | the negative, on a fresh render, before the visitor has done anything wrong |
| **TR-T67-24** | `type="number"` was caught by a source scan, and nothing measured the behaviour the attribute exists for. | AC10's keyboard case types `'00012345'` and requires it on the wire |

**And the third attribution was wrong, which the run is what revealed.** AC10's leading-zero case does
**not** kill TR-T67-24: jsdom's number input keeps `00012345` verbatim, so the loss — real in a browser —
is not reproducible under this runner. What kills the row behaviourally is AC5's pasted-whitespace case and
AC11's twenty-character non-numeric case, because jsdom **does** reject a non-numeric value on a number
input. The leading-zero case stays as the documented reason for `type="text"` and as a guard against a
future filter, but it is **not evidence for this row**, and the harness header now says so rather than
quietly re-attributing the kill. (This project's standing lesson: every recited table that was later
measured contained an error. Four for four, now five.)

## 3 · The first run disagreed twice, and both were real gaps here

| Row | First run | Why | Now |
|---|---|---|---|
| **TR-T67-5** | KILLED/**inherited** — six boundary suites, 34 cases | every 401 **this** suite produces is on the confirm path, so it could not tell *this operation* from *this client* — and that scoping is half of D1 | AC4 gained a case driven at the client with the real `createSessionBoundary` and a stubbed token source: a 401 on `GET /accounts/me` renews, the same 401 shape on the confirm operation does not. **KILLED/own** |
| **TR-T67-28** (canary) | KILLED/**inherited**, in T66's suite | **the canary was passing by accident.** It edited `mfa.confirmAction`, and this suite compares every rendered string to `en.mfa.*` **by design** — so a catalogue edit changes both sides of the assertion and is invisible to it. T66's literal scan killed it because `'Submit'` happens to appear in `SubmitButton.tsx` | replaced with one AC13 actually reads — the submit control rendering the heading's words. **KILLED/own**, by two cases |

The canary one is worth stating plainly: **a canary that passes by accident proves nothing about the
instrument it exists to check.** This is the project's "a killed mutant can measure nothing" lesson arriving
in the canary slot rather than in a regression row, which is a new place for it.

It also records something true about the suite that is not a defect: **a pure copy edit is invisible here on
purpose.** Comparing a render to `en.mfa.*` is what lets copy change without breaking tests; what holds the
copy itself are AC6's literal assertions on the *claims* the failure line makes (`try again`, `start the
setup again`, and six phrasings that blame the code), AC13's key-set equality, and the tree-wide literal
scans. TR-T67-29 — the failure line rewritten to blame the code — is killed by exactly one case, AC6's, and
that is the right single witness for a claim about what copy must not say.

## 4 · The unfalsifiable row, declared rather than discovered

**TR-T67-3** moves the final-401 check **above** the public check and survives, as declared. No operation is
in both sets, so no response reaches a different branch. The comment at `sessionBoundary.ts:153-156` claims
the order matters; the honest reading is that the claim is about **a reader not having to resolve an
apparent contradiction**, not about behaviour. Declaring it up front is the difference between a documented
non-claim and a survivor that quietly costs a point.

## 5 · Kill breadth, and the rows with a single witness

Per this project's "broken mutants inflate coverage" lesson, breadth is the tell for a mutant that stopped
compiling. Nothing here looks like one: `preflight()` replayed every anchor, no row printed BROKEN, and the
total never dropped below 2431. The two broad rows are legitimately broad — **TR-T67-5** (34) breaks every
boundary suite in the tree because it un-scopes renewal for the whole auth client, and **TR-T67-16** (16)
swaps success for failure, which every state-dependent case sees.

**Ten rows are killed by exactly one case**, and each is a criterion with one honest owner:

| Row | Its single witness |
|---|---|
| TR-T67-5 | AC4's scoping case |
| TR-T67-11 (in-flight guard gone) | AC7's double-submit case |
| TR-T67-15 (raw value sent) | AC5's pasted-whitespace case |
| TR-T67-18 (transport failure reports success) | AC2's transport case |
| TR-T67-20 (focus to heading, not field) | AC10's focus case |
| TR-T67-21 (`aria-describedby` hardcoded) | AC10's describedby case |
| TR-T67-22 (QR and URI stay mounted) | AC12's unmount case |
| TR-T67-25 (`maxLength={6}`) | AC11's source scan |
| TR-T67-27 (`label` loses `htmlFor`) | AC10's label case |
| TR-T67-29 (the failure line blames the code) | AC6's copy case |

**TR-T67-23** (`parseAs: 'stream'` dropped) is worth separating out: its own-suite witness is AC12's
"does not read the response body at all", and it is **also** caught by
`api/generatedClientCallsDoNotParseBodiesTheyNeverRead` and by T66's narrowed `parseAs` claim. That is the
house invariant that found the defect in the first place, still watching it.

## 6 · Self-review findings

Severity is about the visitor, not about tidiness. Nothing here is fixed in this phase — Phase 9 applies
fixes, and three of these are deliberately listed as *no change* with the reason.

### F1 · The confirmed code stays in React state for the tab's lifetime · **MEDIUM**

`features/mfa/MfaEnrollmentScreen.tsx:79` holds `code`, and nothing clears it. On `confirmed` the form
unmounts (D4) but the **component does not** — it renders the success line — so the state survives, and
with it the last TOTP code the visitor typed. AC8 proves the code is never *persisted*; it says nothing
about how long it is *held*.

It is a weaker leak than the provisioning URI the same decision unmounts for: a TOTP code is valid for one
30-second step and the server has already consumed it (`confirmIfUnconfirmed` is a one-shot transition, so
a replay answers 409). But the asymmetry is real — D4 unmounts the URI on the stated ground that a secret
with no remaining use should not stay in the page, and this value has exactly as little remaining use.

**Recommendation (Phase 9):** `setCode('')` alongside `setStatus('confirmed')`, and an AC8 case asserting
the field's value is gone from the tree after success. One line, and it makes the two halves of D4 consistent.

### F2 · The confirm promise has no `live` guard, unlike the begin effect · **LOW**

`:81-97` sets `let live = true` and returns a cleanup that clears it, so a begin reply arriving after
unmount sets no state. `confirm()` at `:132-153` has no equivalent: a reply arriving after the visitor
navigates away calls `setStatus` and `setFailureContext` on an unmounted tree.

React 19 removed the warning this used to produce and the write is harmless, so this is **consistency, not
a defect** — but a reader comparing the two call sites will reasonably ask which one is wrong.

**Recommendation:** no change in Phase 9 unless a reviewer disagrees. A `live` flag in an event handler
needs a ref to survive renders, which is more machinery than the problem justifies; the honest fix is a
comment at the second call site saying the first one's guard is an effect-cleanup concern that an event
handler does not have.

### F3 · `encodeQr(provisioningUri)` re-runs on every render of three states · **LOW**

`:173` calls the encoder inline, so it runs again on each keystroke in the code field — the field is a
controlled input, so every character re-renders the subtree. The encoder walks a version table, builds
Reed-Solomon codewords and masks a matrix eight times to pick one.

**It is pre-existing (T66 wrote that line) and T67 is what makes it matter**, because before this task
nothing on this screen re-rendered. Measured, not assumed: the suite's 46 cases include several that type
8-20 characters and the file runs in roughly the same time as its neighbours, so this is not a correctness
issue and may not even be a perceptible one.

**Recommendation:** `useMemo` keyed on `provisioningUri`. One line, no behaviour change. Flagged for
Phase 9 rather than fixed here.

### F4 · A second `createAuthApi` instance per confirm · **LOW**

`:83` and `:132` each construct a client. The *boundary* is a tab singleton (`tabSessionBoundary`), so the
single-flight renewal R21 requires is intact — which is the property that would have mattered. What is
duplicated is the generated client and its middleware chain.

T66 established the pattern and `ChangePasswordScreen` does the same. **Recommendation: no change** — this
is a project-wide shape, and changing it here would be T67 refactoring a convention it did not set.

### F5 · The post-renewal re-send bypasses `isFinal401` — and that is correct · **VERIFIED NON-ISSUE**

Worth recording because it looks like a hole. `api/sessionBoundary.ts:172` sends the retry straight to
`clientOptions.fetch`, so no middleware sees it and `isFinal401` is never consulted for the second
response. Reasoned through the case that will exist once silent re-auth is built: a visitor's token expires
mid-enrollment, the 401 carries a challenge, renewal **succeeds**, the request is re-sent with a fresh
token — and by then the code may have rolled, so the server answers 401 again, this time with a problem
document. That second 401 reaches the caller directly, `response.ok` is false, and the screen shows the
confirm failure line. **Which is the right answer.** The visitor types the current code and succeeds.

No change needed, and the boundary's existing comment ("a 401 on it is final") already covers it.

### F6 · The header discriminator trusts anything between the client and Spring · **LOW, RESIDUAL**

D1 is *"final iff listed **and** no `WWW-Authenticate`"*, and the second term is a measured property of
Spring's `BearerTokenAuthenticationEntryPoint`. Anything that strips that header on the way back — a proxy,
an edge rule, a CORS-filtered response that does not expose it — turns a genuine token rejection into
"your code was not accepted", which is the failure mode D1 exists to prevent, arriving by a different road.

It is LOW because the SPA is served **same-origin** with the API: `fetch` sees every response header, and
the Cloudflare-to-ALB path in `infra/` strips none. It is worth writing down because **`WWW-Authenticate`
is not a CORS-safelisted response header** — the safelist is `Cache-Control`, `Content-Language`,
`Content-Length`, `Content-Type`, `Expires`, `Last-Modified`, `Pragma` — so the day any surface in this
system calls the auth service cross-origin, that surface needs `Access-Control-Expose-Headers:
WWW-Authenticate` or D1 silently degrades into the operation-keyed rule the freeze rejected. It degrades
**toward** the wrong-sign-out bug being fixed rather than toward a new one, which is the right direction,
but it degrades silently.

**Recommendation:** no code change. Record it as the standing assumption behind D1 and carry it into
Phase 13, so a future deployment change has something to break against.

### F7 · `agents.md` compliance · **CLEAN**

| Rule | Where it bites | Status |
|---|---|---|
| `agents.md:64` — the boundary owns 401 renewal; screens do not reimplement it | the screen has no `catch` for the 401 and no knowledge of renewal | **obeyed**, and it is the reason the fix lives in two files instead of one |
| rule 2 — a primitive's nature is its own contract | `type`, `inputMode` and `autoComplete` are set inside `TotpCodeField`, not passed | **obeyed** |
| rule 3 — a primitive carries no copy | `label` is a `ReactNode` the screen supplies from the catalogue | **obeyed** |
| the feature layer renders no bare element | AC14 asserts zero lowercase tags in the screen | **obeyed** |
| L11 — managed focus across MFA steps | heading on arrival and on success, field on a confirm failure | **obeyed** |
| L14 — no new route | confirm extends the screen at `MFA_PATH` | **obeyed** |
| `spec/` is never modified | four Q1 spec findings logged, none fixed | **obeyed** |

### F8 · Boundary conditions, enumerated · **CLEAN**

| Condition | Behaviour | Measured by |
|---|---|---|
| empty, spaces, tabs/newlines | refused locally, no request | AC5 |
| 20 characters, non-numeric | sent verbatim | AC11 |
| leading zeros | sent verbatim | AC10 |
| surrounding whitespace | trimmed, then sent | AC5 |
| double submit | one request | AC7 |
| retry after rejection | second request, success reachable | AC3 |
| 400 / 401 / 404 / 409 / transport failure | one failure line, retry still possible | AC2, AC6 |
| 401 with a bearer challenge | session ends, as before T67 | AC4 |
| begin fails, then confirm | the form never renders; no confirm path exists | AC13's begin-line case |

Null-safety: `codeRef.current?.focus()` and `headingRef.current?.focus()` are both optional-chained; `data`
is not read at all on the confirm path, so the `data?.provisioningUri ?? ''` shape begin needs has no
counterpart to get wrong. No money types, no transactions, no threads, no consumers in scope.

## 7 · Open questions carried, none opened by this task

`OQ-T33-2` (renewal always rejects) is load-bearing for this task's *reason* and is not T67's to close.
`OQ-T40-1` (`RequireSession` reads the token at render with no subscription) is why AC3 reads the token
directly rather than trusting the route. `FU-T43-2` reaches its **eighth** copy of the typed transport
helper. The four `Q1` spec findings from Phase 1 — `requirements.md:36`, the `design.md:29-30` vs `:127-130`
self-contradiction, `design.md:207` — stay logged and unfixed, because `spec/` is never modified.

## 8 · Verdict

**No production change is recommended by this review except F1**, and that one is a single line
(`setCode('')` on `confirmed`) plus a case, which Phase 9 applies. F3 is a one-line `useMemo` a reviewer may
reasonably want. F2, F4, F5 and F6 are recorded as **no change**, each with the reason, rather than left as
silent judgements.

The mechanism the task exists for is measured by cases that can tell it from the alternative that was
rejected, which was not true of the first draft of this suite and is the thing this phase was for.

**Phase 7 complete. Phase 8 is Kimi 2.7's independent review.**
