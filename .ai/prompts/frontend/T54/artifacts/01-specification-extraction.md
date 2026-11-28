<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T54 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

---

## 1 · Business rules

| ID | |
|---|---|
| **R15** | On any failure of `POST /accounts/password-reset` the SPA **SHALL show the uniform failure of R4**. |
| **R4** | *"IF the verification request fails for any reason, THEN the SPA SHALL show one uniform failure message **with a neutral resend action**."* Scoped by its own words to the **verification** request; R15 imports it by reference. |
| **R17** | A server policy/breach rejection is shown **as returned** — **disjoint from this task** by the backend's ordering (Phase 0 §3), not merely out of scope. |

### The one genuine ambiguity: does R4's **action** clause transfer?

R15 says *"the uniform failure of R4"*. R4's uniform failure has **two** parts — a message **and a neutral
resend action**. T53 shipped the message and **no action**, and `catalogue.ts` records the reasoning from
T49: *"`failureAction` is this screen's, because a reset failure does not offer to resend a verification
email."*

**That sentence answers a different question than the one T54 faces.** It explains why the *verification*
action does not transfer. It does not say a reset failure offers **nothing**. A visitor whose reset link is
dead has an obvious next step — request another — and `/app/reset/request` exists and renders (T52).

**This is the task's design question, and it belongs to Phase 3.** Both readings are defensible: that R15
imports only the *uniformity*, or that it imports R4 whole and the "neutral action" must be the reset-request
form. **Phase 0 recorded, and I repeat here, that OQ-T52-3 is the complication** — nothing in the bundle
links to `/app/reset/request`, so adding a link from here would both satisfy R4's shape and close a demo-path
hole, which is exactly the kind of coincidence that should be decided deliberately rather than slipped in.

## 2 · Locked decisions

| ID | How it binds |
|---|---|
| **L4** | Copy, redirects, styling and **timing** identical across bad/expired/used tokens **and** across unknown, locked, suspended, deleted accounts. `agents.md:44` bounds timing to **the SPA's own rendering** |
| **L11** | Managed focus, catalogue-only copy, WCAG AA — and if an action is added, it must be keyboard-reachable with an accessible name |
| **L14** | `/app/reset` as §4c fixes it; **no new route** |
| **L16 / L3** | unchanged — the token is still not storable |
| **L6** | generated client only |

## 3 · Files

### To read / extend

| | |
|---|---|
| `features/account/PasswordResetScreen.tsx` | the failure branch — **I expect no change**, unless Phase 3 adds an action |
| `features/account/passwordResetSuccessSaysSignInOnThisDeviceOnly.test.tsx` | **one case must be retargeted** — §5 |
| `i18n/catalogue.ts` | only if an action is added |
| `verifyFailureShowsOneUniformMessage.test.tsx` | **read, not edited** — the shape to follow |

### New

`features/account/passwordResetFailureUsesSameUniformMessage.test.tsx`.

**If an action is added**, the full T53 pin set returns: the four count-mirroring files, the catalogue
key-set, and the credential table. **If not, this task touches three files.** The difference is large enough
that Phase 2 must not guess — it must state both and let Phase 4 fix it.

## 4 · Dependencies

`POST /accounts/password-reset` (`security: []`, **`204` the only declared response**) · `createPublicAuthApi()`
— whose **optional `rateLimit` parameter is the 429 seam** · primitives `Screen`, `Heading`, `Text`
(+ `TextLink` only if an action is added).

## 5 · The duplicate problem, and how T49 solved it

T53's suite already holds *"shows the uniform failure when the server rejects, and names no reason (R4)"* at
**400**. T54's status loop will cover 400. **That is a duplicate instrument, which T173's rule forbids.**

**The precedent is exact.** After T49 added its nine-status loop, T48's suite did not keep a redundant
failure case and did not delete its coverage — the case was **retargeted** to a claim the loop cannot make:

> `a tokenless arrival and a rejected token render the SAME uniform failure (R4, T49)`

A per-status loop asserts *each* origin renders the uniform copy. It **cannot** assert that two *different
origins* render the **same** thing. T53's screen has **three** failure origins — a tokenless arrival, a
non-`ok` response, and a rejected promise — so the retargeted case has more to say here than it did for
verify.

## 6 · Acceptance criteria

| AC | | Traces |
|---|---|---|
| **AC1** | Every status in the loop renders the **same** failure copy | R15→R4, L4 |
| **AC2** | **429 included**, with its own documented reason — the `RateLimitNotice` seam is unwired and that is luck, not design | T49's landmine |
| **AC3** | The failure **names no reason** — no 'expired', 'already used', 'not found', 'invalid password' | L4 |
| **AC4** | All three failure **origins** render byte-identical markup, and the same focus target | L4, §5 |
| **AC5** | Failure copy comes from the **catalogue**, proven at both ends | L11 |
| **AC6** | The token is **never rendered** in the failure state | L16's instinct |
| **AC7** | **Timing**: no artificial delay on any failure path; the tree-wide timer scan holds it | L4 + `agents.md:44` |
| **AC8** | T53's now-duplicated case is **retargeted**, not left or deleted | T173 |
| **AC9** | **The action question is resolved explicitly**, and whichever way, a case holds it | R4, Phase 3 |
| **AC10** | Whole suite, `oxlint`, `tsc` green | house |
| **AC11** | Every new case fails before its claim is true | house |

## 7 · Tests required

**Named:** `passwordResetFailureUsesSameUniformMessage`.

| | |
|---|---|
| **The status loop** | at minimum T49's nine — `400, 401, 403, 404, 409, 410, 429, 500, 503` — each with the reason it is in the list, not a bare number |
| **Byte-identical across origins** | markup, focus target and region text compared across tokenless / rejected / dropped, over a **guarded baseline** (non-empty, carries the expected text), because a uniformly broken screen also renders identically |
| **A reason vocabulary** | like T53's cross-device list: *expired, already used, not found, no account, too short, breach* — **with a control proving the list catches a real violation** |
| **Must not regress** | T53's suite (after retargeting), the timer scan, T175's census, both route-set pins |

## 8 · Open questions

| | |
|---|---|
| **OQ-T54-1** | **Does R4's "neutral resend action" transfer to a reset failure?** §1. Default if undecided: **no action**, matching what T53 shipped |
| **OQ-T54-2** | If it does — is the action a link to `/app/reset/request`, and does that silently close **OQ-T52-3**? |
| **OQ-T54-3** | **Should this task wire `createRateLimitNotice` into the public client** to make 429 uniformity deliberate rather than accidental? Default: **no** — T49 chose to document the accident and pin it, and widening here would exceed the task |
| **OQ-T53-5 (restated)** | Not a behavioural collision but a **contract gap**: the server distinguishes `INVALID_TOKEN` from `VALIDATION_ERROR` and orders them so they cannot co-occur, yet declares neither. **Task 56's question is whether a client may read an undeclared `type`** |

**No blockers.**

---

**Phase 1 complete. Next is Phase 2 — Task Implementation Brief.**
