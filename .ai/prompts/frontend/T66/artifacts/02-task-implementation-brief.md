<!-- MODEL: Claude Opus 5 — Phase 2 (Task Implementation Brief). -->

# frontend · T66 · Phase 2 — Task Implementation Brief

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/01-specification-extraction.md` |
| **For** | Phase 3 design challenge (Kimi 2.7) |

---

## 1 · This is the first task in five that writes production code

T56–T59 were measurement tasks. T66 adds a screen, a route element, catalogue keys, and — the substance of
it — **a QR encoder**. It is also the task that makes one of the eleven pre-declared authenticated paths
real: `'account/mfa'` has been listed in `AUTHENTICATED_ROUTE_PATHS` since task 40 and inert ever since.

**And it is load-bearing beyond its own requirement.** Per L5, this flow is the *only* path to a confirmed
TOTP enrollment, and `RoleService.assignRole` refuses MERCHANT or ADMIN without one. A broken begin-step
blocks every future merchant.

## 2 · The one real decision: where the QR comes from

L9 already removed the easy option — a hosted QR image service is a second origin, and the provisioning URI
**is** the TOTP secret, so it must never leave the origin. Encoding is local. That leaves two ways:

| | **A — vendor an encoder** *(recommended)* | **B — add a dependency** |
|---|---|---|
| Supply chain | nothing new in the path that handles a TOTP secret | 7th runtime dep, in that path |
| Code | ~200–280 lines: byte mode, one EC level, version selection, SVG | ~10 lines |
| Precedent | **`src/auth/pkce.ts`** — 109 hand-written lines of RFC-7636-cited PKCE, chosen over a dependency, each constant justified against the spec | none in `frontend/` |
| Testability | identical — both verified against **published ISO/IEC 18004 vectors**, not against themselves | identical |
| Failure mode | an unscannable code; silent, and invisible to any assertion about the URI | same |

**Recommendation: A.** The deciding argument is not code volume but the house pattern: `pkce.ts` establishes
that this project implements security-adjacent primitives in-house with the standard cited, and a QR carrying
a TOTP secret sits squarely in that category. Testability does not distinguish them — **both must be checked
against published vectors rather than against their own output**, which is the trap in option B, where
"assert the SVG matches what the library produced" proves nothing.

> **Kimi: challenge this.** The counter-case is real — 280 lines of Reed-Solomon for one screen, where a
> subtle bug yields a code that scans nowhere and no URI assertion notices.

## 3 · Shape

```
frontend/src/features/mfa/
  qr/encodeQr.ts            byte mode, EC level M, versions 1-10, -> boolean[][]
  qr/QrCode.tsx             boolean[][] -> inline <svg>, accessible name
  MfaEnrollmentScreen.tsx   POST, then URI + QR
```

**SVG, never `<canvas>`.** jsdom does not implement canvas, so a canvas QR is unassertable in this suite;
an inline SVG's modules are fully inspectable, which is what lets a test compare the rendered matrix against
a published vector.

**The call** follows `ChangePasswordScreen.tsx:93` — `createAuthApi(tabSessionBoundary(navigate))`, per L6.
The contract declares **no error response**, so failure comes from `response.ok` alone, exactly as T59 pinned
for `verify` and `reset`. Reusing that mechanism keeps a third pattern from appearing.

**Catalogue:** a new `mfa` group (L11 forbids literal copy). Keys for heading, the manual-entry label, the
QR's accessible name, and a failure message.

## 4 · Acceptance criteria

| AC | Claim |
|---|---|
| **AC1** | the server's `provisioningUri` is shown **verbatim** |
| **AC2** | a QR is present and **encodes that exact URI** — verified against a published vector, never against the encoder's own output |
| **AC3** | the encoder is **correct**, tested against ISO/IEC 18004 published vectors |
| **AC4** | **no second origin**: no `img[src]`, `fetch`, or element reaching off-origin; the only request is the contract's own path (L9) |
| **AC5** | the QR is **not the only route to the secret** — the URI is present as the accessible alternative, with the QR carrying an accessible name (L11) |
| **AC6** | the call uses the **generated client** with a bearer token, to the contract's exact path (L6) |
| **AC7** | **nothing is persisted** — no `localStorage` / `sessionStorage` / IndexedDB write of the URI or secret |
| **AC8** | `'account/mfa'` **stops being inert** and stays behind the session gate |
| **AC9** | **catalogue-only strings** (L11) |
| **AC10** | failure is reported from `response.ok`, with no typed `error` read — citing T59's two surfaces |
| **AC11** | T66 claims **nothing** about confirm (T67), recovery codes (T68/T70), persistence of codes (T69), or the tree-wide accessibility gate (T135) — cited by exact assertion |

## 5 · Risks named now

1. **A self-referential QR test proves nothing.** The encoder must be checked against vectors published in
   the standard, not re-encoded and compared to itself. This is the single biggest trap in the task.
2. **An `otpauth` URI's length varies** with issuer and account, crossing QR version boundaries, so version
   selection must be exercised at more than one length — a fixed-version encoder would pass a short-URI test
   and fail in production.
3. **The URI is secret material.** Any copy-to-clipboard, logging, or analytics path is a leak; AC7 and AC4
   must both be enumerations, not spot checks.
4. **jsdom and `<canvas>`** — settled above by choosing SVG, recorded so Phase 6 does not revisit it.
5. **A 201 with no declared failure** means a hostile or proxied error body is possible; the screen must not
   grow an `error` read to handle it (AC10), matching T59.

## 6 · Open question for Phase 3

**OQ-T66-1.** Does the QR need a quiet zone and a minimum module size to be scannable in practice, and is
that a claim this suite can make at all in jsdom? A 4-module quiet zone is required by the standard; module
*size* is a rendering concern a DOM test cannot measure. Proposal: assert the quiet zone in the matrix, and
treat physical size as out of scope with T135 owning visual conformance.

**Phase 2 complete.** No code written.
