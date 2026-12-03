<!-- MODEL: Kimi 2.7 — Phase 3 (Design Challenge). -->

# frontend · T66 · Phase 3 — Design Challenge

| | |
|---|---|
| **Service** | `frontend` |
| **Task** | T66 — Enrollment shows URI and QR |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/02-task-implementation-brief.md` |
| **Produces** | `artifacts/03-design-challenge.md` |

**Task statement (verbatim from `spec/frontend/tasks.md:118`):**

> 66. **Enrollment shows URI and QR.** After beginning MFA enrollment, the screen shows the provisioning URI and a QR code of it. Verifies `enrollmentShowsUriAndQr`. Cites R11, L5-L11.

---

## Findings

### 1 · The QR encoder decision is the load-bearing design choice
· **Issue:** T66 must encode the QR locally (L9). The brief recommends vendoring an encoder (~200–280 lines) following the `pkce.ts` precedent, rather than adding a dependency.
· **Severity:** **High**
· **Evidence:**
  - `frontend/src/auth/pkce.ts` is 109 lines of hand-written RFC-7636-cited PKCE.
  - L9 prohibits a hosted QR image service because the provisioning URI encodes the TOTP secret and must not leave the origin.
  - QR encoding requires data mode indicators, length bits, Reed-Solomon error correction, module placement, masking, and format/version information.
· **Why it matters:** A subtle bug in 280 lines of Reed-Solomon produces a code that scans nowhere, and no URI assertion catches it. The decision cannot be deferred.
· **Recommended brief amendment:**
  - Ratify **Option A (vendor)** as the frozen choice.
  - Require AC3 to test the encoder against **published ISO/IEC 18004 vectors**, not against its own output.
  - Require AC2 to compare the rendered SVG matrix against the expected encoding of the URI, using the same published-vector-derived oracle.

### 2 · The proposed version range (1–10) may be too small
· **Issue:** Versions 1–10 at EC level M hold up to ~271 bytes of data. A typical `otpauth://totp/` URI can exceed this when issuer or account names are long.
· **Severity:** **High**
· **Evidence:**
  - A minimal `otpauth://totp/Example:alice@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example` is ~70 characters.
  - Long issuer names or URL-encoded account labels can push this well over 100 bytes, and version 10's byte-mode capacity at EC-M is approximately 271 bytes.
  - Exceeding the maximum version causes encoding failure in production.
· **Why it matters:** A fixed or limited version range passes short-URI tests and fails real users. This is risk 2 named in the brief.
· **Recommended brief amendment:**
  - Determine the maximum expected `provisioningUri` length from the contract or realistic examples.
  - Set the encoder's maximum version to cover at least that length with margin (e.g., versions 1–25, or up to 40).
  - Add an AC3 test that exercises version boundary crossing.

### 3 · Version selection must be automatic and input-driven
· **Issue:** The encoder cannot use a fixed version. It must select the smallest version that fits the input at the chosen error correction level.
· **Severity:** **High**
· **Evidence:** Risk 2 in the brief explicitly warns that "a fixed-version encoder would pass a short-URI test and fail in production."
· **Why it matters:** Manual version selection is fragile. The selection logic is part of the encoder's correctness.
· **Recommended brief amendment:**
  - Require the encoder to compute capacity tables for versions 1–N at EC-M and select the smallest fitting version.
  - AC3 must include tests at lengths that require at least two different versions.

### 4 · Self-referential QR tests prove nothing
· **Issue:** The biggest trap in the task is testing the QR by re-encoding the URI and comparing outputs.
· **Severity:** **High**
· **Evidence:** Risk 1 in the brief states this explicitly.
· **Why it matters:** Such a test only checks consistency, not correctness. A buggy encoder can be consistently wrong.
· **Recommended brief amendment:**
  - AC2 must derive the expected QR matrix from the URI using an independent oracle (published vectors or a reference encoder not used in production).
  - AC3 must test the encoder modules against ISO/IEC 18004 Annex I vectors or equivalent published data.

