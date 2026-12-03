<!-- MODEL: Claude Opus 5 — Phase 12 (Specification Verification). -->

# frontend · T66 · Phase 12 — Specification Verification

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | every prior artifact, plus the `spec/frontend/` package |
| **Produces** | `artifacts/12-specification-verification.md` |

**Task statement (verbatim, `spec/frontend/tasks.md:132`):**
> 66. **Enrollment shows URI and QR.** Beginning enrollment shows the `otpauth://` URI and a QR code.
> Verifies `enrollmentBeginShowsProvisioningUriAndQr`. Cites R11.

| Gate | Result |
|---|---|
| `vitest run …/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **44 / 44** |
| `vitest run` | **2382 / 2382**, 51 files |
| `tsc --noEmit` · `oxlint src` | exit 0 · exit 0 |
| Harness | **30 / 30** killed, canary killed (5 cases), 0 survivors / 0 broken / 0 disagreements |
| Per-case targeted coverage | **44 / 44** |

---

## 1 · R11 is four clauses, and T66 owns the first

`requirements.md:34-36`:

> R11. WHEN an authenticated user voluntarily enrolls in TOTP, THEN the SPA SHALL **show the `otpauth://`
> URI and QR code**, require a live code to confirm, and then show the 10 recovery codes exactly once with
> an explicit acknowledgement. The SPA SHALL NOT store them afterwards.

| Clause | Owner |
|---|---|
| show the `otpauth://` URI and QR code | **T66 — this task** |
| require a live code to confirm | T67 `enrollmentConfirmRequiresLiveCode` |
| show the 10 recovery codes exactly once, with acknowledgement | T68, T70 |
| SHALL NOT store them afterwards | T69 `recoveryCodesNeverPersistedClientSide` |

AC11 pins all seven excluded tasks by verification name against `tasks.md`, so an exclusion that moves
breaks this suite rather than letting T66 annex it.

## 2 · Traceability matrix

| Requirement / decision | Implemented? | Evidence (`file:line`) | Test? | Missing? | Deviation? |
|---|---|---|---|---|---|
| **R11 c1** — show the `otpauth://` URI | Yes | `features/mfa/MfaEnrollmentScreen.tsx:76` | AC1 (2 cases), AC5 | — | — |
| **R11 c1** — show a QR code **of it** | Yes | `MfaEnrollmentScreen.tsx:71`, `app/ui/QrSymbol.tsx:40-70`, `features/mfa/qr/encodeQr.ts:422` | AC2 (7 cases) — the rendered SVG **decodes back** to the exact URI | — | — |
| **R11** — SHALL NOT store | Yes (nothing persisted) | `MfaEnrollmentScreen.tsx:32-80` holds no storage call | AC7 (2 cases): `Storage.prototype` spy + enumerated source scan | — | T69 owns the *recovery-code* clause; T66 asserts its own non-storage only |
| **L5** — voluntary enrollment **is** the privileged bootstrap path | Honoured — no separate bootstrap UI built | `MfaEnrollmentScreen.tsx:16-19` records why | AC8 (route reachable + gated) | — | — |
| **L6** — generated client only | Yes | `MfaEnrollmentScreen.tsx:41-42` `createAuthApi(tabSessionBoundary(navigate)).POST('/accounts/me/mfa/totp', {})` | AC6 (3 cases): exact path, bearer, **bearer-follows-token control**, and a scan refusing an assembled URL | — | — |
| **L9** — single origin; the secret reaches no second origin | Yes | the QR is encoded **locally**; `encodeQr.ts:3-10` records why a hosted image service is out | AC4 (3 cases), enumerated over DOM **and** source | — | — |
| **L11** — accessibility, i18n, managed focus across MFA steps | Yes | `QrSymbol.tsx:53-54` `role="img"` + catalogue `aria-label`; `MfaEnrollmentScreen.tsx:57-59` focus to heading | AC5 (3 cases), AC9 (3 cases) | — | Tree-wide WCAG conformance is **T135's**, cited in AC11 |
| **L11 / O3** — catalogue-only copy | Yes | `i18n/catalogue.ts:287-300` (`mfa` group, six keys) | AC9: **set equality** of keys used vs declared, plus no literal sentence in any production file | — | — |
| **`'account/mfa'` stops being inert** | Yes | `app/routes.tsx:214` attaches the element inside `RequireSession` | AC8 (2 cases), incl. redirect-to-sign-in **with no request sent** | — | — |
| **Failure handling** — `response.ok` only | Yes | `MfaEnrollmentScreen.tsx:45` | AC10 (4 cases), citing T59's two surfaces by exact assertion | — | `data` is **read**, and permitted: the contract declares a `201` whose body *requires* `provisioningUri` (§4) |
| **Named test** `enrollmentBeginShowsProvisioningUriAndQr` | Yes | `features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` (1211 lines, 44 cases) | — | — | Name matches `package.md:192`; Kimi's Phase 3 proposed a different one and was wrong (Phase 4 F1) |
| **Contract** `POST /accounts/me/mfa/totp` | Exists, unmodified | `contracts/api/auth.yaml:195` | AC6, AC10 | — | **No contract change in this task** |

