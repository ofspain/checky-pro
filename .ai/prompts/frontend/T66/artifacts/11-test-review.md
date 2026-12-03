<!-- MODEL: Kimi 2.7 — Phase 11 (Test Review). -->

# frontend · T66 · Phase 11 — Test Review

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Model** | Kimi 2.7 |
| **Consumes** | `artifacts/10-mutation-harness-rerun.md`, implementation and test sources |
| **Produces** | `artifacts/11-test-review.md` |

## Verification performed

| Command | Result |
|---|---|
| `vitest run src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` | **44 / 44 passed** |
| `tsc --noEmit` | **exit 0** |
| `oxlint src` | **exit 0** |
| `vitest run` | **2382 / 2382 passed**, 51 files |
| `python3 -I .ai/prompts/frontend/T66/artifacts/07-mutation-harness.py` | **30 / 30 regressions killed**, 1 canary killed (5 cases), **0 survivors**, **0 broken**, **0 disagreements** |

The whole-suite and harness results match the Phase 10 rerun claim exactly.

---

## 1 · What the suite is trying to prove, and why it needs three strategies

T66 owns a simple screen: begin MFA enrollment, show the `otpauth://` URI, render a QR code of it. The test file is long because the artifact whose correctness matters — the QR symbol — is the one thing in the bundle a human cannot check by looking. A wrong Reed-Solomon remainder, a wrong mask, or a transposed matrix still looks like a QR code and may or may not scan.

The suite therefore stacks three independent strategies:

1. **Published figures** (capacity table, alignment centres, the worked 1-M EC example, format-info values).
2. **A decoder oracle** that reimplements function-pattern geometry rather than importing it from the encoder.
3. **Hand-computed arithmetic** for mask penalty and the bitstream/pad layout, because round trips are blind to both.

This structure is correct, and the order is load-bearing: the oracle is proven against published values, then shown to reject corruption and transposition, and only then used for round trips.

## 2 · Strengths of the test design

### 2.1 The decoder is independent

`reservedMap`, `placementPath`, `readFormat`, `readMask`, and `decodeQr` are written from the standard rather than copied from `encodeQr.ts`. Sharing the function-pattern map would hide a bug where both sides skip the same wrong cells. The test file explicitly calls this out, and the mutation harness confirms it: TR-T66-7 (transpose) and TR-T66-20 (wrong block interleaving) are killed only because the decoder inverts the pipeline along a different path.

### 2.2 The oracle is proven before it is trusted

The `PROVES the oracle against published format information before using it` case uses synthetic grids with the published level-M format values for masks 0 and 5. Mask 5 is the non-vacuous half: the first version of `readMask` read the five data bits from positions 4-0 and returned EC indicator 3 for level M. The case would catch that regression. TR-T66-18 reverts exactly that bug and is killed.

### 2.3 Mask penalty is tested with hand-computed grids

Round trips are mask-agnostic by construction. The four small grids in the mask-penalty case isolate the four rules and assert exact scores. TR-T66-5 disables the finder-like-pattern penalty and is killed here. This is the only way to measure a broken penalty rule.

### 2.4 Pad bytes are pinned

Swapping the two pad codewords is invisible to every round trip because the reader stops after `length` bytes. The `packs the bitstream and the pad codewords exactly as the standard lays them out` case decodes the full codeword sequence for a one-byte payload and asserts the alternating `0xEC`/`0x11` sequence. TR-T66-4 is killed only by this case.

### 2.5 Error-correction bytes are verified across all versions

The decoder needs no Reed-Solomon, so every round trip is blind to EC codewords. Phase 9 added the syndrome case: for every version 1-20, it splits each block into data and EC codewords and evaluates the full codeword polynomial at each generator root. This is the decoder-side defining property of a valid Reed-Solomon codeword, not a recomputation of the encoder's algorithm. TR-T66-32 (generator wrong above degree 10) is killed only by this case.

### 2.6 Mask selection is verified, not just asserted

Phase 9 also added the mask-selection case. It rebuilds the symbol under each of the eight masks, checks that rebuilding with the applied mask reproduces the original grid byte-for-byte (including the dark module), and asserts the applied mask has the lowest penalty score among the eight. This stops an encoder that always picks mask 0. TR-T66-31 is killed only by this case.