### 5 · SVG is the right output format
· **Issue:** jsdom does not implement `<canvas>`, so a canvas-based QR would be unassertable in unit tests.
· **Severity:** **Positive**
· **Evidence:** The brief already chose SVG, and the existing test infrastructure uses jsdom.
· **Why it matters:** An inline SVG's DOM is fully inspectable, allowing matrix comparison.
· **Recommended brief amendment:** Keep SVG; explicitly forbid `<canvas>`.

### 6 · The call pattern should mirror ChangePasswordScreen
· **Issue:** T66 is the second authenticated screen to call the backend, after ChangePasswordScreen.
· **Severity:** **Positive**
· **Evidence:** `frontend/src/features/account/ChangePasswordScreen.tsx:93` uses `createAuthApi(tabSessionBoundary(navigate))`.
· **Why it matters:** Consistency with the existing authenticated call pattern respects L6 (generated client only) and the tab session boundary.
· **Recommended brief amendment:** AC6 requires the call to use `createAuthApi(tabSessionBoundary(navigate))` and the generated client's exact path.

### 7 · Failure must come from `response.ok` only
· **Issue:** The contract declares no error response for `POST /accounts/me/mfa/totp`. There is no typed `error` to read.
· **Severity:** **Positive**
· **Evidence:** `contracts/api/auth.yaml:201-209` declares only `201`. T59's `VerifyScreen` and `PasswordResetScreen` use the same `response.ok`-only pattern.
· **Why it matters:** A screen that reads `error` would be reading a field the contract does not declare, and would introduce a third failure pattern.
· **Recommended brief amendment:** AC10 requires failure detection from `response.ok` alone and cites T59's two surfaces.

### 8 · `'account/mfa'` must stop being inert
· **Issue:** `AUTHENTICATED_ROUTE_PATHS` already lists `'account/mfa'` but `routes.tsx` attaches no element.
· **Severity:** **High**
· **Evidence:** `frontend/src/app/routes.tsx:120` includes `'account/mfa'`; the conditional at `:201-206` only attaches elements for `HOME_PATH` and `ACCOUNT_PATH`.
· **Why it matters:** This is the central route-level deliverable. A screen that exists but is not routed is unreachable.
· **Recommended brief amendment:** AC8 requires `routes.tsx` to import `MfaEnrollmentScreen` and attach it to `'account/mfa'` inside `RequireSession`.

### 9 · Catalogue keys must be frozen
· **Issue:** L11 forbids literal user-facing copy. A new `mfa` catalogue group is needed.
· **Severity:** **Medium**
· **Evidence:** The brief proposes keys for heading, manual-entry label, QR accessible name, and failure message.
· **Why it matters:** Undecided catalogue keys block implementation and tests.
· **Recommended brief amendment:** Freeze the initial key set:
  - `mfa.enrollmentHeading`
  - `mfa.provisioningUriLabel`
  - `mfa.qrAccessibleName`
  - `mfa.beginFailureMessage`
  - `mfa.beginSubmitting`

### 10 · The URI is secret material; leak channels must be enumerated
· **Issue:** The provisioning URI encodes the TOTP secret. Any copy-to-clipboard, logging, analytics, or storage path leaks it.
· **Severity:** **High**
· **Evidence:** Risk 3 in the brief warns about this.
· **Why it matters:** Spot checks miss leak channels. AC4 and AC7 must be designed as enumerations.
· **Recommended brief amendment:**
  - AC4 enumerates forbidden second-origin channels: `img[src]`, `fetch` to non-backend URLs, `<iframe>`, etc.
  - AC7 enumerates forbidden persistence APIs: `localStorage.setItem`, `sessionStorage.setItem`, `indexedDB`, `navigator.clipboard.writeText` (if used, it must be justified and not transmit off-device).

### 11 · The QR must not be the only route to the secret
· **Issue:** L11 requires the URI to be present as an accessible alternative to the QR.
· **Severity:** **Medium**
· **Evidence:** AC5 in the brief already captures this.
· **Why it matters:** A screen that shows only a QR is inaccessible to screen-reader users and anyone who cannot scan.
· **Recommended brief amendment:**
  - Require the URI to be visible and selectable as text.
  - Require the QR `<svg>` to carry an accessible name (e.g., `aria-label` from catalogue).

