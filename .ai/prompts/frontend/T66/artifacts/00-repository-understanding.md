<!-- MODEL: Claude Opus 5 — Phase 0 (Repository Understanding). -->

# frontend · T66 · Phase 0 — Repository Understanding

| | |
|---|---|
| **Task** | **T66 — Enrollment shows URI and QR** |
| **Verifies** | `enrollmentBeginShowsProvisioningUriAndQr` (`package.md:192` → R11) |
| **Cites** | R11 |

---

## 1 · Why T66 and not T60

**Tasks 60–65 are removed in full** — the whole *"Auth & account: sessions"* phase, struck through rather
than deleted so numbers stay stable (`tasks.md:27`: a removed unit keeps its slot, and numbers are cited by
completed artifacts and source comments). The reason is recorded at the phase head: `SessionService.list` /
`revokeOne` / `revokeAll` are entirely `RefreshTokenFamily`-backed, **no family row is ever created for a
`checky-spa` login**, so there is no list to show and nothing for revoke-one or revoke-all to act on either.

Execution position is **document order**, so the next live unit after T59 is **T66**.

## 2 · R11, and the blocker that is already closed

> R11. WHEN an authenticated user voluntarily enrolls in TOTP, THEN the SPA SHALL show the `otpauth://` URI
> and QR code, require a live code to confirm, and then show the 10 recovery codes exactly once with an
> explicit acknowledgement. The SPA SHALL NOT store them afterwards. **Blocked on Q1.** (backend R22, R23)

**Q1 is Resolved and Closed (2026-10-08)** — `package.md:333-339`: T19 is built across all 14 phases, all
four endpoints are in `contracts/api/auth.yaml` with explicit `security: [bearerAuth]`, 90 tests green
including real HTTP integration tests.

> **SPEC FINDING A.** `requirements.md:36` still carries *"Blocked on Q1"* on R11, as do R12 (`:38`) and R13
> (`:40`), and `design.md:129` and `:207` repeat it. `package.md` §11 is authoritative on question status and
> says Closed. **Recorded, not edited** — T66 is unblocked.

T66 is the **first** of R11's four units (T66 URI+QR, T67 confirm, T68/T70 recovery codes, T69 no
persistence), so it owns only the *begin* step.

## 3 · The contract

`POST /accounts/me/mfa/totp` → **201** `BeginEnrollResponse`, `security: [bearerAuth]`:

```yaml
BeginEnrollResponse:
  type: object
  required: [provisioningUri]
  properties:
    provisioningUri:
      type: string
      description: An otpauth:// URI carrying the Base32-encoded secret. Never returned separately.
```

The 201's own description: *"The provisioning URI, for a QR code or manual entry. **Never includes the raw
secret separately — it is already encoded inside the URI.**"* Generated type at
`libs/ts/api-client/src/generated/auth.ts:527`. **No error response is declared** — the same shape as
`verify-email` in T59, and worth the same care: the screen cannot read a typed `error`.

## 4 · Where the screen goes, and what is already there

| Fact | Evidence |
|---|---|
| `'account/mfa'` is listed as session-requiring | `routes.tsx:120`, inside `AUTHENTICATED_ROUTE_PATHS` |
| …but it is **inert** — no element is attached | `routes.tsx:201-206` attaches elements only for `HOME_PATH` and `ACCOUNT_PATH`; every other path returns `{ path }` |
| No MFA source exists | `frontend/src/features/` holds only `account/` |
| No `mfa` catalogue group | `catalogue.ts` groups end at `account`, `shell` |

**This is the same pre-declared-but-inert shape T58 found for `'admin'`** — and T66 is the task that makes
one of those eleven paths real. T66 would be the **third** authenticated element and the **second** that
calls the backend.

**Precedent to follow:** `ChangePasswordScreen.tsx` — *"the first authenticated HTTP call this SPA has ever
made"* (its own header) — reaching the API via `createAuthApi(tabSessionBoundary(navigate))` at `:93`.

## 5 · The QR decision, and the part of it the spec already makes

**There is no QR library.** The six runtime dependencies are `@themistra/api-client`, `i18next`, `react`,
`react-dom`, `react-i18next`, `react-router`. `design.md` says nothing about QR rendering.

**L9 forecloses the easy option.** *"[ALL] Single origin. No per-service URLs. All traffic routes through the
edge path map."* A hosted QR image service (`api.qrserver.com`, Google Charts) is a second origin, so it is
out — and it would be out on the merits anyway, because **the provisioning URI carries the TOTP shared
secret**, which is exactly what must not be handed to a third party. The QR must be encoded **locally**.

What remains open is **library versus vendored encoder**, and it is the one genuine decision in this task:

| Option | Against |
|---|---|
| add a small dependency-free encoder | the 7th runtime dep in a deliberately lean, security-focused SPA |
| vendor/write an encoder | Reed-Solomon ECC and masking; **a subtly wrong encoder yields an unscannable code that a test asserting the URI would not catch** |

**Resolved at Phase 4** with the rationale recorded in the frozen brief, per the standing pattern. Flagged
here because it is consequential and the owner may wish to weigh in before then.

## 6 · What T66 must not do

- **Not store the URI or secret** — R11's no-storage clause is T69's subject, but nothing here may violate
  it, and `localStorage`/`sessionStorage`/IndexedDB are all off limits for it.
- **Not show recovery codes** — that is T68/T70. T66 ends at the URI and QR.
- **Not confirm** — T67 owns the live-code requirement.
- **Not edit `spec/`.** Spec finding A is recorded, not fixed.

## 7 · Carried in

Open items unchanged by T66: `OQ-T57-3`, `OQ-T57-4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T43-2`, `FU-T42-1`,
`FU-T56-1`, and T58's two spec findings.

**Phase 0 complete.**
