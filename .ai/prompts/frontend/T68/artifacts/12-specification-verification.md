<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T68 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T68 — Recovery codes shown once |
| **Consumes** | `artifacts/11-test-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/12-specification-verification.md` |

Every clause below was **read out of `spec/` and `contracts/` for this phase**, not carried forward from
the brief. `spec/` is never modified; findings are logged.

---

## 1 · Phase 11, verified before acceptance

Kimi recommends accepting the suite with no changes. Its claims were checked because three of its artifacts
in this pipeline have been factually wrong.

| Claim | Verified |
|---|---|
| all fourteen AC case-counts in its §2 table | ✅ **14 / 14 exact** |
| `TR-T68-23` killed by the no-remedy case | ✅ sole witness |
| `TR-T68-30` killed by AC11's catalogue scan | ✅ sole witness |
| `TR-T68-32` killed by AC13's off-origin scan | ✅ sole witness |
| `TR-T68-4` killed by AC6's non-JSON case | ✅ |
| `TR-T68-7` now `KILLED/own` via the source pin | ✅ |

**Two presentational inconsistencies, neither affecting a verdict:**

1. Its §2 table **sums to 37** while the stated total is **38**. The missing case is the top-level fixture
   guard, which belongs to no AC and is absent from the table (though §4.3 discusses it). Measured: 37 in
   `describe`s + 1 top-level = 38.
2. **§5.2 says "AC6 has six cases"** while its own table and the source say **four logical cases**. Six is
   the *vitest test* count — AC6's `it.each` expands to three. The document defines both units in §2 and
   then switches between them.

This is markedly better than its T67 Phase 11, which carried three substantive errors. Recorded as plainly
as those were.

## 2 · R11 — and T68 does **not** satisfy all of it

`spec/frontend/requirements.md:34-36`, read in full:

> *"WHEN an authenticated user voluntarily enrolls in TOTP, THEN the SPA SHALL show the `otpauth://` URI
> and QR code, require a live code to confirm, and then show the 10 recovery codes exactly once **with an
> explicit acknowledgement**. The SPA SHALL NOT store them afterwards."*

R11 is a four-clause requirement spread across five tasks, and **this must be stated plainly rather than
claimed as satisfied**:

| R11 clause | Task | State |
|---|---|---|
| show the `otpauth://` URI and QR | **T66** | done |
| require a live code to confirm | **T67** | done |
| **show the 10 recovery codes exactly once** | **T68** | **done — this task** |
| *with an explicit acknowledgement* | **T70** (`recoveryCodesRequireAcknowledgement`) | **not built** |
| SHALL NOT store them afterwards | **T69** (`recoveryCodesNeverPersistedClientSide`) | not built; partially asserted by AC8 |

`tasks.md:134` scopes T68 to *"The 10 recovery codes appear exactly once"*, which is the third clause
alone. **T68 completes its clause and R11 remains open on two.**

### 2.1 · The requirement states a count the contract does not, and T68 follows the contract

**This is the one place the task deliberately diverges from a requirement's wording.**

- `requirements.md:36` says **"the 10 recovery codes"**.
- `contracts/api/auth.yaml:244`'s `RecoveryCodesResponse` is `required: [recoveryCodes]`, an array of
  string, with **no `minItems`, no `maxItems`, no `pattern`, no `format`**. The `200`'s *description* says
  ten; the schema does not.
- `MfaService.java:38` sets `RECOVERY_CODE_COUNT = 10` — a server constant, changeable without a contract
  change.

**D5 renders what the server sent and asserts no count** (AC2 proves it with 1, 10 and 17). The reasoning:
a client that enforced ten would turn a server sending eight into a visitor who gets **none**, on a
one-shot irreversible operation. Enforcing the number cannot make the server correct; it can only convert
a server fault into total data loss for the visitor.

`TR-T68-3` is the row for the other choice, and it is killed by AC2.

## 3 · Standing rules