## 3 · The four frozen risks, and where each landed

| Risk | Outcome |
|---|---|
| **1 — the capacity table is recited and must be verified** | **Derived**, and all twenty versions agree with the published figures; v8 = 152 exactly. The highest-value check in the task, and it is a test case, not a note |
| **2 — the decoder could be wrong and agree with a wrong encoder** | **Realised and caught.** The first `readMask` read positions 4–0 instead of 14–10. The oracle is proven against published format values *before* use; TR-T66-18 keeps that proof load-bearing |
| **3 — mask selection is invisible to AC2** | Closed **twice**: hand-computed penalty figures (Phase 6), then the argmin case (Phase 9). Both were needed — the figures do not imply the selection |
| **4 — `MFA_ISSUER_NAME` is configurable, so assume no default** | Three issuer lengths, crossing the v8/v9 **and** v9/v10 boundaries. Finding the freeze's own table wrong here (178 → **186**) is the direct result |

## 4 · The one deviation from a sibling task's pattern, stated plainly

T59 forbids `data` on its two surfaces. **T66 reads it.** This is not a relaxation: `auth.yaml` declares a
single `204` for both of T59's endpoints, so any body read there reads a field the contract never promised,
whereas this operation declares a `201` whose body **requires** `provisioningUri`. Reading it is the
contract being kept. Everything else T59 forbids is forbidden here, plus `ProblemDetail` and `parseAs`.

The suite states this in place (`:950-956`) rather than shipping a quietly shorter list — because a list
that differs from its precedent without saying so reads as an oversight.

## 5 · LOCKED decisions: no violations

L5, L6, L9, L11 and O2/O3 are all honoured, each with a test above. **No LOCKED decision was deviated from,
silently or otherwise.** No file under `spec/` was modified, and no contract was modified.

## 6 · Spec findings — three stale markers, all confirmed still present

These are **logged, not fixed**: `spec/` is never modified. Each was re-verified today.

| # | Where | What |
|---|---|---|
| **A** | `requirements.md:36` | R11 ends *"Blocked on Q1"*. **Q1 is closed** — struck through at `package.md:333` — and R11's first clause is now built and shipping |
| **B** | `design.md:127-129` | Lists `accounts/me/mfa/totp` under *"Not present in `auth.yaml` (do NOT invent) … Blocked on Q1"*. It **is** present, at `auth.yaml:195`, and T66 calls it. This is the sharpest of the three: a reader following `design.md` would conclude this task cannot be built |
| **C** | `design.md:207` | The `features/mfa/` row is annotated `(R11–R13; Q1)`. The `Q1` is stale |

None blocked the work, because the contract was read directly rather than through `design.md`'s summary of
it. Carried for the owner.

## 7 · Also carried open (not T66's)

`OQ-T57-3`, `OQ-T57-4`, `OQ-T53-5`, `OQ-T55-5`, `FU-T43-2` (the transport helper is now in its **seventh**
copy), `FU-T42-1`, `FU-T56-1`, **`FU-T39-1`** — for which T66 produced a live example: the
`NOT_SESSION_STATE` scan sees 4 module-scope declarations in `encodeQr.ts` where the file holds 6, because
`MUTABLE_AT_MODULE_SCOPE` misses `new Uint8Array(…)` and cannot cross the `=>` in `MASKS`' type annotation
— and T58's two spec findings. Plus the stale *"tasks 56-60's"* cross-references in two test-file comments.

## 8 · The approving principal engineer's four answers

**(1) Is the task fully complete?** Yes. The URI is shown verbatim, the QR is shown, and the QR provably
carries *that* URI — decoded from the rendered SVG, not asserted about the encoder. The route is live and
gated. 44 cases, every one with a targeted mutant.

**(2) Does it satisfy every acceptance criterion?** Yes, AC1–AC11, each mapped above and each measured.

**(3) Does it violate any LOCKED decision?** No.

**(4) Remaining risks?** Three, named honestly:

- **Physical scannability is not proven and cannot be, here.** jsdom has no camera. What *is* proven is
  that the rendered modules decode to the URI, that the error correction satisfies its defining property at
  every version, that the mask is the lowest-penalty one, and that the quiet zone and the contrast are
  right. The remaining gap is one real scanner on one real screen, and it belongs to manual verification.
- **The suite contains a second implementation of QR reading.** That is deliberate and is the strongest
  available instrument, but it is ~250 lines of test-only algorithm that can rot. TR-T66-18/26/27 guard it.
- **`formatBitsOracle` repeats the encoder's BCH(15,5)** — the one place in the file that duplicates rather
  than inverts. Pinned at mask 0 against the published value and at all eight against the independently
  proven reader. Kimi's §4.3 reached the same conclusion.

---

**Verdict: PASS** — R11 clause 1 is implemented, the QR provably carries the URI it claims to, every LOCKED
decision holds, and all 44 cases are backed by a targeted mutant with no survivors.
