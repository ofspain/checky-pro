<!-- MODEL: Claude Opus 5 — Phase 1 (Specification Extraction). -->

# frontend · T66 · Phase 1 — Specification Extraction

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/00-repository-understanding.md` |

---

## 1 · The clause T66 owns

R11 has four clauses and **T66 owns only the first**:

| Clause | Unit |
|---|---|
| show the `otpauth://` URI **and QR code** | **T66** |
| require a live code to confirm | T67 |
| show the 10 recovery codes exactly once | T68, T70 (acknowledgement) |
| SHALL NOT store them afterwards | T69 |

So T66's whole subject is: **an authenticated user begins enrollment, and the screen shows the provisioning
URI and a QR code of it.** Nothing about confirmation, codes, or persistence — though T66 must not make any
of those three harder or pre-empt them.

## 2 · Who reaches this screen — resolved by L5, and wider than "voluntary"

L5 settles what would otherwise have been this task's open question:

> *"The bootstrap path is decided: an account enrolls while it still holds only `USER` (the SPA's own
> wizard, no MFA required there, **reachable because T19 only needs an authenticated bearer token, not a
> privileged role**) … **there is no separate "privileged bootstrap" UI; the normal USER-level enrollment
> flow is the bootstrap path.**"*

Two consequences:

1. **The gate is "authenticated", not "has a role".** Any signed-in account can reach it; `routes.tsx`
   already places `'account/mfa'` behind the session gate and that is the whole requirement.
2. **This screen is load-bearing for privilege escalation**, not merely a convenience. `RoleService.assignRole`
   / `assignRoleTemplate` refuse to grant MERCHANT or ADMIN without a confirmed TOTP enrollment already in
   place (`RoleRequiresConfirmedMfaException`, 409), and L5 names this flow as the only path there. A broken
   begin-step blocks every future merchant.

## 3 · Binding rules

| Rule | Obligation on T66 |
|---|---|
| **L6** *Generated client only* | the call goes through `libs/ts/api-client` via `createAuthApi`; **not** `fetch`. The stream (R59) is the single exception and is not this. |
| **L9** *Single origin* | **the QR is encoded locally.** A hosted QR image service is a second origin — and would hand a third party the TOTP secret, since it is encoded inside the URI. |
| **L11** *Accessibility and i18n* | WCAG AA, keyboard operation, **managed focus across MFA steps**, live regions for async results, **catalogue-only strings**. |
| **L10** *Secrets out of the bundle* | not implicated — the URI arrives at runtime — but nothing may bake one in. |
| **R11** no-storage clause | T69's subject; T66 must not write the URI to `localStorage`, `sessionStorage` or IndexedDB in passing. |

**T135** (*"Every Phase 1 screen passes the accessibility checks"*, cites L11) is the accessibility **gate**
and owns tree-wide conformance. T66 complies and does not re-prove it tree-wide.

## 4 · Contract facts that shape the screen

- `POST /accounts/me/mfa/totp`, `security: [bearerAuth]`, → **201** with `{ provisioningUri: string }`
  (`required`). Generated type at `libs/ts/api-client/src/generated/auth.ts:527`.
- **No error response is declared** — the same shape T59 found on `verify-email`. The screen therefore has
  no typed `error` to read, so a failure path must be driven by `response.ok`, exactly as T59's two surfaces
  are. Consistency with the two screens T59 just pinned is the cheapest correct choice.
- `BeginEnrollResponse` carries **no separate secret field** by deliberate contract design: *"Never includes
  the raw secret separately — it is already encoded inside the URI."* So the URI **is** the secret material,
  and anything shown, copied or encoded is handling a secret.

## 5 · Spec findings

> **SPEC FINDING A (carried from Phase 0).** R11, R12 and R13 all read *"Blocked on Q1"*
> (`requirements.md:36`, `:38`, `:40`); Q1 has been **Closed since 2026-10-08** (`package.md:333-339`).

> **SPEC FINDING B — `design.md` contradicts itself, and this is stronger than staleness.**
> `design.md:127-129` lists all four MFA endpoints under **"Not present in `auth.yaml` (do NOT invent; each
> blocks what it names)"**, adding *"T19 is not built. Blocked on Q1."* **L5, in the same document at
> `:29-30`, says the opposite:** *"the self-service endpoints (auth T19) are now built — `POST .../totp`,
> `.../confirm`, `DELETE .../totp`, `POST .../recovery-codes`, **all in `auth.yaml`**."* The contract and
> `package.md` §11 agree with L5. A reader consulting only the endpoint inventory would conclude T66 is
> blocked **and that building it means inventing an endpoint** — the inventory is the more dangerous half,
> because it reads as a prohibition.
> **L5 is authoritative. Recorded, not edited** (`spec/` is never modified).

> **SPEC FINDING C.** `design.md:207`'s tree annotation still marks `mfa/` as `[P1] (R11–R13; Q1)`.

## 6 · Acceptance criteria, drafted for Phase 2

1. Beginning enrollment shows the **provisioning URI** returned by the server, verbatim.
2. A **QR code of that URI** is present, and its data is the URI — not a placeholder, not a different string.
3. The QR is encoded **locally**: no second origin is contacted, no `img` points off-origin.
4. The URI and QR are both reachable by **keyboard**, and the URI is the accessible alternative to the QR
   (L11) — so the QR carries an accessible name and is not the only way to obtain the secret.
5. The call goes through the **generated client** with a bearer token (L6), to the contract's exact path.
6. **Nothing is persisted** — no `localStorage`, `sessionStorage` or IndexedDB write (pre-empting nothing of
   T69, which owns the recovery codes).
7. The screen is behind the **session gate** and `'account/mfa'` stops being inert.
8. **Catalogue-only strings** (L11): no literal user-facing copy in the component.
9. A failure to begin is reported without a typed `error`, i.e. from `response.ok`.

## 7 · Out of scope, to cite rather than re-prove

T67 (confirm), T68/T70 (recovery codes and acknowledgement), T69 (no persistence of codes), T71 (disable),
T72 (regenerate), T135 (tree-wide accessibility gate).

**Phase 1 complete.**
