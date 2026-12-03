<!-- MODEL: Claude Opus 5 — Phase 9 (Review Response). -->

# frontend · T66 · Phase 9 — Review Response

| | |
|---|---|
| **Task** | T66 — Enrollment shows URI and QR |
| **Consumes** | `artifacts/08-independent-review.md` (Kimi 2.7) |
| **Produces** | `artifacts/09-review-response.md` |

---

## 1 · The review raised nothing to act on, and its citations check out

Eighteen findings, **all Positive, zero recommendations**. There is nothing to accept or reject.

What is worth recording is that **the citations are accurate this time**. Fifteen `file:line` references
were spot-checked; fourteen land exactly on the construct named (`:565` on the penalty case, `:603` on the
codeword case, `:636` on the oracle proof, `:320` on the SVG parser, `:986` on AC11's describe, and so on),
and the fifteenth is a range whose start falls two lines above AC7's `describe` on a separator comment.

That matters because **this is the same reviewer whose Phase 3 task statement was fabricated in its
particulars** — wrong line, wrong verification name, wrong citation list — and whose capacity figure was
EC-L quoted as EC-M. A review whose references survive checking carries weight a review of assertions does
not. Recorded as a change in behaviour, not as a reason to stop checking.

## 2 · So the gaps came from re-reading the suite after the all-clear

Which is where T59's four real gaps came from as well: not from the review, but from a pass over a clean
run. Two held up, and both are the same shape — **a mechanism that is pinned, with the decision that uses
it unmeasured.**

### Gap 1 — nothing asserted the mask was chosen *well*

The suite pinned `maskPenalty` to the module on four hand-computed grids, and pinned that the format
information *declares* the mask that was *applied*. It never asserted the encoder **picks the lowest-penalty
mask**.

An encoder that always chose mask 0 passed every single case: the penalty figures still hold, the declared
mask still matches the applied one, and every round trip still decodes — because masking is invertible and
AC2 is mask-agnostic by construction. And the resulting symbol is **valid**. It just scans less reliably,
which is this task's characteristic defect: correct, plausible, and worse.

AC3 now rebuilds the symbol under all eight masks and asserts the chosen one is an argmin, plus that the
eight penalties are not all equal — or "the lowest" would be satisfied by any of them.

### Gap 2 — the error-correction codewords of a rendered symbol were read by nothing

**The decoder needs no Reed-Solomon.** That is exactly why it is cheaper than a second encoder, and it is
stated as an advantage in its own header — but it means every round trip in the file is **blind to the EC
bytes of the symbol it decodes.** The only thing that looked at them was the published worked example,
which is version 1: ten codewords, one block. Versions 2–20 use between 16 and 416 of them over up to
sixteen blocks, and nothing looked at a single one.

The fix is not a second computation of them. AC3 now checks the **defining property**: a valid Reed-Solomon
codeword polynomial is divisible by the generator, so evaluating it at each of the generator's roots must
give zero. That is the *decoder's* side of the algorithm, it needs nothing published beyond the primitive
polynomial `0x11D`, and it is therefore an independent path rather than the encoder restated. It passed at
all twenty versions on the first run.

## 3 · The reconstruction self-check earned its place immediately

`withMask` must reproduce the symbol byte-for-byte when rebuilt with the mask already in force, and the
case asserts that **before** comparing anything. On the first run it failed: the second format strip writes
over the dark module, and the encoder then forces that module dark again, which the reconstruction did not.

One module in 2401, in a cell that carries no information. Without the self-check, all eight candidates
would have differed from the symbol by **the same single module**, so the argmin comparison would have run,
passed, and measured something subtly other than what it claimed. This is the `canReadError` lesson from
T59 in a different costume: a structure that merely *correlates* with the thing being measured.

## 4 · Two harness rows

| Row | Mutant | Must kill |
|---|---|---|
| **TR-T66-31** | the mask is never chosen — the first candidate wins and the other seven are scored and discarded | the argmin case, and nothing else |
| **TR-T66-32** | the generator polynomial is correct up to degree 10 and wrong above it, so version 1's **published** vector still passes | the syndrome case, and nothing else |

TR-T66-32 is the shape that matters: it is specifically constructed so the published example cannot see it,
which is what demonstrates the syndrome check reaches where the published figure cannot.

## 5 · What changed

**Modified:** `frontend/src/features/mfa/enrollmentBeginShowsProvisioningUriAndQr.test.tsx` — two cases
added (44 total), plus the oracle extensions they need: GF(256) built from the published primitive
polynomial, `decodeBlocks` (per-block data **and** EC codewords), `formatBitsOracle`, and `withMask`.
`decodeCodewords` was split so `interleavedCodewords` can be shared.

**Production code is unchanged.** Both gaps were in the instrument, not in the encoder — the encoder was
already picking the argmin and already producing valid error correction at every version.

**Phase 9 complete.**
