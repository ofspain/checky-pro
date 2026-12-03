<!-- MODEL: Claude Opus 5 — Phase 6 (carry-over note, written mid-phase). -->

# frontend · T66 · Phase 6 — carry-over: the decoder oracle and the verified capacity table

Phase 6's production half is committed (`e32ac786`). **The test half is not written.** This note exists so
the two things Phase 6 established *outside* the repository are not lost: the session scratchpad is cleared
by a reboot, and both would otherwise have to be rebuilt.

## 1 · The capacity table agrees with the published figures, all 20 versions

Derived independently of the encoder (`dataCodewords = total − ecM`, `cap = floor((8·data − 4 − lengthBits)/8)`,
`lengthBits` 8 for v1–9 and 16 above) and compared against the published byte-mode EC-M figures:

```
derived   14 26 42 62 84 106 122 152 180 213 251 287 331 362 412 450 504 560 624 666
published 14 26 42 62 84 106 122 152 180 213 251 287 331 362 412 450 504 560 624 666
mismatches: none
```

`EC_CODEWORDS_M[v] % BLOCKS_M[v] === 0` holds for every version, so the two hand-entered columns check each
other. **Version 8 comes out at exactly 152**, which is the landmark Phase 5 required: the default
production URI (`134 + 2 × len('Themistra')`) is exactly 152 bytes, so `>=` in `smallestVersionFor` is
load-bearing and TR-T66-1 is the row that proves it.

`alignmentCoordinates` was also checked against the published centre-coordinate table for versions 1–20,
including the irregular run v14–v20 (`v15 → 6,26,48,70`; `v16 → 6,26,50,74`; `v20 → 6,34,62,90`). The
formula reproduces all of them; it diverges from the standard only above the range this encoder builds.

## 2 · The mask-penalty expectations are hand-computed, not recited

`maskPenalty` is a pure function over any square boolean grid, so the four rules can be pinned on small
grids whose penalty is computable by hand. These are the figures the suite will assert:

| Grid | N1 | N2 | N3 | N4 | Total |
|---|---|---|---|---|---|
| 21×21 all light | 798 | 1200 | 0 | 100 | **2098** |
| 21×21 checkerboard | 0 | 0 | 0 | 0 | **0** |
| 11×11 all light | 198 | 300 | 0 | 100 | **598** |
| 11×11, row 0 = the finder-like run | 184 | 279 | **40** | 90 | **593** |

The last pair is the one that matters: the 40 is N3's single contribution, so an exact expectation of 593
kills TR-T66-5 (a disabled penalty rule), which no round trip would notice — mask choice changes the matrix
but not the decoded payload, and that is freeze risk 3.

## 3 · TR-T66-15 is void

Phase 5 planned a row for `decodeQr.ts` being imported by production code. **There is no such file.** The
oracle lives inside the suite instead, because a test-only module under `src/` showed up in the
production-tree scan — which is the scan doing its job. The row is dropped rather than rewritten; a mutant
that cannot exist is not a measurement.

## 4 · The oracle, preserved verbatim

Proven before use, in this order: the format-information reader against the one published value that can be
stated without a table (level M, mask 0 → `0b101010000010010`, which is the XOR mask itself because the five
data bits are zero), then corruption and transpose rejection, and only then the round trip. The first
version of this reader took the five data bits from positions 4–0 instead of **14–10** and recovered EC
indicator 3 for a level-M symbol; the encoder was right and the oracle was wrong, which is exactly freeze
risk 2.

