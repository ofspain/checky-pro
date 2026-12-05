<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T70 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T70 — Acknowledgement required (R11, final clause) |
| **Verifies** | `recoveryCodesRequireAcknowledgement` |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |

Kimi's Phase 11 **accepts the suite, requires no changes**, and its five gate numbers match Phase 10
exactly. **Two of its claims are wrong** (§4). Everything the spec asks of T70 is built; **five stale
markers in `spec/` and one unconstrained contract field** are recorded, none of them T70's to fix.

---

## 1 · R11, clause by clause

> *R11. WHEN an authenticated user voluntarily enrolls in TOTP, THEN the SPA SHALL show the `otpauth://`
> URI and QR code, require a live code to confirm, and then show the 10 recovery codes exactly once with
> an explicit acknowledgement. The SPA SHALL NOT store them afterwards.* — `requirements.md:34-36`

| clause | owner | state |
|---|---|---|
| show the `otpauth://` URI and QR code | **T66** | closed PASS |
| require a live code to confirm | **T67** | closed PASS |
| show the 10 recovery codes exactly once | **T68** | closed PASS |
| SHALL NOT store them afterwards | **T69** | closed PASS |
| **with an explicit acknowledgement** | **T70** | **this task** |

**R11 is closed by this task.** The grammar decided the design: *"with an explicit acknowledgement"*
modifies **show**, so the acknowledgement is a property of the showing — a state the visitor holds while
the codes are in front of them — not a step that follows it. And **"explicit"** rules out inferring it
from navigation, from a pre-checked control, or from time on the page (D12).

## 2 · Contract conformance

Both operations T70's flow calls are declared, and `auth.yaml` is unmodified by this task:

| | |
|---|---|
| `POST /accounts/me/mfa/totp` | `:195`, `security: [bearerAuth]` |
| `POST /accounts/me/mfa/totp/confirm` | `:225`, `operationId: confirmMfaTotpEnrollment`, `security: [bearerAuth]` |
| `200` → `RecoveryCodesResponse` | `:793`, `required: [recoveryCodes]`, array of string |

**The contract's own description is the authority T69 and T70 both rest on:** *"The 10 single-use recovery
codes. Returned exactly once and never retrievable again."*

### 2.1 · Nothing in the contract can record an acknowledgement — verified, not assumed

Every `Acknowledg…` in `auth.yaml` is `RegistrationAcknowledgement` (`:32`, `:88`, `:107`, `:643`) — a
**response** schema for registration, resend and password-reset request, and **the opposite sense of the
word**: there, the server acknowledges to the visitor. Nothing accepts an acknowledgement *from* one.

**That is what made D2 an elimination rather than a preference.** No endpoint can record it; T69 forbids
storing it; so it cannot survive a remount — and therefore **acknowledging must not remove the codes**,
because a mis-click would otherwise cost ten codes that are *"never retrievable again"*. AC16 writes the
distinction down precisely because the same word means the reverse three lines away in the same contract.

### 2.2 · `recoveryCodes` has no `minItems`/`maxItems` — the "10" is prose

Measured: the array carries **no count constraint**. R11 says ten, the endpoint description says ten, and
**the schema permits any number, including zero.** The SPA is already correct under that reality —
`RecoveryCodeList` renders what it is handed, and T68's missing-codes branch (which T70's AC1 extends to
the gate) covers the empty answer — so this is **not a defect in the client**. It is recorded because
*"the 10 recovery codes"* reads like a guarantee the contract does not make, and T72's regenerate will
read the same field.

## 3 · `spec/` findings — five stale markers

**Q1 was resolved on 2026-10-08** (`package.md:336-339`: T19 built, all four endpoints implemented and
documented in `auth.yaml` with explicit `security: [bearerAuth]`, 90 tests green, *"Closed."*). Five
markers still say otherwise:

