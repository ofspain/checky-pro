<!-- MODEL: Claude Opus 5 — Phase 5 (Implementation Plan). -->

# frontend · T66 · Phase 5 — Implementation Plan

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/04-frozen-task-brief.md` |

---

## 1 · The capacity table is DERIVED, not recited

The freeze flagged the recited table as the task's highest-value check. Rather than hunt for a source to
copy, **compute it**, so the table has to agree with the standard's own arithmetic:

```
dataCodewords(v, M) = totalCodewords(v) − ecCodewords(v, M)
byteCapacity(v, M)  = floor((8·dataCodewords − 4 − lengthBits(v)) / 8)
```
with `lengthBits = 8` for versions 1–9 and `16` for 10–26 in byte mode.

`totalCodewords(v)` is itself derivable from the symbol geometry — modules minus function patterns, divided
by 8 — so the only table entered by hand is **EC codewords per version at level M**. Two independent paths
then have to agree:

1. the derived `byteCapacity`, and
2. the published byte-mode capacity figures.

**A disagreement anywhere is a hard stop, not a nudge** — it means my EC column is wrong, and the encoder
built on it would produce codes that scan nowhere. This is the first thing Phase 6 does, before any
encoder exists.

**The expected landmark:** version 8 at EC-M must come out **152**, because §2 of the freeze measured the
default production URI at exactly 152 bytes. If the derivation says anything else, either the arithmetic or
the measurement is wrong and both get re-checked.

## 2 · Files

**Create**
```
frontend/src/features/mfa/qr/encodeQr.ts          pure: string -> boolean[][]  (byte mode, EC-M, v1-20)
frontend/src/features/mfa/qr/QrCode.tsx           matrix -> inline <svg> + 4-module quiet zone
frontend/src/features/mfa/MfaEnrollmentScreen.tsx POST, then URI + QR
frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx
frontend/src/features/mfa/qr/decodeQr.ts          TEST-ONLY oracle (see §4)
```
**Modify:** `frontend/src/app/routes.tsx` (attach the element), `frontend/src/i18n/catalogue.ts` (six keys).
**Never:** `spec/**`, `contracts/api/auth.yaml`, T59's suites, T58's suite.

## 3 · Encoder, in dependency order

| Step | Content | Gate |
|---|---|---|
| 1 | capacity derivation (§1) | derived == published; v8/M == 152 |
| 2 | Reed-Solomon over GF(256): log/antilog tables, generator polynomial, remainder | a published vector's EC codewords |
| 3 | byte-mode bitstream: mode `0100`, length, payload, terminator, pad `0xEC 0x11` | published vector |
| 4 | block interleaving (group 1 / group 2) | published vector |
| 5 | module placement: finders, separators, timing, alignment, dark module, format + version info | fixed patterns assertable directly |
| 6 | mask selection by the standard's four penalty rules | **own instrument** (see §5 risk 3) |

**`encodeQr.ts` exports a pure function and no React.** Algorithmic correctness is then testable without a
DOM, which is the whole reason for the split (Kimi's finding 15).

## 4 · The decoder oracle, and the order that makes it trustworthy

`decodeQr.ts` is **test-only** and must never be imported by production code — a scan asserts that.

It inverts the encoder: strip quiet zone → read format info → unmask → walk the data-placement path in
reverse → parse mode + length + payload. **No Reed-Solomon**: reading data codewords back never requires
correcting them.

**The order matters and is fixed:** the decoder is proven against a **published vector** *before* AC2 uses
it on the encoder's output. Otherwise a wrong decoder and a wrong encoder could agree, which is risk 2 of
the freeze and would be invisible.

## 5 · Case plan

| AC | Cases |
|---|---|
| **AC3** | derived capacity == published; **v8/M == 152**; published-vector round trip; version selection at **152 → v8** and **153 → v9**; one long input; over-range throws |
| **AC2** | decoder proven on a published vector **first**; then the rendered SVG's matrix decodes to the exact URI; 4-module quiet zone present |
| **AC1** | the `provisioningUri` appears verbatim in the DOM |
| **AC4** | enumerated: no `img[src]`, `<iframe>`, `<link>`, `<script>`, no `fetch`/`XHR` beyond the contract path |
| **AC5** | URI is selectable text; the `<svg>` carries a catalogue-sourced accessible name; both present together |
| **AC6** | generated client, bearer token, exact path |
| **AC7** | enumerated storage APIs all unwritten, spied |
| **AC8** | `'account/mfa'` resolves to an element, and only with a session |
| **AC9** | no literal user-facing copy in the three new production files |
| **AC10** | `response.ok` only; forbidden reads enumerated; T59's two surfaces cited |
| **AC11** | T67/T68/T69/T70/T71/T72/T135 cited by exact assertion |

Fixtures iterate **more than one issuer length**, because `MFA_ISSUER_NAME` is environment-configurable and
no test may assume the default (freeze risk 4).

## 6 · Planned harness rows — mirrored and aimed at the arithmetic

| Row | Mutant | Must kill |
|---|---|---|
| TR-T66-1 | capacity comparison `>=` → `>` | AC3's **152 boundary** — the row the default configuration exposes |
| TR-T66-2 | an EC-codeword table entry off by one | AC3's derivation agreement |
| TR-T66-3 | Reed-Solomon generator degree off by one | the published-vector round trip |
| TR-T66-4 | pad bytes `0xEC 0x11` swapped | published vector |
| TR-T66-5 | mask penalty rule disabled | AC3's mask case |
| TR-T66-6 | quiet zone 4 → 0 | AC2's quiet-zone half |
| TR-T66-7 | SVG renders the transpose of the matrix | AC2's decode (a transpose is still a plausible-looking QR) |
| TR-T66-8 | the URI text node removed, QR kept | AC1 **and** AC5 |
| TR-T66-9 | `aria-label` dropped from the `<svg>` | AC5 |
| TR-T66-10 | a `sessionStorage.setItem` of the URI added | AC7 |
| TR-T66-11 | an off-origin `img[src]` added | AC4 |
| TR-T66-12 | `response.ok` → `response.status === 201` | AC10's positive half |
| TR-T66-13 | the route element detached | AC8 |
| TR-T66-14 | a literal string replaces a catalogue call | AC9 |
| TR-T66-15 | `decodeQr` imported by production | the test-only scan |
| TR-T66-16/17 | a cited T59 assertion renamed; a cited exclusion renamed | AC10, AC11 |
| **canary** | the server returns a different URI than the one asserted | every behavioural case |

`REVERT_PATHS`: `frontend/src` only — no contract mutation this time.
**Every anchor derived from the file, with a single-match preflight over all rows before the run**, re-run
after any later edit to a mutated file (Phase 10's lesson from T59).

## 7 · Order

capacity derivation → encoder steps 2–6 → decoder + its proof → `QrCode.tsx` → screen → route → catalogue →
AC1/AC4–AC11. Gate with `tsc`, `oxlint` and the full suite after each. **Commit before the harness runs.**

**Phase 5 complete.** No code written.