### 2.7 The rendered SVG is read back into a matrix

`matrixFromSvg` parses the `<path d="...">` attribute, refuses geometry it does not understand, and reconstructs the module grid. This tests what a scanner would see, not a convenience attribute. TR-T66-6 (no quiet zone) and TR-T66-7 (transpose) are killed here.

### 2.8 Security properties are enforced as enumerations, not spot checks

- **AC4** enumerates elements that could fetch or leak to another origin (`img`, `iframe`, `script`, etc.) and scans production source for off-origin patterns.
- **AC7** spies on `Storage.prototype.setItem`/`removeItem`, checks cookies, and scans source for persistence APIs.
- **AC6** asserts the path is declared through the generated client and not assembled as a template literal.

These are the right shapes for security claims: exhaustive rather than illustrative.

### 2.9 Catalogue-only strings are enforced with set equality

AC9 asserts the set of `t('mfa.*')` keys used in the screen equals the set declared in `en.mfa`, that no literal sentence appears in production files, and that every declared key reaches the screen or the symbol's aria-label. This is stronger than a simple "no literals" scan.

### 2.10 Scope exclusions are cited by verification name

AC11 lists T67/T68/T69/T70/T71/T72/T135 by verification name and asserts each still appears in `spec/frontend/tasks.md`. It also scans the screen for recovery/confirm/disable/regenerate patterns and asserts only one `POST` call. This prevents T66 from quietly annexing later tasks.

## 3 · Phase 10 additions close real gaps

The Phase 10 rerun added two rows and two cases, moving coverage from 42/42 to 44/44:

| Gap | New case | New row |
|---|---|---|
| Encoder could always pick mask 0 and pass every round trip | `chooses the mask with the LOWEST penalty, not merely a valid one` | TR-T66-31 |
| EC codewords for versions 2-20 were never read | `produces error-correction codewords that satisfy the Reed-Solomon syndromes, at every version` | TR-T66-32 |

Both new rows kill exactly one case each, in T66's own suite, with no collateral. That is the right result: a broad kill would have meant the mutant was reaching something other than the intended criterion.

## 4 · Minor observations, not defects

### 4.1 The file is large

At ~1200 lines, this is one of the larger test files in the frontend. The length is justified: QR encoding is a self-contained algorithm with many invariants, and the test file includes a full decoder, GF(256) tables, SVG parser, and screen tests. The structure (AC3 encoder, AC2 decode, AC1/AC5-AC11 screen) keeps it readable.

### 4.2 Comments are extensive

Many cases have multi-line block comments explaining why they exist. This is appropriate for an arithmetic-heavy domain where the motivation is not obvious from the assertion alone. The comments are kept honest by the fact that the mutation harness can kill the claims they make.

### 4.3 `formatBitsOracle` duplicates the encoder's BCH

The mask-selection case repeats the encoder's BCH(15,5) in `formatBitsOracle`. This is acknowledged in the file and mitigated by two pins: mask 0 against the published XOR mask, and all eight masks against the independently-proven `readMask`. The duplication is necessary because the case needs to rewrite format information for each candidate mask; there is no clean way to do that without knowing the BCH. This is acceptable.

## 5 · Conclusion

The T66 test suite is exceptional. It recognises that the risk is not "the screen fails to render" but "the rendered symbol is subtly wrong in a way no human can see" and designs the instrumentation accordingly: independent decoder, published figures, hand-computed arithmetic, and rendered-output parsing.

The Phase 10 additions (mask-selection and Reed-Solomon syndrome checks) close the two real gaps that remained after Phase 7. The harness rerun confirms 30/30 regressions killed, the canary killed, and no broken rows or disagreements.

**Recommended verdict: accept the suite as it stands. No test changes are required.**

---

| | |
|---|---|
| **Named suite** | 44 / 44 |
| **Whole suite** | 2382 / 2382 |
| **Harness** | 30 / 30 killed, 0 survivors, 0 broken, 0 disagreements |
| **Production code changed by this review** | None |