| | |
|---|---|
| `requirements.md:36` | R11 — *"Blocked on Q1"* |
| `requirements.md:38` | R12 — *"Blocked on Q1"* |
| `requirements.md:40` | R13 — *"Blocked on Q1"* |
| **`design.md:126-128`** | all four MFA endpoints under ***"Not present in `auth.yaml` (do NOT invent; each blocks what it names)"***, with *"T19 is not built. Blocked on Q1."* |
| `design.md:207` | the `mfa/` folder tagged `(R11–R13; Q1)` |

**`design.md:126-128` is the one that can cause harm.** It instructs a future task **not to invent**
endpoints that have existed since October and asserts T19 is unbuilt. **Five tasks — T66 through T70 —
have now been built against two of those four paths**, and T72 will use a third. A reader who trusted it
would conclude the MFA screens cannot be built at all.

These join the four stale markers T67 logged. **`spec/` is not editable** (standing instruction; the one
exception was appending task 175 at the owner's explicit direction), so they are carried, not fixed.
**Owner action:** strike the three `Blocked on Q1` clauses, move the four MFA endpoints out of
`design.md`'s not-present list, and retag `:207`.

## 4 · Kimi's Phase 11, verified

| | finding | verdict |
|---|---|---|
| §1 | what Phase 10 changed, both cases | ✅ exact, including why a kill count cannot see them |
| §3.2 | `TR-T70-29` inherited is the right resolution | ✅ accepted |
| §3.3 | the canary is live | ✅ accepted |
| §4.1–4.5 | five test-design strengths | ✅ accepted |
| §5.2 | the scope table's home | ✅ as Phase 9 resolved it — the condition is `FU-T70-1` |
| §5.3 | T67's `F6` carried | ✅ **a fifth review has now carried it** |
| **§2** | the manifest — *"38 vitest tests across 17 ACs"* | ⚠️ **its own rows sum to 37; AC14 is 8, not 7** |
| **§5.1** | *"the transport helper is the eleventh copy"* | ❌ **wrong in both directions — §4.2** |

### 4.1 · The manifest sums to 37 against its own stated 38

Derived from the file by stripping comments and counting `it(` per `describe`:

| | AC1 | AC2/3 | AC4 | AC6/7 | AC9 | AC11 | AC14 | AC12 | AC13 | AC15/16 | AC17 | fixture | **total** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| derived | 5 | 4 | 2 | 3 | 2 | 3 | **8** | 3 | 2 | 3 | 2 | 1 | **38** |
| Kimi §2 | 5 | 4 | 2 | 3 | 2 | 3 | **7** | 3 | 2 | 3 | 2 | 1 | **37** |

The missing row is the live-region case Phase 9 added — which §3.1 lists correctly as `TR-T70-43`'s
target. The table and the row list disagree with each other, and the total is recited rather than summed.
**This is the fourth Kimi phase in this package whose arithmetic is wrong while its verdicts are sound.**

### 4.2 · §5.1 repeats a number this task has already measured as false

*"The transport helper is the eleventh copy."* **Measured across `src` on 2026-12-05: 16 definitions of
`installTransport` plus 6 of `installTransportFailure` — 22 definitions in 20 files, 17 distinct bodies.**

And it is **overstated as a claim**, which matters more: fifteen of the sixteen signatures differ, because
each suite answers a different set of operations. Only **5 of 22** definitions are exactly redundant —
three groups of the trivial failure variant and one pair of one-liners. **Centralising it is a design job,
not a deduplication**, and `FU-T43-2`'s own wording has been understating the work while overstating the
duplication. The correction is written into T70's suite beside the helper (commit `11513101`); the
follow-up itself stays open and unacted-on.

## 5 · Gates

| | |
|---|---|
| **Named suite** | **38 / 38** |
| **Whole suite** | **2546 / 2546**, 55 files |
| `tsc --noEmit` | exit 0 |
| `oxlint src` | exit 0 |
| **Harness** | **42 / 42 killed**, 1 canary killed, 0 survivors, 0 broken, 0 disagreements |
| **per-case coverage** | **38 / 38** |
| `spec/` and `contracts/` modified | **no** |

**Phase 12 complete.**
