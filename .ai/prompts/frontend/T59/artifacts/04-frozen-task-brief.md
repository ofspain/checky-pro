<!-- MODEL: Claude Opus 5 — Phase 4 (Freeze Task Brief). -->

# frontend · T59 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T59 — Identical across token states |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7, 15 findings) |
| **Status** | **FROZEN** — 2026-12-03 |

All fifteen findings were checked against source before acceptance. **Fifteen accepted, none rejected** —
the first clean board in this run, and two findings corrected my plan rather than confirming it.

---

## 1 · Verified before accepting

| Claim | Result |
|---|---|
| F1/F15: both screens settle on `response.ok` only | **confirmed** — `VerifyScreen.tsx:129-132` is `.then(({ response }) => { setStatus(response.ok ? 'success' : 'failure'); }, () => { setStatus('failure'); })`; `PasswordResetScreen.tsx:81` the same shape |
| F15: verify POSTs on **mount**, reset on **submit** | **confirmed** — verify's POST is inside a `useEffect` |
| F6: the catalogue keys exist | **confirmed** — `verify: [heading, success, failureMessage, failureAction]`, `passwordReset: [heading, passwordLabel, submit, submitting, success, successAction, failureMessage, failureAction]` |

**And the verification strengthened F6 beyond what it claimed.** Neither group has a `failureHeading`: the
**heading is shared with the idle state**. So an outcome marker built on the heading would be satisfied by an
idle screen — exactly the vacuity T58 hit twice. **FROZEN: the marker is `failureMessage` (with
`failureAction`), never the heading.**

## 2 · Two findings corrected my plan

**F10 — the canary.** Phase 2 inherited T58's "never submit" canary. That would not touch `verify`, which
POSTs on mount, so the canary must control the **response**, not the submit. **FROZEN: the canary answers
every token state with `ok: true`.**

Which forces a second decision F10 did not reach: under that canary, three identical **successes** are still
identical, so a bare equivalence would pass. **FROZEN: AC1 asserts identity *and* that each arrival reached
the failure marker, in the same case** — the end state T58 arrived at only after its Phase 9. AC1b is kept
as the named half, not a separate case.

**F3 — the contract asymmetry.** AC3 splits:

- **AC3a** — `verify-email` declares **exactly one response (`204`) and no reachable `ProblemDetail`**. The
  claim is the *absence*, since the screen's `response.ok` branch is the entire defence.
- **AC3b** — `password-reset` declares exactly `204` and `400`, with an enum of two values naming no token
  state.

## 3 · Accepted, and what each fixes

| # | Finding | Effect |
|---|---|---|
| 1 | indistinguishable by construction | **AC4 is the central AC** — "by construction" reassures only until someone adds an `error.title` read |
| 2 | enumerate, don't blanket-scan | **OQ-T59-1 resolved:** forbid `response.status`, `error`, `error.type`, `error.title`, `error.detail`, `data`, `.json(`, `classifyRejection`; **plus a positive assertion that `response.ok` is read**, so deleting the branch fails |
| 4 | no AC9 analogue | stated in the suite header **and** as a comment, so a reader comparing T58 and T59 does not go looking for one |
| 5 | fixtures differ in a body the screen ignores | `TOKEN_STATES`: three `ProblemDetail` bodies whose `detail` names bad / expired / used; distinctness gate **first** |
| 7 | cite, don't re-run | **AC7** cites both suites by exact assertion for status-uniformity, tokenless and empty-token arrivals |
| 8 | cite T58's boundary | **OQ-T59-2 resolved:** cite by exact assertion (T173), so a rename is visible here |
| 9 | mirror the rows | **planned from the start**: TR-T59-1/2 (body read), TR-T59-3/4 (timer), one per surface |
| 11 | styling: presence **and** sameness | **AC5**, with a positive control — three empty arrays are perfectly identical |
| 12 | the clock control | **AC6** carries a `DeferredSentence` control proving the assertion can fail |
| 13 | measurement-only | **LOCKED:** any non-uniformity is a **finding**; production changes only on explicit owner approval |
| 14 | the name is free | suite is `identityErrorsIdenticalAcrossTokenStates.test.tsx` |
| 15 | two different triggers | two helpers: `arriveAtVerify(token)` and `submitReset(token)` |

## 4 · OQ-T59-3 resolved — the surfaces have different *opportunity*

`verify-email` declares no failure response, so openapi-fetch's typed `error` is effectively `never` there:
**verify could not read a problem document even if it tried.** `password-reset` declares a `400` with
`ProblemDetail`, so reset **could** and chooses not to.

**FROZEN: AC4 states this asymmetry rather than reading identically for both.** A claim phrased the same way
for each would credit `verify` with a restraint the contract already enforces, and would hide that **reset is
the surface where the property is a real decision** — the one to watch if the contract ever grows.

## 5 · Frozen acceptance criteria

| AC | Claim |
|---|---|
| **AC1** | each surface produces an **identical outcome** — copy, redirect target, DOM shape, styling — for bad, expired and used, **and each arrival reached `failureMessage`** |
| **AC2** | the three fixtures are **genuinely three**, each `detail` naming its own state and no other's, asserted first |
| **AC3a** | `verify-email`: exactly one declared response, no reachable `ProblemDetail` |
| **AC3b** | `password-reset`: exactly `204` + `400`, enum of two values naming no token state |
| **AC4** | neither screen reads anything but `response.ok` — enumerated forbidden list, comments stripped, positive `response.ok` assertion, **and the opportunity asymmetry of §4 stated** |
| **AC5** | styling identical across the three states **and non-empty**, with a control |
| **AC6** | each outcome reached **with the clock at zero**; no lockout timer; `DeferredSentence` control |
| **AC7** | both existing suites **cited by exact assertion** |
| **AC8** | **T58's boundary cited by exact assertion** — account states are T58's, token states T59's |

## 6 · Files

**Create:** `frontend/src/features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx`
**Modify:** none expected.
**Never:** `spec/**` · `contracts/api/auth.yaml` · the two existing uniformity suites · T58's suite · T29's
suite. **T58's spec finding B stands** — T29's AC4 `describe` title contradicts its body since T173 landed;
do not inherit that staleness when citing.

**Phase 4 complete. The brief is FROZEN.**
