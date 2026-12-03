<!-- MODEL: Claude Opus 5 — Phase 4 (Frozen Task Brief). -->

# frontend · T66 · Phase 4 — Frozen Task Brief

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/03-design-challenge.md` (Kimi 2.7) |
| **Status** | **FROZEN** |

---

## 1 · Three of Kimi's claims are wrong, and one would have broken the task

**F1 — the "verbatim" task statement is fabricated in its particulars.** Kimi quotes `tasks.md:118` as
*"Verifies `enrollmentShowsUriAndQr`. Cites R11, L5-L11."* The real line is **132**:

> 66. **Enrollment shows URI and QR.** Beginning enrollment shows the `otpauth://` URI and a QR code.
> Verifies **`enrollmentBeginShowsProvisioningUriAndQr`**. Cites R11.

Wrong line, wrong verification name, wrong citation list. Line 118 is part of the sessions-phase removal
note. **The verification name is the suite's filename**, and `package.md:192` maps
`enrollmentBeginShowsProvisioningUriAndQr` → R11, so adopting Kimi's name would have contradicted the
package. Same class as T58's finding 8.

**F2 — the capacity figure is wrong.** Finding 2 says version 10 byte-mode at EC-M is "approximately 271
bytes". **271 is version 10 at EC-L; at EC-M it is 213.** The recommendation's *direction* survives; its
arithmetic does not.

**F3 — "a reference encoder not used in production" is the wrong oracle.** See §3: two encoders written by
one author share one misunderstanding, and it doubles the work for less assurance.

Findings **5, 6, 7, 8, 11, 12, 13, 14, 15, 16, 17** are accepted as written. Findings 1 and 3 are accepted
with the amendments below; 2 is superseded by measurement; 4's *problem statement* is accepted and its
*remedy* replaced; 9 is accepted with one key added; 10 is accepted and tightened.

## 2 · The version range is measured, not margined

Kimi proposed *"versions 1–25, or up to 40"*. That is a guess where an exact answer exists. The backend
builds the URI at `TotpGenerator.buildProvisioningUri`:

```
otpauth://totp/{issuer}:{uuid}?secret={base32}&issuer={issuer}&algorithm=SHA1&digits=6&period=30
```

- `accountLabel` is **`accountUuid.toString()`** (`MfaService.java:100`) — always a **36-char UUID**, never
  an email, so the label is fixed-length;
- the secret is **20 bytes** (`SECRET_LENGTH_BYTES`) → Base32 is exactly **32 chars**, no padding;
- the issuer appears **twice**, URL-encoded, from `${MFA_ISSUER_NAME:Themistra}`.

**Length = 134 + 2 × len(issuer).** Which gives:

| issuer | length | smallest EC-M version |
|---|---|---|
| `Themistra` (the default) | **152** | **8 — capacity exactly 152** |
| `Checky` | 146 | 8 |
| `Themistra Payments Ltd` | 178 | 9 |
| 24 chars | 198 | 10 |

> **The production default lands exactly on version 8's capacity.** One more character needs version 9, and
> an issuer containing a space percent-encodes to `%20` — three characters per space, twice over. So an
> off-by-one in the capacity comparison (`>` for `>=`) changes the production QR's version or fails
> outright, and the default configuration is the case that exposes it.

**Frozen:** capacity table for **versions 1–20 at EC level M**, smallest-fitting selection, explicit failure
above the range. **The table must be verified against ISO/IEC 18004 Table 7 during Phase 6 — the numbers
above are recited from memory and are exactly the kind of claim this project requires measuring before
committing.** AC3 must include **152 and 153 bytes**, the real boundary.

## 3 · The oracle is a DECODER, not a second encoder

Kimi's finding 4 names the right trap — a self-referential test proves nothing — then recommends a second
encoder. Frozen instead:

