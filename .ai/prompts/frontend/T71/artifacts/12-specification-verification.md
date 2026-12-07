<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T71 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T71 — Disable needs password and code (R12) |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/12-specification-verification.md` |

## 1 · R12, verbatim, clause by clause

> **R12.** WHEN an authenticated user with confirmed TOTP asks to disable MFA, THEN the SPA SHALL require
> the current password and a valid TOTP code before calling the disable operation. Blocked on Q1.
> (backend R28)

| Clause | Where it is met | Verdict |
|---|---|---|
| "an authenticated user" | The route is a child of `AuthenticatedLayout`; the call carries a bearer through `tabSessionBoundary`. | **MET** |
| "with confirmed TOTP" | The 409 from `begin` is the signal, and it is the only one this client has — `AccountResponse` carries no MFA field and `amr`/`acr` describe the login, not the enrollment. AC1 covers 409→disable, 201→enroll, other→begin failure. | **MET**, with the limit recorded in the suite header |
| "asks to disable MFA" | §3 — the one reading worth stating. | **MET, as read** |
| "the current password" | `PasswordField`, sent untrimmed as `currentPassword`. | **MET** |
| "and a valid TOTP code" | §2 — the client requires *presence*; the server judges *validity*. | **MET, as read** |
| "**before** calling the disable operation" | **The task's central claim.** AC2's eight cases: no request leaves with either value missing or the code whitespace-only, and the refusal is reported as a local one rather than as a server verdict. Rows 1–5. | **MET** |

## 2 · "a valid TOTP code" — what a browser can and cannot require

A client cannot establish that a six-digit code is valid: validity is a function of a shared secret and the
current time window, and only the server holds the secret. So R12's "require … a valid TOTP code" is met by
requiring the code to be **present and non-blank** before the call, and reporting the server's verdict
afterwards.

This is not a liberty taken here — **it is the same reading T67 applied to R11's "a live code"**, settled
and recorded in `enrollmentConfirmRequiresLiveCode`. The suite says so explicitly rather than leaving the
word "valid" to look satisfied by a length check.

## 3 · "asks to disable MFA" — the screen offers, it does not wait to be asked

**The one conformance reading in this task that a reader could disagree with, so it is stated rather than
assumed.**

An enrolled visitor arriving at `/app/account/mfa` is shown the disable form immediately. There is no
intermediate "Turn off two-factor authentication?" affordance that the visitor must click first, so
"arriving at the MFA management screen while enrolled" is being treated as the ask.

**Why that is defensible:**

- The route is the MFA *management* surface, and for an enrolled account there is exactly one management
  action R12 provides. A screen that offered only a button whose single purpose is to reveal the form
  below it adds a click and no information.
- **Arriving cannot disable anything.** The form requires two credentials and an explicit submit, and
  submitting with either missing sends no request at all (AC2). The destructive act is three deliberate
  steps away, which is what R12's "require … before" is protecting.
- The heading changes to name the action (`mfa.disableHeading`) and focus moves to it (AC8), so a visitor
  who did not come to disable anything is told what screen they are on rather than finding out by reading
  a form.

**Why a reader might still disagree:** a visitor who navigates there to *check* whether MFA is on is
answered with a form for turning it off, and the answer to "am I enrolled?" is only inferable from which
screen they got. Recorded as **`OQ-T71-5`** — if R12 or a later requirement ever asks for a status view,
the explicit affordance is the thing to add, and this is where the decision is written down.

## 4 · Layer and rule conformance

| Rule | Check | Verdict |
|---|---|---|
| **L2** — interactive login is SAS-hosted | The password re-authenticates a management action on an already-authenticated account; it reaches `/accounts/me/mfa/totp` with a bearer, never an authorization endpoint. The credential budget's header now states the three-way distinction (Phase 9). | **MET** |
| **L3 / L16** — the sessionStorage carve-out | Neither credential is written anywhere: behavioural spy, both stores empty, no storage API named in the screen, nothing in the URL. Rows 19, 20, 46. | **MET** |
| **L6** — generated client only | `.DELETE('/accounts/me/mfa/totp')` through `createAuthApi`; no `fetch(` in the screen. Row 48. | **MET** |
| **L14** — the route set in §4c | `/app/account/mfa` is listed there and T71 adds nothing. Row 51 proves the scan can fail. | **MET** |
| **Rule 3** — copy lives in the catalogue | Ten new keys, every one rendered, no sentence spelled in the screen. Rows 45, 47. | **MET** |
| **Layer rule** — screens render through primitives | `PasswordField` and `TotpCodeField`; no bare `<input>`. Row 36. | **MET** |
| **L2 credential budget** — one form per file | One `<Form>` spelling, the budget still permits one, and its reason now names both R11 clause 2 and R12. Rows 35, 50, 53. | **MET** |

## 5 · Two spec defects this phase proved, neither of them T71's to fix

`spec/**` is not mine to edit, so both are recorded here with the measurement that settles them.

### 5.1 R12 still says "Blocked on Q1", and Q1 closed fourteen months ago

`requirements.md:36`, `:38` and `:40` carry **"Blocked on Q1."** on R11, R12 and R13. `package.md:333-339`
resolves Q1 itself: *"**Resolved (2026-10-08): T19 is built, all 14 phases.** … Closed."*

R12 is now **built**, verified by 53 cases and a 52-row table. The marker is not merely stale — it says a
requirement is blocked that this task just delivered.

### 5.2 `design.md:127-129` tells future tasks not to invent four endpoints that five tasks are built on

Verbatim, under the heading **"Not present in `auth.yaml` (do NOT invent; each blocks what it names)"**:

> `accounts/me/mfa/totp` (enroll), `accounts/me/mfa/totp/confirm`, `DELETE accounts/me/mfa/totp`,
> `accounts/me/mfa/recovery-codes`. Specified in backend R22, R23, R28 and auth T19. T19 is not built.
> Blocked on Q1.

**Measured against the contract, not inferred:** `contracts/api/auth.yaml` declares `/accounts/me/mfa/totp`
(with both `post` **and `delete`**), `/accounts/me/mfa/totp/confirm` and `/accounts/me/mfa/recovery-codes`.
Q1's own resolution says the same in package.md. T66, T67, T68, T69, T70 and now T71 are built against
them.

So the block is false in all three of its claims — the endpoints are in `auth.yaml`, T19 **is** built, and
Q1 is **closed** — and the one future task it would mislead is **T72**, whose endpoint
(`POST .../recovery-codes`) is named right there as "do NOT invent".

**Both items belong to the owner's `spec/` sweep.** They have now been carried by six reviews.

## 6 · Kimi's Phase 11 manifest sums to 49 against its own stated 53

Measured per `describe` block from the suite's own JSON report:

| AC | Kimi | Actual |
|---|---|---|
| AC2 | 6 | **8** |
| AC8 | 5 | **6** |
| AC14 | 3 | **4** |
| all others | as stated | as stated |
| **Total** | **49** | **53** |

The verdict is unaffected — the review's reasoning about each AC is sound and its harness reading matches
the run exactly. **It is the fifth consecutive recited table in this pipeline to be wrong**, after T70's
§2 manifest (37 vs 38), `FU-T43-2`'s count (wrong in both directions), my own permitted-hit count (3 vs 6),
and my own Phase 2 claim about `PasswordField`. Derive, then cross-check.

## 7 · Gates

| | |
|---|---|
| Named suite | **53 / 53** |
| Whole suite | **2599 / 2599**, 56 files |
| `tsc --noEmit` | **0** |
| `oxlint src` | **0** |
| Harness | **52 / 52 killed**, canary killed, 0 survivors, 0 broken, 0 disagreements |
| Per-case | **53 / 53 targeted**, 53 own / 0 inherited |

**R12 is met. Ready for Phase 13.**