### 12 · Focus management across MFA steps needs a starting decision
· **Issue:** L11 mentions managed focus across MFA steps. T66 is the first step.
· **Severity:** **Medium**
· **Evidence:** L11: "managed focus across MFA steps".
· **Why it matters:** When the URI/QR appears, focus should move to a sensible place (e.g., the heading) so screen-reader users are notified.
· **Recommended brief amendment:**
  - Add a focus-move requirement: when enrollment data arrives, move focus to the heading.
  - Defer full tree-wide accessibility conformance to T135.

### 13 · Quiet zone should be asserted in the matrix
· **Issue:** OQ-T66-1 asks about quiet zone and module size.
· **Severity:** **Medium**
· **Evidence:** ISO/IEC 18004 requires a 4-module quiet zone.
· **Why it matters:** A QR without a quiet zone may not scan in practice. Module *size* is rendering and cannot be tested in jsdom.
· **Recommended brief amendment:**
  - AC2 asserts the rendered SVG includes a 4-module light border around the QR matrix.
  - Record physical rendering size as out of scope, owned by T135.

### 14 · Scope exclusions must be explicit
· **Issue:** T66 owns only the first clause of R11. Adjacent tasks own confirm, recovery codes, persistence, disable, regenerate, and tree-wide accessibility.
· **Severity:** **Medium**
· **Evidence:** Phase 1 §1 maps the four R11 clauses to tasks.
· **Why it matters:** T66 must not pre-empt or duplicate later tasks.
· **Recommended brief amendment:** AC11 lists the excluded tasks and cites them by name. T67, T68, T69, T70, T71, T72, T135.

### 15 · The encoder module layout should be testable in isolation
· **Issue:** The brief proposes `qr/encodeQr.ts` and `qr/QrCode.tsx`.
· **Severity:** **Low**
· **Evidence:** Separating matrix generation from rendering allows testing the encoder without React.
· **Why it matters:** AC3 tests the encoder; AC2 tests the rendered output. Mixed responsibilities would force DOM tests for algorithmic correctness.
· **Recommended brief amendment:** Keep the separation. `encodeQr.ts` exports a pure function `string -> boolean[][]`; `QrCode.tsx` maps `boolean[][]` to SVG.

### 16 · The generated client path must be exact
· **Issue:** L6 requires generated client use. The path is `/accounts/me/mfa/totp`.
· **Severity:** **Positive**
· **Evidence:** `libs/ts/api-client/src/generated/auth.ts:909` maps the operation to the response schema.
· **Why it matters:** A hand-written `fetch` would violate L6.
· **Recommended brief amendment:** AC6 asserts the call uses the generated client's `POST /accounts/me/mfa/totp` operation and not a hand-rolled URL.

### 17 · No-storage requirement interacts with recovery-code ownership
· **Issue:** T69 owns "SHALL NOT store recovery codes". T66 must not write the URI to storage "in passing".
· **Severity:** **Medium**
· **Evidence:** Phase 1 §3 notes T66 must not pre-empt T69.
· **Why it matters:** A screen that caches the URI in sessionStorage for convenience would violate R11's no-storage clause.
· **Recommended brief amendment:** AC7 explicitly forbids writing the URI (and any derived secret) to any storage API.

---

## Summary

T66 is the first production-code task after a run of measurement tasks. Its hardest design challenges are:

1. **QR encoder scope and version range** (findings 1–3): vendoring is the right choice, but the version range must cover realistic `otpauth` URI lengths and selection must be automatic.
2. **Correctness testing** (finding 4): the encoder and rendered QR must be tested against published vectors, never against themselves.
3. **Route activation** (finding 8): `'account/mfa'` must finally get an element behind the session gate.
4. **Secret handling** (findings 10, 17): enumerate leak and persistence channels.
5. **Accessibility** (findings 11–13): URI as accessible alternative, focus move, quiet zone in matrix.

The freeze should decide the encoder scope, version range, catalogue keys, and exact leak-channel enumerations before implementation begins.

**Phase 3 complete.** No production or test code changed.
