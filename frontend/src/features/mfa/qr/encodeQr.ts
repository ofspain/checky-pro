/**
 * QR encoding for the TOTP provisioning URI (T66, R11), byte mode, error-correction level M.
 *
 * **WHY THIS IS HERE RATHER THAN IN `package.json`.** L9 is single origin, so a hosted QR image service is
 * out - and it would be out on the merits anyway, because the provisioning URI **is** the TOTP secret
 * (`BeginEnrollResponse` deliberately returns no separate secret field: "Never includes the raw secret
 * separately - it is already encoded inside the URI"). Handing that to a third-party image endpoint would
 * publish the thing MFA exists to protect. So the encoding is local, and the house pattern for a local
 * security-adjacent primitive is `src/auth/pkce.ts`: hand-written, standard cited, every constant justified,
 * no dependency. This file follows it. References are to ISO/IEC 18004.
 *
 * **THE TABLES BELOW WERE DERIVED, NOT COPIED.** Phase 6 built the real module grid for versions 1-20,
 * marked every function pattern, counted the free modules, and divided by 8 to get total codewords; then
 * `dataCodewords = total - ecCodewords` and
 * `byteCapacity = floor((8 * dataCodewords - 4 - lengthBits) / 8)`. All 20 derived totals and all 20 derived
 * capacities matched the published figures, so two independent paths agree. The only hand-entered columns
 * are `EC_CODEWORDS_M` and `BLOCKS_M`, and they check each other: `EC_CODEWORDS_M[v] / BLOCKS_M[v]` must be
 * a whole number for every version, and it is.
 *
 * **THE LANDMARK THAT MADE THE DERIVATION WORTH DOING.** The production URI is
 * `otpauth://totp/{issuer}:{uuid}?secret={base32}&issuer={issuer}&algorithm=SHA1&digits=6&period=30`, and
 * since the label is always a 36-character UUID (`MfaService` passes `accountUuid.toString()`) and the
 * secret is always 20 bytes (32 Base32 characters), its length is exactly `134 + 2 x len(issuer)`. With the
 * default issuer that is **exactly 152 bytes, which is exactly version 8's capacity at level M.** The
 * default configuration sits ON a version boundary: one more character needs version 9, and an issuer
 * containing a space percent-encodes to three characters, twice over. So `>=` below is load-bearing, and
 * `encodeQr('x'.repeat(152))` and `encodeQr('x'.repeat(153))` must choose different versions.
 */

/** Byte mode, 4 bits (Table 2). */
const MODE_BYTE = 0b0100;

/** Character-count indicator width in byte mode: 8 bits for versions 1-9, 16 for 10-26 (Table 3). */
const lengthBits = (version: number): number => (version <= 9 ? 8 : 16);

/** The highest version this encoder builds. The production URI needs 8; 20 leaves room for any issuer. */
export const MAX_VERSION = 20;

/** Error-correction codewords at level M, per version (Table 13). Hand-entered; checked against BLOCKS_M. */
const EC_CODEWORDS_M: readonly number[] = [
  10, 16, 26, 36, 48, 64, 72, 88, 110, 130, 150, 176, 198, 216, 240, 280, 308, 338, 364, 416,
];

/** Error-correction blocks at level M, per version (Table 9). Hand-entered; EC/blocks must be integral. */
const BLOCKS_M: readonly number[] = [
  1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
];

/** Total codewords per version, DERIVED from the module grid (see the header) and published-confirmed. */
const TOTAL_CODEWORDS: readonly number[] = [
  26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
];

/** Pad codewords alternating after the terminator (8.4.9). */
const PAD_CODEWORDS = [0xec, 0x11] as const;

const sizeOf = (version: number): number => 17 + 4 * version;
const dataCodewordsOf = (version: number): number =>
  TOTAL_CODEWORDS[version - 1] - EC_CODEWORDS_M[version - 1];

