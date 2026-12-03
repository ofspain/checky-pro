<!-- MODEL: Claude Opus 5 — Phase 13 (Closure). -->

# frontend · T56 · Phase 13 — Closure

| | |
|---|---|
| **Task** | **T56 — Breach rejection shows server copy** (R17 clause 1) |
| **Verification** | `breachRejectionShowsServerMessageWithoutClientLookup` |
| **Status** | **CLOSED — PASS** (2026-12-03) |

```
named suite       22 / 22
whole suite     2291 / 2291   (48 files)
tsc / oxlint       0 / 0
harness         12/12 killed · canary killed · 0 survivors · 0 broken · 0 disagreements
coverage        22 of 22 cases hold a targeted kill - nothing excused
```

---

## 1 · What the task changed

A breach rejection now shows **the server's sentence, as returned**, on both screens that can receive one.

| | |
|---|---|
| `contracts/api/auth.yaml` | **amended (owner-approved)** — `400` + `application/problem+json` on three endpoints, and a `ProblemDetail` schema whose `type` carries an **enum** |
| `libs/ts/api-client/src/index.ts` | the two problem-type URIs, beside the generated types whose contract they belong to |
| `frontend/src/api/problemDetail.ts` | **new** — `classifyRejection` → `policy` \| `mismatch` \| `unknown` |
| `ChangePasswordScreen` | three arms where there was one generic line; header rewritten |
| `RegisterScreen` | **its first failure state in forty-two tasks**; header rewritten |
| `i18n/catalogue.ts` | `account.mismatchMessage`; `failureMessage` narrowed to the unknown-rejection fallback |

Six existing suites were updated, two of them narrowed with reasons, one case **rewritten rather than
deleted** per T54's precedent.

## 2 · The task fixed a bug that had shipped

`RegisterScreen` navigated to "Check your email" on a `400`, because **`openapi-fetch` resolves for every
HTTP answer** and rejects only on a parse failure — which `parseAs: 'stream'` prevents. A visitor whose
password was refused was told to check their email for an account that was never created. Measured through
the real route table, not inferred.

**And the obvious repair was wrong.** `response.ok` would have put 409 and 500 on the form, breaking R2's
identical acknowledgement — and a conflict is exactly where that difference would leak that the email
exists. R2 is now held by an **enumeration**: one outcome keeps the visitor on the form, everything else
reaches the same destination. **TR123 is the row that must keep dying.**

## 3 · The discriminator is `type`, not the status

`/accounts/me/password` answers two different failures with the same `400`. A screen keying on the status
cannot tell them apart, and one rendering `detail` unconditionally shows an **empty message** for the
mismatch, which carries a title and no detail. My first committed contract also named URIs the server never
sends (`about:blank#validation-error` against the real `https://checky.pro/problems/…`) — **a wrong
discriminator fails quietly**, falling through to the generic line. Correcting it to an enum made the
branching compile-checked.

## 4 · What the instruments cost, honestly

Three times in this task a needle matched an **explanation** instead of an **instruction** — the
`dangerouslySetInnerHTML` scan, the AC10 header case, and AC8's `parseAs` scan, which the harness caught as
`KILLED/inherited` after I had already fixed the other two. Every scan about what code *does* now strips
comments.

The harness's first run **died one second in and reported nothing for 28 minutes**: a `.replace()` without
an assertion, and a watcher that looked only for success. A watcher must be able to see failure.

Phase 7 excused two cases as *"unreachable by any production mutant"* and a reviewer found a stale header
behind one of them. That exemption holds for **artifacts**, never for **source comments**.

## 5 · Open questions resolved

| | |
|---|---|
| **OQ-T56-5** | mismatch gets its **own** catalogue string — reusing `failureMessage` would make the two 400s indistinguishable |
| **OQ-T56-6** | rendered through `<Text>`; React escapes it, and a markup-carrying `detail` is asserted to render as text |
| **OQ-T56-7** | the password field is **left filled**, so a long passphrase is not discarded |
| **OQ-T56-8** | the screen shows **whatever** the server said; it never matches `detail` for breach vocabulary (TR127) |
| **OQ-T55-6** | closed by the contract amendment's `maxLength: 128` |
| **D-T55-2** | **discharged** — `failureMessage`'s role narrowed to the unknown-rejection fallback (TR132) |

## 6 · Carried forward

- **FU-T56-1** — the contract now declares a `400` + `problem+json` for `/accounts/password-reset` that
  **no screen reads**. Deliberate: R15's uniform failure governs reset (T54), and opening it to server copy
  would reopen that task. Recorded so a later reader does not mistake it for an oversight.
- `OQ-T57-3`, `OQ-T57-4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T43-2`, `FU-T42-1` — unchanged.

**T56 is CLOSED — PASS.** R17 is now complete: clause 1 here, clause 2 in T57.
