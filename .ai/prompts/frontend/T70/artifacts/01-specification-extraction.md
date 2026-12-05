<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T70 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T70 — Acknowledgement required |
| **Consumes** | `artifacts/00-repository-understanding.md` |

Every clause below is quoted from a file read in this phase.

---

## 1 · The clause, and its grammar decides the task

`requirements.md:34-36`:

> *"…and then show the 10 recovery codes **exactly once with an explicit acknowledgement**."*

**"With an explicit acknowledgement" modifies "show".** The requirement is that the *showing* be accompanied
by an explicit acknowledgement. It does **not** say "and then require an acknowledgement before the visitor
may continue".

`tasks.md:136` glosses it as *"The user must acknowledge the recovery codes **before continuing**"*. That is
a reasonable implementation of R11, but it is the task row's reading, not the requirement's words.

**`package.md:195` maps `recoveryCodesRequireAcknowledgement` → R11 and nothing else.** T69 established the
discipline that the verification registry governs what a suite proves, so **R11's wording governs**:
an explicit acknowledgement accompanying the showing.

### 1.1 · "Explicit" is the load-bearing word

It is what makes the clause testable, and it rules things out:

| ruled out | why |
|---|---|
| treating **navigating away** as acknowledgement | that is implicit by construction |
| a **pre-checked** control | the visitor did not act |
| acknowledgement inferred from **time on page** or scroll | not an act of acknowledgement |
| a control whose label does not say **what** is acknowledged | "OK" acknowledges nothing in particular |

## 2 · Nothing can record it, and that is the decisive structural fact

**Measured, there is no endpoint and no permitted storage.**

- `grep -n "acknowledg" -i contracts/api/auth.yaml` returns only **`RegistrationAcknowledgement`**
  (`:643`, referenced at `:32`, `:88`, `:107`) — a **response** schema, system → user. **There is no
  operation for a client to record an acknowledgement.**
- The three MFA operations are the whole surface: `/accounts/me/mfa/totp` (`:195`),
  `/accounts/me/mfa/totp/confirm` (`:225`), `/accounts/me/mfa/recovery-codes` (`:246`).
- **T69 forbids persisting anything about the codes**, and L16's carve-out admits no key for this.

**So the acknowledgement has no durable effect, by design.** It cannot be sent, cannot be stored, and
cannot be remembered across a reload. It exists to make the visitor act deliberately **in the moment**.

### 2.1 · This resolves Phase 0's §6, the question that looked hardest

Phase 0 asked whether acknowledging should remove the codes from the screen, and called neither answer
obviously right. Given §2 it is no longer a close call:

**Acknowledging must NOT remove the codes.** If it did, a visitor who acknowledged prematurely would have
destroyed the only copy — nothing is stored, nothing can be re-fetched, and nothing recorded the
acknowledgement. The control meant to protect against losing the codes would have become the fastest way to
lose them. **The acknowledgement gates what comes next; it does not revoke what came before.**

## 3 · What losing the codes actually costs — stated precisely, not dramatically

`auth.yaml:246-266` is a **POST to regenerate**, `operationId: regenerateMfaRecoveryCodes`, requiring
`PasswordAndTotpRequest` and returning *"10 new single-use recovery codes, replacing every existing one.
Returned exactly once and never retrievable again."*

**There is no retrieval endpoint at all**, which is why "shown exactly once" holds at the contract level.

So the harm is specific: a visitor who loses the codes but **still has their authenticator** can regenerate
(with their password) — that is **T72's** screen. A visitor who loses the codes **and** the authenticator has
no recovery path. The acknowledgement is aimed at the second case, and the suite should say so rather than
implying the codes are the only thing standing between the visitor and lockout.

## 4 · The honest limit, which the suite must state

**A SPA cannot prevent a visitor leaving without saving.** Browser back, closing the tab, typing a URL — and
`beforeunload`, which browsers suppress for pages without interaction and which must not be used to fake a
barrier. **The acknowledgement is a deliberateness device, not a barrier.** T69's "what this suite cannot
do" section is the model for recording it.

## 5 · "Acknowledgement" means the opposite elsewhere in this spec

| | |
|---|---|
| `design.md:54` | *"registration, **its acknowledgement**, … password-reset request and **its acknowledgement**"* — screens confirming to the visitor that the system acted |
| `routes.tsx:47` | `REGISTER_SENT_PATH = 'register/sent'` is one of them |
| `auth.yaml:643` | `RegistrationAcknowledgement`, a **response** schema |

All three are **system → user**. T70's is **user → system**. Same word, inverted direction — so the suite
should name the sense it means, because a reader arriving from `design.md:54` will expect a `.../sent`-shaped
screen and find a control instead.

## 6 · Acceptance criteria derived

| AC | Claim |
|---|---|
| **AC1** | after confirmation the codes render **and** an acknowledgement control renders with them |
| **AC2** | the control is **not** pre-satisfied: the onward affordance is absent until the visitor acts |
| **AC3** | acting on it reveals the onward affordance |
| **AC4** | **the codes stay on screen after acknowledgement** — §2.1 |
| **AC5** | the control's accessible name says **what** is being acknowledged, not "OK" |
| **AC6** | nothing is sent: no request follows the acknowledgement (there is no operation for it) |
| **AC7** | nothing is persisted: no storage write, cookie, `history.state` or channel post — citing T69, not restating it |
| **AC8** | a reload or remount does not remember the acknowledgement, and shows no codes (T68's AC4 half) |
| **AC9** | navigating away is **not** treated as acknowledgement, and no `beforeunload` is registered |
| **AC10** | **no new route** — T68's AC13 stays true |
| **AC11** | the acknowledgement is reachable and operable by keyboard, and focus order puts it after the list |
| **AC12** | T66's, T67's and T68's scope scans still forbid what T70 did not take, and no longer forbid what it did — **via the shared table, `FU-T68-2`** |
| **AC13** | T68's `gates completion on nothing` case is narrowed, not deleted |
| **AC14** | if copy-to-clipboard is built, T69's AC14 snapshot is **narrowed to that file and the gate asserted**, per its own failure message |
| **AC15** | the limits are written down: no barrier, no record, no `beforeunload` (§4) |
| **AC16** | the authority is R11's *"with an explicit acknowledgement"*, and the sense of the word is stated (§5) |

## 7 · Spec findings

**New, and it changes two predecessors' footing:**

1. **`design.md:128` is stale about `/accounts/me/mfa/recovery-codes`.** It lists that path under *"Not
   present in `auth.yaml` (do NOT invent; each blocks what it names)"* — **it is present at
   `auth.yaml:246`**, fully specified, with a request schema and a response. T68 and T69 both asserted that
   no production file *calls* it, which remains correct (regeneration is T72's), but the reason recorded in
   `design.md` is wrong.

Carried, re-measured as still stale: `requirements.md:36` *"Blocked on Q1"*; `design.md:127-129` on the
confirm endpoint; `design.md:207`; and `requirements.md:36`'s count of `10`.

`spec/` is not modified.

**Phase 1 complete.**