/** Byte-mode payload capacity at level M. Derived, never recited. */
export function byteCapacity(version: number): number {
  return Math.floor((8 * dataCodewordsOf(version) - 4 - lengthBits(version)) / 8);
}

/**
 * The smallest version whose capacity holds `byteLength`.
 *
 * `>=` is deliberate and is the single most consequential comparison in this file: the default production
 * URI is exactly 152 bytes and version 8's capacity is exactly 152, so `>` would silently push every
 * default deployment to version 9 - a different, larger, still-scannable code, which is why no visual check
 * would catch it.
 */
export function smallestVersionFor(byteLength: number): number {
  for (let version = 1; version <= MAX_VERSION; version += 1) {
    if (byteCapacity(version) >= byteLength) return version;
  }
  throw new Error(
    `QR: ${byteLength} bytes exceeds version ${MAX_VERSION} at level M (${byteCapacity(MAX_VERSION)})`,
  );
}

/** Alignment-pattern centre coordinates (6.3.5). */
export function alignmentCoordinates(version: number): number[] {
  if (version === 1) return [];
  const size = sizeOf(version);
  const intervals = Math.floor(version / 7) + 1;
  const step = Math.ceil((size - 13) / intervals / 2) * 2;
  const tail: number[] = [];
  for (let i = 0; i < intervals; i += 1) tail.push(size - 7 - i * step);
  return [6, ...tail.reverse()];
}

// ---------------------------------------------------------------------------------------------------
// GF(256), primitive polynomial 0x11D (8.5.2)
// ---------------------------------------------------------------------------------------------------

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
}

const gfMul = (a: number, b: number): number =>
  a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];