```ts
/**
 * A QR DECODER, AND IT EXISTS ONLY TO BE AC2's ORACLE. **Never imported by production code** - a case in
 * `enrollmentBeginShowsProvisioningUriAndQr.test.tsx` asserts that, because an unused decoder shipped in the
 * bundle would be dead weight in a security path.
 *
 * **WHY A DECODER RATHER THAN A SECOND ENCODER.** Phase 3 proposed proving the QR with "a reference encoder
 * not used in production". Two encoders written by one author share one misunderstanding, so they agree
 * while both being wrong; a decoder has to invert the pipeline - unmask, walk the placement path backwards,
 * de-interleave, parse the header - so a consistently-wrong encoder fails it. It is also cheaper, because
 * reading data codewords back never requires correcting them and so needs **no Reed-Solomon at all**.
 *
 * **IT REIMPLEMENTS THE FUNCTION-PATTERN MAP INSTEAD OF IMPORTING IT.** Sharing `placeFunctionPatterns`
 * would hide a bug in which modules the encoder reserves: both sides would skip the same wrong cells and
 * agree. Duplicating that geometry here is the point, not an oversight.
 *
 * **WHAT A ROUND TRIP DOES AND DOES NOT PROVE.** On its own it shows mutual consistency, not correctness.
 * It carries real force only because the shared pieces are pinned independently: Reed-Solomon against the
 * standard's published 1-M vector, the capacity table derived from the module grid and cross-checked against
 * published figures for all 20 versions, and the format information against its published value. Actual
 * scannability by a camera is not provable in jsdom and is not claimed here.
 */

type Reserved = { reserved: boolean[][]; size: number };

/** The same geometry as the encoder, written again on purpose (see the header). */
function reservedMap(version: number): Reserved {
  const size = 17 + 4 * version;
  const reserved = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const mark = (r0: number, c0: number, h: number, w: number) => {
    for (let r = r0; r < r0 + h; r += 1) {
      for (let c = c0; c < c0 + w; c += 1) {
        if (r >= 0 && c >= 0 && r < size && c < size) reserved[r][c] = true;
      }
    }
  };
  mark(0, 0, 8, 8);
  mark(0, size - 8, 8, 8);
  mark(size - 8, 0, 8, 8);
  for (let i = 0; i < size; i += 1) {
    reserved[6][i] = true;
    reserved[i][6] = true;
  }
  if (version > 1) {
    const intervals = Math.floor(version / 7) + 1;
    const step = Math.ceil((size - 13) / intervals / 2) * 2;
    const tail: number[] = [];
    for (let i = 0; i < intervals; i += 1) tail.push(size - 7 - i * step);
    const coords = [6, ...tail.reverse()];
    for (const r of coords) {
      for (const c of coords) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        mark(r - 2, c - 2, 5, 5);
      }
    }
  }
  for (let i = 0; i < 9; i += 1) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    reserved[size - 1 - i][8] = true;
  }
  if (version >= 7) {
    mark(size - 11, 0, 3, 6);
    mark(0, size - 11, 6, 3);
  }
  return { reserved, size };
}

const MASKS: readonly ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const EC_CODEWORDS_M = [10, 16, 26, 36, 48, 64, 72, 88, 110, 130,
  150, 176, 198, 216, 240, 280, 308, 338, 364, 416];
const BLOCKS_M = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
const TOTAL_CODEWORDS = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
  404, 466, 532, 581, 655, 733, 815, 901, 991, 1085];

/** Reads the format information from the top-left strip and recovers the mask index. */
export function readMask(modules: readonly boolean[][]): number {
  let raw = 0;
  for (let i = 0; i <= 5; i += 1) raw |= (modules[8][i] ? 1 : 0) << i;
  raw |= (modules[8][7] ? 1 : 0) << 6;
  raw |= (modules[8][8] ? 1 : 0) << 7;
  raw |= (modules[7][8] ? 1 : 0) << 8;
  for (let i = 9; i <= 14; i += 1) raw |= (modules[14 - i][8] ? 1 : 0) << i;
  /*
   * THE FIVE DATA BITS SIT AT POSITIONS 14-10, NOT 4-0. The first version of this reader took them from the
   * low end and recovered EC indicator 3 for a level-M symbol, which made the unmask wrong and turned every
   * round trip to garbage. The encoder was right - level M with mask 0 produces 0x5412, the published value -
   * so the oracle was the thing at fault, which is the risk the freeze named: a wrong decoder and a wrong
   * encoder could have agreed instead.
   */
  const unmasked = raw ^ 0b101010000010010;
  return (unmasked >> 10) & 0b111;
}

/** The error-correction level indicator the format information carries; `0b00` is level M. */
export function readEcIndicator(modules: readonly boolean[][]): number {
  let raw = 0;
  for (let i = 0; i <= 5; i += 1) raw |= (modules[8][i] ? 1 : 0) << i;
  raw |= (modules[8][7] ? 1 : 0) << 6;
  raw |= (modules[8][8] ? 1 : 0) << 7;
  raw |= (modules[7][8] ? 1 : 0) << 8;
  for (let i = 9; i <= 14; i += 1) raw |= (modules[14 - i][8] ? 1 : 0) << i;
  return ((raw ^ 0b101010000010010) >> 13) & 0b11;
}

/**
 * Decode a QR matrix (no quiet zone) back to its byte-mode payload.
 *
 * Throws rather than guessing: a caller using this as an oracle wants a loud failure, not a best effort.
 */
export function decodeQr(modules: readonly boolean[][]): string {
  const size = modules.length;
  if ((size - 17) % 4 !== 0) throw new Error(`decode: ${size} is not a QR size`);
  const version = (size - 17) / 4;
  if (version < 1 || version > 20) throw new Error(`decode: version ${version} out of range`);

  const mask = readMask(modules);
  const { reserved } = reservedMap(version);

  const unmasked = modules.map((row, r) =>
    row.map((m, c) => (!reserved[r][c] && MASKS[mask](r, c) ? !m : m)));

  // Walk the placement path exactly as the encoder does, collecting bits back out.
  const bits: number[] = [];
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    const col = right <= 6 ? right - 1 : right;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!reserved[row][c]) bits.push(unmasked[row][c] ? 1 : 0);
      }
    }
    upward = !upward;
  }

  const interleaved: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    interleaved.push(byte);
  }

  // De-interleave: rebuild the per-block data codewords, then read them in block order.
  const blocks = BLOCKS_M[version - 1];
  const data = TOTAL_CODEWORDS[version - 1] - EC_CODEWORDS_M[version - 1];
  const base = Math.floor(data / blocks);
  const longBlocks = data % blocks;
  const lengths = Array.from({ length: blocks }, (_, b) => base + (b >= blocks - longBlocks ? 1 : 0));
  const out: number[][] = lengths.map(() => []);
  let cursor = 0;
  for (let i = 0; i < base + 1; i += 1) {
    for (let b = 0; b < blocks; b += 1) {
      if (i < lengths[b]) {
        out[b].push(interleaved[cursor]);
        cursor += 1;
      }
    }
  }
  const codewords = out.flat();

  const header = codewords[0] >> 4;
  if (header !== 0b0100) throw new Error(`decode: mode ${header.toString(2)} is not byte mode`);
  const widthBits = version <= 9 ? 8 : 16;

  // Re-read as a bit stream so the length field can straddle a codeword boundary.
  const payloadBits: number[] = [];
  for (const byte of codewords) {
    for (let i = 7; i >= 0; i -= 1) payloadBits.push((byte >> i) & 1);
  }
  let at = 4;
  let length = 0;
  for (let i = 0; i < widthBits; i += 1) {
    length = (length << 1) | payloadBits[at];
    at += 1;
  }
  const bytes: number[] = [];
  for (let i = 0; i < length; i += 1) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) {
      byte = (byte << 1) | payloadBits[at];
      at += 1;
    }
    bytes.push(byte);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
```

**Phase 6 remains OPEN.** The suite, the Phase 6 artifact and Phase 7's harness are outstanding.
