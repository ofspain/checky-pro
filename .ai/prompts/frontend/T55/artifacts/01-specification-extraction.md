<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T55 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Consumes** | `artifacts/00-repository-understanding.md` |
| **Produces** | `artifacts/01-specification-extraction.md` |

---

## 1 · Business rules

| ID | |
|---|---|
| **R16** | *"WHEN a signed-in user changes their password, THEN the SPA SHALL require the current password and a new password that meets policy."* (backend R11) |
| **R17** | the server's breach/policy message shown **as returned** — **tasks 56 and 57**, same endpoint, not this task |
| **R11** (backend) | the ordering T55 depends on, and **the reason a specific error is correct here** |

### R16 has two halves and they fail differently

| | |
|---|---|
| *"**require** the current password"* | a **structural** claim: the form has a current-password field and the request carries it. Cheap to hold, cheap to keep |
| *"a new password that **meets policy**"* | policy lives on the **server** (`ChangePasswordRequest` has two bare strings, no bounds), so the client cannot judge it. **T45 established the precedent**: client-side length is advisory, the server decides |

## 2 · What T55 implicitly commissions, and the measurement behind that claim

T55's task text is one sentence. **Three things it needs do not exist, and no other task owns any of them:**

| | Measured |
|---|---|
| **`/app/account`** route and screen | **`grep -niE 'account screen\|/app/account'` over all 175 tasks returns nothing.** §4c declares the path; no task builds it |
| **The first production `SessionBoundary`** | the only task mentioning the wiring is **struck-out task 65**. `cleanReauth.ts:14`'s claim still holds |
| **The first authenticated call** | `createAuthApi` has no production caller |

**So this is not scope creep — it is the task's actual floor.** `POST /accounts/me/password` is protected,
`createPublicAuthApi` forbids protected operations in its own comment, and a change-password form must live
on some route. **The owner gate has to ratify that floor explicitly** (OQ-T55-1), because a reader of the
one-line task text would not expect it.

**No ADR is required**: L14 demands one for *"a new **public** route"*, and `/app/account` is authenticated
and already listed verbatim in §4c.

## 3 · Locked decisions

| ID | How it binds |
|---|---|
| **L14** | `/app/account` **exactly** as §4c spells it — no `/app/account/password`, which would be a route the spec does not list |
| **L11** | managed focus, catalogue-only copy, live region for the in-flight state, WCAG AA |
| **L6** | the generated client only — and **here that means `createAuthApi`**, not the public one |
| **L18 / R21** | **at most one renewal per tab** — a boundary is "one per tab", so where it is constructed is a design constraint, not a detail |
| **L16 / L3** | neither password may reach storage or any URL |
| **L4** | **does NOT reach this screen** — see §5 |

## 4 · Files

### New

| | |
|---|---|
| `features/account/AccountScreen.tsx` *(name for Phase 3)* | the `/app/account` screen |
| `features/account/changePasswordRequiresCurrentPassword.test.tsx` | the named suite |
| **the boundary wiring** | location is **OQ-T55-2** — a module, or inside the screen |

### Modified — **expected to be the widest file list since T53**

`app/routes.tsx` (an `ACCOUNT_PATH` and the element) · `i18n/catalogue.ts` · the **four** count-mirroring
pins · `publicRouteSetIsExactlyTheDeclaredSet` (an **authenticated** addition — the first since T42, so its
shape is unverified for this case) · `routesResolveUnderAppPrefixOnly` · `unauthenticatedRoutesRedirectToSignIn`
(a new gated route **must** appear here) · T175's census · the credential scan (a `<Form>` row) ·
**`passwordResetSuccess…`'s catalogue-key count pin if it counts more than its own section** — Phase 2 must
**grep the numbers**, after the OQ-T54-4 amendment was wrong by one file for exactly this reason.

## 5 · The inversion worth stating twice

Eight tasks have trained one instinct: **a specific error message is a leak.** Here it is not.

> `CurrentPasswordMismatchException` → 400 `CURRENT_PASSWORD_MISMATCH`, *"Current password is incorrect"* —
> *"**Not enumeration-sensitive (R11) — the caller is already authenticated as this account.**"*

**L4's uniformity protects an anonymous visitor from learning whether an account exists.** This caller already
holds that account's token. **So "Current password is incorrect" tells them nothing they do not have**, and
a uniform failure here would be a usability loss with no security gain. **A vocabulary case on this screen
would be wrong**, which is the opposite of T54's conclusion on a sibling endpoint.

## 6 · Acceptance criteria

| AC | | Traces |
|---|---|---|
| **AC1** | `/app/account` resolves under `/app` only and is **gated** — no session, no screen | L14, R16 |
| **AC2** | the form has a **current-password** field and a **new-password** field, both `type="password"` | R16 |
| **AC3** | the request is `POST /accounts/me/password` with **both** fields, through **`createAuthApi`** | R16, L6 |
| **AC4** | it carries the **bearer** — the first time anything in production does | L6, R21 |
| **AC5** | submitting with the current password **empty** does not send | R16's "require" |
| **AC6** | a `204` reports success from the catalogue | R16 |
| **AC7** | a **400 `CURRENT_PASSWORD_MISMATCH`** reports that specific failure, **not** a uniform one | R11, §5 |
| **AC8** | neither password reaches storage, the URL, or the DOM as a value | L16, L3 |
| **AC9** | `parseAs: 'stream'` on a `204`, and T175's census row | T175 |
| **AC10** | one `<h1>`, managed focus, live region, primitives only | L11 |
| **AC11** | **exactly one** renewal boundary per tab, wherever it is constructed | L18, R21 |
| **AC12** | suite, `oxlint`, `tsc` green; **every new case fails before the screen exists** | house |

## 7 · Open questions — **one is a genuine gate**

| | |
|---|---|
| **OQ-T55-1** | **Does T55 own the authenticated wiring?** §2 measured that nothing else does, and the task is unreachable without it. **If the owner says no, T55 is blocked** and the wiring needs its own task. *Default if unanswered: yes, the minimum the claim needs* |
| **OQ-T55-2** | **Where is the boundary constructed?** "One per tab" (L18) argues for a module with a singleton, not per-screen construction — but a singleton is global state, which this bundle has avoided |
| **OQ-T55-3** | Is `/app/account` a **hub** (sessions and MFA are separate §4c paths) or only the change-password form? Nothing in `tasks.md` says |
| **OQ-T55-4** | **Does T55 show the server's message for a policy/breach rejection, or leave the whole non-`204` to task 56?** This is **OQ-T53-5 arriving on a second endpoint** — and here the client *can* discriminate, because `CURRENT_PASSWORD_MISMATCH` and `VALIDATION_ERROR` are different `type`s |
| **Carried** | OQ-T53-5 · FU-T52-1 · FU-T43-2 · OQ-T43-9 · FU-T49-1 · FU-T42-1 · **OQ-T33-2, partly closed by this task** |

**One potential blocker: OQ-T55-1.** Everything else has a defensible default.

---

**Phase 1 complete. Next is Phase 2 — Task Implementation Brief.**