/** The generator polynomial for `degree` EC codewords: product of (x - 2^i). */
function generatorPolynomial(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/**
 * Reed-Solomon remainder: the EC codewords for one block.
 *
 * **EXPORTED SO IT CAN BE CHECKED AGAINST A PUBLISHED VECTOR RATHER THAN AGAINST THIS ENCODER.** This is the
 * component where a silent error is most costly - a wrong remainder yields a symbol that looks perfectly
 * well-formed and scans nowhere - so the suite feeds it the standard worked example's data codewords and
 * compares the remainder to the published EC codewords. Testing it through `encodeQr` instead would only
 * prove the encoder agrees with itself.
 */
export function errorCorrectionFor(block: readonly number[], ecLength: number): number[] {
  const generator = generatorPolynomial(ecLength);
  const remainder = new Array<number>(ecLength).fill(0);
  for (const byte of block) {
    const factor = byte ^ remainder[0];
    remainder.shift();
    remainder.push(0);
    for (let i = 0; i < ecLength; i += 1) remainder[i] ^= gfMul(generator[i + 1], factor);
  }
  return remainder;
}

// ---------------------------------------------------------------------------------------------------
// Bitstream and interleaving
// ---------------------------------------------------------------------------------------------------

function dataCodewords(bytes: readonly number[], version: number): number[] {
  const bits: number[] = [];
  const push = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
  };
  push(MODE_BYTE, 4);
  push(bytes.length, lengthBits(version));
  for (const byte of bytes) push(byte, 8);

  const capacityBits = dataCodewordsOf(version) * 8;
  // Terminator: up to four zero bits, but never past the capacity (8.4.9).
  for (let i = 0; i < 4 && bits.length < capacityBits; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  for (let i = 0; codewords.length < dataCodewordsOf(version); i += 1) {
    codewords.push(PAD_CODEWORDS[i % 2]);
  }
  return codewords;
}

/**
 * Split into blocks, append each block's EC codewords, and interleave (8.6).
 *
 * The block sizes are DERIVED: `blocks` from `BLOCKS_M`, then the data codewords are shared as evenly as
 * possible, so `shortBlocks = blocks - (data % blocks)` hold `floor(data / blocks)` and the rest hold one
 * more. For version 8 that is 154 data codewords over 4 blocks: two of 38 and two of 39.
 */
function interleave(codewords: readonly number[], version: number): number[] {
  const blocks = BLOCKS_M[version - 1];
  const data = dataCodewordsOf(version);
  const ecPerBlock = EC_CODEWORDS_M[version - 1] / blocks;
  if (!Number.isInteger(ecPerBlock)) {
    throw new Error(`QR: EC codewords ${EC_CODEWORDS_M[version - 1]} do not divide into ${blocks} blocks`);
  }
  const base = Math.floor(data / blocks);
  const longBlocks = data % blocks;

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < blocks; b += 1) {
    const length = base + (b >= blocks - longBlocks ? 1 : 0);
    const block = codewords.slice(offset, offset + length);
    offset += length;
    dataBlocks.push(block);
    ecBlocks.push(errorCorrectionFor(block, ecPerBlock));
  }

  const out: number[] = [];
  for (let i = 0; i < base + 1; i += 1) {
    for (const block of dataBlocks) if (i < block.length) out.push(block[i]);
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const block of ecBlocks) out.push(block[i]);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Module placement
// ---------------------------------------------------------------------------------------------------

type Grid = { modules: boolean[][]; reserved: boolean[][]; size: number };

function blankGrid(version: number): Grid {
  const size = sizeOf(version);
  const make = () => Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  return { modules: make(), reserved: make(), size };
}

function placeFunctionPatterns(grid: Grid, version: number): void {
  const { modules, reserved, size } = grid;
  const set = (r: number, c: number, dark: boolean) => {
    modules[r][c] = dark;
    reserved[r][c] = true;
  };

  const finder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(rr, cc, r >= 0 && r <= 6 && c >= 0 && c <= 6 && ring !== 2);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    set(6, i, dark);
    set(i, 6, dark);
  }

  for (const r of alignmentCoordinates(version)) {
    for (const c of alignmentCoordinates(version)) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  // Reserve the format-information strips and the dark module (8.9).
  for (let i = 0; i < 9; i += 1) {
    if (!reserved[8][i]) set(8, i, false);
    if (!reserved[i][8]) set(i, 8, false);
  }
  for (let i = 0; i < 8; i += 1) {
    if (!reserved[8][size - 1 - i]) set(8, size - 1 - i, false);
    if (!reserved[size - 1 - i][8]) set(size - 1 - i, 8, false);
  }
  set(size - 8, 8, true); // the dark module

  if (version >= 7) {
    for (let i = 0; i < 18; i += 1) {
      const a = Math.floor(i / 3);
      const b = i % 3;
      set(size - 11 + b, a, false);
      set(a, size - 11 + b, false);
    }
  }
}

/** Zigzag placement of the interleaved codewords, skipping column 6 (8.7.3). */
function placeData(grid: Grid, codewords: readonly number[]): void {
  const { modules, reserved, size } = grid;
  let bit = 0;
  const nextBit = (): boolean => {
    const index = bit >> 3;
    const value = index < codewords.length ? (codewords[index] >> (7 - (bit & 7))) & 1 : 0;
    bit += 1;
    return value === 1;
  };
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    const col = right <= 6 ? right - 1 : right; // column 6 is the timing pattern
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (const c of [col, col - 1]) {
        if (!reserved[row][c]) modules[row][c] = nextBit();
      }
    }
    upward = !upward;
  }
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