| Instrument | Oracle |
|---|---|
| **AC3** encoder correctness | **published ISO/IEC 18004 vectors** for the strings the standard covers |
| **AC2** the rendered QR carries *this* URI | **a decoder written in the test suite**: strip the quiet zone, read format info for the mask, unmask, walk the data-placement path, parse mode indicator + length + payload |

A decoder **inverts** the encoder along a different path, so a consistently-wrong encoder fails it; a second
encoder repeating the author's misreading passes. It also needs **no Reed-Solomon**, because reading back
the data codewords never requires correcting them — which is why this is cheaper than Kimi's remedy as well
as stronger.

## 4 · Frozen decisions

| Decision | Value |
|---|---|
| Suite name | **`enrollmentBeginShowsProvisioningUriAndQr.test.tsx`** (`package.md:192`) |
| QR source | **vendored encoder** (Option A) — `pkce.ts` precedent, no new dependency in a path handling a TOTP secret |
| Output | **inline SVG**; `<canvas>` forbidden (jsdom) |
| EC level | **M** |
| Versions | **1–20**, smallest-fitting, explicit error above |
| Quiet zone | **4 modules**, asserted in the rendered output |
| Call | `createAuthApi(tabSessionBoundary(navigate))`, generated client, exact contract path (L6) |
| Failure | **`response.ok` only** — no typed `error`; the contract declares none |
| Layout | `qr/encodeQr.ts` (pure `string → boolean[][]`), `qr/QrCode.tsx` (matrix → SVG), `MfaEnrollmentScreen.tsx` |
| Catalogue keys | `mfa.enrollmentHeading`, `mfa.provisioningUriLabel`, `mfa.qrAccessibleName`, `mfa.beginFailureMessage`, `mfa.beginSubmitting`, **`mfa.manualEntryHint`** (added: the URI needs a label explaining it is the manual alternative, per finding 11) |
| Focus | on arrival of enrollment data, move focus to the heading (finding 12) |

## 5 · Acceptance criteria (frozen)

1. **AC1** the server's `provisioningUri` is shown verbatim.
2. **AC2** the rendered SVG's matrix **decodes back to that exact URI** (decoder oracle), including a
   4-module quiet zone.
3. **AC3** the encoder matches **published vectors**, and selects versions correctly across the **152/153
   boundary** and at least one longer length.
4. **AC4** **no second origin** — enumerated: no `img[src]`, no `<iframe>`, no `fetch`/`XMLHttpRequest`
   beyond the contract path, no `<link>`/`<script>` added (L9).
5. **AC5** the URI is present as selectable text and the QR carries an accessible name from the catalogue;
   the QR is not the only route to the secret (L11).
6. **AC6** the call uses the generated client with a bearer token, to the contract's exact path (L6).
7. **AC7** **nothing persisted** — enumerated: `localStorage.setItem`, `sessionStorage.setItem`,
   `indexedDB`, `document.cookie`, `navigator.clipboard.writeText`.
8. **AC8** `'account/mfa'` has an element and stays behind the session gate; it stops being inert.
9. **AC9** catalogue-only strings.
10. **AC10** failure from `response.ok` alone, citing T59's two surfaces by exact assertion.
11. **AC11** claims nothing owned by T67, T68, T69, T70, T71, T72 or T135 — cited by exact assertion.

## 6 · Risks carried into Phase 5

1. **The capacity table is recited and must be verified** (§2). Highest-value check in the task.
2. **The decoder is itself code that can be wrong.** It must be proven against a published vector *before*
   being trusted as AC2's oracle — otherwise a wrong decoder and a wrong encoder could agree.
3. **Mask selection** affects the matrix but not the decoded payload. AC2 is therefore mask-agnostic by
   construction, and AC3 must cover mask choice separately or it goes unmeasured.
4. **`MFA_ISSUER_NAME` is environment-configurable**, so no test may assume the default issuer; the length
   is a variable, and §2's table is the evidence.

**Phase 4 FROZEN.** No code written.