| Rule | Text as read | How T68 satisfies it |
|---|---|---|
| `agents.md:58` | *"Recovery codes are shown exactly once."* | AC1/AC2/AC6 (not zero times) and AC4 (not twice, by remount). **The server has no backstop** — `MfaService.confirm` keeps only `Hashing.sha256(rawCode)` and mints only on the atomic transition — so this rule is wholly client-side |
| `agents.md:82` | *"Never log or send to analytics: tokens, PINs, **recovery codes**, API keys, passwords, or PII."* | **AC7**, with a control proving the spies intercept. The only standing rule naming this task's subject outright, and **Kimi's Phase 3 AC list omitted it** |
| `design.md:58-60` **L16** | the sessionStorage carve-out is `state`/`nonce`/`code_verifier`/return target and non-sensitive R29 form input — *"This list is the entire carve-out"* | recovery codes are in neither bucket, so React state is the only place they may live. AC8 asserts it narrowly; T69 owns the full claim |
| `design.md:128` | `accounts/me/mfa/recovery-codes` is **"Not present in `auth.yaml` (do NOT invent)"** | **Measured: no production file names it.** AC14 forbids it, and `TR-T68-11` (a second fetch for the codes) is killed |
| rule 2/3, design-system layer | ARIA and element contracts live inside a primitive; features render no bare elements | `RecoveryCodeList` is the sixteenth primitive; AC12 and the tree-wide census |

## 4 · Contract conformance

| | |
|---|---|
| operation | `POST /accounts/me/mfa/totp/confirm`, `auth.yaml:225-244` |
| declared responses | **`200` only** — so every failure is one line of copy, inherited from T67 |
| `200` body | `RecoveryCodesResponse`, `required: [recoveryCodes]`, array of string |
| T68's read | `response.clone().json().catch(() => undefined)`, then `body?.recoveryCodes ?? []` |

**An unparseable `200` is handled as a success with nothing to show**, not as a failure. The server
confirmed the enrollment atomically before any body existed; reporting failure would be false and would
send the visitor into a retry that answers `409`. `TR-T68-4` is the row for the other choice and is killed
by AC6.

## 5 · Spec findings — logged, not fixed

Three of these were logged by T67 and are **still stale**, now directly contradicting shipped code:

1. **`requirements.md:36` — "Blocked on Q1"** on R11. `auth.yaml:225` declares the confirm operation, T67
   built against it, T68 reads its body. The marker is stale.
2. **`design.md:127-129` — `accounts/me/mfa/totp/confirm` listed under *"Not present in `auth.yaml` (do NOT
   invent; each blocks what it names)"*, "Blocked on Q1".** It **is** present at `auth.yaml:225`. This
   contradicts `design.md:29-30`, which says the self-service endpoints are built and all in `auth.yaml`.
   The same self-contradiction T67 recorded.
3. **`design.md:207`** still annotates `mfa/` as `(R11–R13; Q1)`.
4. **`requirements.md:36` states a count (`10`) that `auth.yaml` does not** — §2.1. New in this phase.

`spec/` is not modified. T66 and T67 set that precedent; the sole prior exception was appending task 175 at
the owner's explicit instruction.

## 6 · Carried follow-ups

| id | |
|---|---|
| **`FU-T68-1`** | copy-to-clipboard for the codes → recommended to **T70**, which owns the acknowledgement gate. Kimi I15's reasoning is better than my own note: building it here would have forced T67's AC8 persistence scan to be narrowed |
| **`FU-T68-2`** | **new.** Three MFA tasks share one scope-exclusion scan, and the pin keeping it honest couples three suites' source text. The fix is to lift the exclusion list into one shared asserted table, not to re-pin per task — a refactor for whoever next narrows it (T69) |
| `FU-T43-2` | **nine** copies of the typed-transport helper; the ninth is the first to answer the begin call differently per case |
| `FU-T67-1` | `useMemo` the QR encode |
| **T67 `F6`** | `WWW-Authenticate` is **not** a CORS-safelisted response header, so T67's D1 degrades silently into the rejected operation-keyed rule on any cross-origin surface. **Carried, unexamined by two Kimi reviews** |
| `OQ-T57-3/4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T42-1`, `FU-T56-1`, `FU-T39-1`, `FU-T07-1`, `R26` | unchanged |

## 7 · Verdict

| | |
|---|---|
| **Named suite** | 48 / 48 |
| **Whole suite** | **2480 / 2480**, 53 files |
| `tsc` / `oxlint` | exit 0 / exit 0 |
| **Harness** | 32 rows · 31/31 killed · canary killed · 0 survivors · 0 broken |
| **Per-case coverage** | 37/38, one argued exemption |
| **R11 clause 3** | **satisfied** |
| **R11 overall** | **open** — clauses 4 and 5 are T70's and T69's |

**Phase 12 complete.**