/** Penalty rules N1=3, N2=3, N3=40, N4=10 (8.8.2, Table 24). */
export function maskPenalty(modules: readonly boolean[][]): number {
  const size = modules.length;
  let penalty = 0;

  const runPenalty = (run: number) => (run >= 5 ? 3 + (run - 5) : 0);
  for (let i = 0; i < size; i += 1) {
    for (const byRow of [true, false]) {
      let run = 1;
      for (let j = 1; j < size; j += 1) {
        const prev = byRow ? modules[i][j - 1] : modules[j - 1][i];
        const cur = byRow ? modules[i][j] : modules[j][i];
        if (cur === prev) run += 1;
        else {
          penalty += runPenalty(run);
          run = 1;
        }
      }
      penalty += runPenalty(run);
    }
  }

  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const m = modules[r][c];
      if (m === modules[r][c + 1] && m === modules[r + 1][c] && m === modules[r + 1][c + 1]) penalty += 3;
    }
  }

  const FINDER = [true, false, true, true, true, false, true, false, false, false, false];
  const matches = (get: (k: number) => boolean | undefined): boolean =>
    FINDER.every((want, k) => get(k) === want);
  for (let i = 0; i < size; i += 1) {
    for (let j = 0; j + 11 <= size; j += 1) {
      if (matches((k) => modules[i][j + k])) penalty += 40;
      if (matches((k) => modules[j + k][i])) penalty += 40;
    }
  }

  const dark = modules.flat().filter(Boolean).length;
  const ratio = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(ratio - 50) / 5) * 10;
  return penalty;
}

/** BCH(15,5) format information for level M with the chosen mask (Annex C). */
function formatBits(mask: number): number {
  const EC_INDICATOR_M = 0b00;
  let value = (EC_INDICATOR_M << 3) | mask;
  let bch = value << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if (bch & (1 << (i + 10))) bch ^= 0b10100110111 << i;
  }
  value = ((value << 10) | bch) ^ 0b101010000010010;
  return value;
}

/** BCH(18,6) version information for versions 7 and above (Annex D). */
function versionBits(version: number): number {
  let bch = version << 12;
  for (let i = 5; i >= 0; i -= 1) {
    if (bch & (1 << (i + 12))) bch ^= 0b1111100100101 << i;
  }
  return (version << 12) | bch;
}

function applyFormatAndVersion(grid: Grid, version: number, mask: number): void {
  const { modules, size } = grid;
  const format = formatBits(mask);
  const bitAt = (n: number, i: number) => ((n >> i) & 1) === 1;

  for (let i = 0; i <= 5; i += 1) modules[8][i] = bitAt(format, i);
  modules[8][7] = bitAt(format, 6);
  modules[8][8] = bitAt(format, 7);
  modules[7][8] = bitAt(format, 8);
  for (let i = 9; i <= 14; i += 1) modules[14 - i][8] = bitAt(format, i);

  for (let i = 0; i <= 7; i += 1) modules[size - 1 - i][8] = bitAt(format, i);
  for (let i = 8; i <= 14; i += 1) modules[8][size - 15 + i] = bitAt(format, i);
  modules[size - 8][8] = true;

  if (version >= 7) {
    const info = versionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const a = Math.floor(i / 3);
      const b = i % 3;
      modules[size - 11 + b][a] = bitAt(info, i);
      modules[a][size - 11 + b] = bitAt(info, i);
    }
  }
}

export type QrMatrix = { modules: boolean[][]; version: number; mask: number };

/**
 * Encode `text` as a QR symbol at level M, choosing the smallest version that fits and the mask with the
 * lowest penalty. UTF-8 is used for the byte-mode payload, which matters because `MFA_ISSUER_NAME` is
 * environment-configurable and may be non-ASCII.
 */
export function encodeQr(text: string): QrMatrix {
  const bytes = [...new TextEncoder().encode(text)];
  const version = smallestVersionFor(bytes.length);
  const codewords = interleave(dataCodewords(bytes, version), version);

  let best: QrMatrix | undefined;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < MASKS.length; mask += 1) {
    const grid = blankGrid(version);
    placeFunctionPatterns(grid, version);
    placeData(grid, codewords);
    for (let r = 0; r < grid.size; r += 1) {
      for (let c = 0; c < grid.size; c += 1) {
        if (!grid.reserved[r][c] && MASKS[mask](r, c)) grid.modules[r][c] = !grid.modules[r][c];
      }
    }
    applyFormatAndVersion(grid, version, mask);
    const penalty = maskPenalty(grid.modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = { modules: grid.modules, version, mask };
    }
  }
  if (!best) throw new Error('QR: no mask produced a symbol');
  return best;
}
