<!-- MODEL: Claude Opus 5 — Phase 6 (Implementation). -->

# frontend · T66 · Phase 6 — Implementation

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/05-implementation-plan.md` |
| **Produces** | `artifacts/06-implementation.md` |

| Command | Result |
|---|---|
| `vitest run src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **40 / 40 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2378 / 2378 passed across 51 files** (was 2338 / 50 — the 40 are T66's) |

---

## 1 · The capacity table was derived, and it agreed on all twenty versions

This was Phase 5's named highest-value check, and it is the first case in the suite rather than a note in a
commit message. Total codewords come from the module grid — build the symbol, mark every function pattern,
count free modules, divide by eight — then `data = total − ecM` and
`capacity = floor((8·data − 4 − lengthBits)/8)`. The only hand-entered columns are the error-correction
codewords and the block counts at level M, and those two check each other: `ec % blocks === 0` for every
version.

```
derived   14 26 42 62 84 106 122 152 180 213 251 287 331 362 412 450 504 560 624 666
published 14 26 42 62 84 106 122 152 180 213 251 287 331 362 412 450 504 560 624 666
```

**Version 8 came out at exactly 152**, which is the landmark that makes the whole boundary argument real:
the production URI is `134 + 2 × len(issuer)` and the default issuer puts it at exactly 152 bytes. So `>=`
in `smallestVersionFor` is load-bearing, and `>` would push every default deployment to a version 9 symbol
that is larger, different and still perfectly scannable — which is why no visual check could catch it.

## 2 · The frozen brief's own issuer table was wrong, and running it is what found that

The freeze's §2 table said `Themistra Payments Ltd` → **178 bytes → version 9**. Measured, it is **186 bytes
→ version 10**. The error is in the freeze's arithmetic, not the encoder's: it used the issuer's raw 22
characters where the URI carries the **percent-encoded** form, and two spaces become `%20` **twice over** —
`+8`, not `+0`. The freeze's prose warns about exactly this hazard one paragraph above the table that then
ignores it.

This is the third time in this pipeline that a recited table has been wrong where a derived one was
available, and it is the same shape as F2 in the freeze itself (Kimi's "approximately 271 bytes", which was
EC-L). **The fixture is now the most valuable of the three**, because 186 crosses the version 9/10 boundary —
where the character-count indicator widens from 8 bits to 16 — and nothing else in the suite exercises that
widening on a real URI.

## 3 · Three kinds of evidence, because a QR cannot be checked by looking

A symbol with a wrong Reed-Solomon remainder, a wrong mask, or a transposed matrix looks exactly like a
working one. So no single oracle is trusted:

| Evidence | What it pins |
|---|---|
| **Published figures** | byte capacity (20 versions), alignment centres (incl. the irregular v14–v20 run), the worked 1-M example's ten error-correction codewords, and the level-M format information |
| **A decoder** | that the matrix *the screen rendered* carries *the URI the server sent* |
| **Hand-computed arithmetic** | the four mask-penalty rules, which no round trip can see |

`errorCorrectionFor` is exported so the published vector reaches it **directly**. Driving it through
`encodeQr` would only have proved the encoder agrees with itself, and this is the component whose silent
failure is most expensive.

### Why the penalty rules needed their own arithmetic

Changing the mask changes every module and leaves the decoded payload identical. **AC2 is therefore
mask-agnostic by construction**, and without these four grids a broken penalty rule would be entirely
unmeasured — freeze risk 3, and the reason TR-T66-5 has something to kill:

| Grid | N1 | N2 | N3 | N4 | Total |
|---|---|---|---|---|---|
| 21×21 all light | 798 | 1200 | 0 | 100 | 2098 |
| 21×21 checkerboard | 0 | 0 | 0 | 0 | 0 |
| 11×11 all light | 198 | 300 | 0 | 100 | 598 |
| 11×11, finder-like run on row 0 | 184 | 279 | **40** | 90 | 593 |

The last pair isolates N3 to a single contribution of 40. An exact expectation is what makes a disabled rule
fail; `toBeGreaterThan` would not have. The checkerboard is the other end — all four rules scoring zero,
including N4's first five-point band at 50.11% dark.

## 4 · The oracle is proven before it is trusted, and that order already paid

Freeze risk 2 — a wrong decoder and a wrong encoder agreeing — is not hypothetical. The first `readMask`
took the five format data bits from positions **4–0** instead of **14–10** and recovered EC indicator 3 for a
level-M symbol. The encoder was right; the oracle was wrong. Had the round trip run first, the pair could
have agreed and the suite would have reported a clean pass over a broken instrument.

So the order in AC2 is fixed, and each step is a case:

1. **published format values** — level M / mask 0 (which *is* the XOR mask, because its five data bits and
   its BCH remainder are both zero: the one format value statable without reciting a table), and level M /
   mask 5, whose data bits are non-zero so a low-end read returns 0 instead of 5. That second half is what
   makes the first non-vacuous, and it is the exact case the original bug failed;
2. **a corrupted symbol must be refused** — flipping the first module on the placement path corrupts the
   mode indicator, and the decoder throws rather than guessing;
3. **the transpose must not decode to the URI** — TR-T66-7's mutant, and a transposed QR is the one that
   looks most plausible;
4. **only then** the round trip, at every issuer length and at the exact capacity of all twenty versions;
5. **only then** the rendered SVG.

The decoder **reimplements** the function-pattern map rather than importing the encoder's. Sharing that
geometry would hide a bug in which modules the encoder reserves — both sides would skip the same wrong cells
and agree. The duplication is the point.

### The SVG parser refuses geometry it cannot read

`matrixFromSvg` requires every dark module to be exactly one `M{x} {y}h1v1h-1z` **and** requires the matched
substrings to account for the whole of `d`. A parser that skipped what it could not understand would let a
mutant draw anything alongside the modules and still decode cleanly.

## 5 · AC10 drops exactly one entry from T59's forbidden list, and says so

T59 forbids `response.status`, `error`, `data` and `.json(` on its two surfaces — correctly, because the
contract declares only a `204` for both, so **any** body read there reads a field the contract never
promised. This operation declares a `201` whose body **requires** `provisioningUri`, so reading `data` is
the contract being kept rather than broken.

`data` is therefore the one entry dropped, and the suite states why in place rather than quietly shipping a
shorter list. Everything else T59 forbids is forbidden here too, plus `ProblemDetail` and `parseAs` — the
latter because the 201 carries a body that must be parsed, which is the opposite of T55's case.

## 6 · Gaps found while building, and what they cost

**The freeze's issuer table** (§2) — the only defect of substance, and it was in the brief rather than the
code. Caught by the case that asserts the mirrored URI's length instead of assuming it.

Everything else came out clean on the first run, which is itself worth recording honestly: **38 of 40 passed
first time, and both failures were the same fixture error.** That is not a claim of care. It is what happens
when the production half has already been through ten tree-wide instruments — the design-system placement
and the dark-theme contrast bug were both caught there, in Phase 6's production half, by scans that exist
for other reasons.

## 7 · TR-T66-15 is void

Phase 5 planned a row mutating a production import of `decodeQr.ts`. **There is no such file.** A test-only
module under `src/` appeared in the production-tree scan, so the oracle moved inside the suite. The row is
dropped rather than rewritten: a mutant that cannot exist is not a measurement. Phase 7 runs ~17 rows and a
canary.

## 8 · What changed

**Created:** `frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` (40 cases,
AC1–AC11, oracle inlined).

Production code was committed in Phase 6's first half (`e32ac786`) and is **unchanged** by this half.

**Phase 6 complete.** Next: Phase 7's mutation harness, then Phase 8 to Kimi.
