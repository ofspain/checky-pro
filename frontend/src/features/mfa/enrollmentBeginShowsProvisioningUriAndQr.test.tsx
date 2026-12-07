import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, MFA_PATH, SIGN_IN_PATH } from '../../app/routes';
import { QUIET_ZONE_MODULES } from '../../app/ui';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import {
  alignmentCoordinates, byteCapacity, encodeQr, errorCorrectionFor, maskPenalty, MAX_VERSION,
  smallestVersionFor,
} from './qr/encodeQr';

/**
 * T66 - R11, clause 1: beginning MFA enrollment shows the `otpauth://` provisioning URI and a QR code of it.
 *
 * **THE HARD PART OF THIS TASK IS NOT THE SCREEN, IT IS PROVING THE QR CARRIES THE URI.** A QR code is the
 * one artifact in this bundle whose correctness a human reader cannot check by looking: a symbol with a
 * wrong Reed-Solomon remainder, a wrong mask, or a transposed matrix looks exactly like a working one and
 * scans nowhere. So three different kinds of evidence are stacked here, and none of them is "the encoder
 * agrees with itself":
 *
 * 1. **Published figures**, for the pieces the standard publishes: the byte-mode capacity of every version
 *    at level M, the alignment-pattern centres, the error-correction codewords of the standard's worked
 *    1-M example, and the format information for level M with mask 0.
 * 2. **A DECODER** (below), which inverts the pipeline along a different path - read the format information,
 *    unmask, walk the placement path backwards, de-interleave, parse the header. A second encoder written by
 *    the same author would repeat the author's misreading and agree; a decoder has to disagree.
 * 3. **Hand-computed arithmetic**, for the mask penalty, because mask choice changes the matrix but NOT the
 *    decoded payload. AC2 is mask-agnostic by construction, so without AC3's penalty figures a broken
 *    penalty rule would go completely unmeasured. That is freeze risk 3, and it is the reason those four
 *    small grids are here rather than a round trip standing in for them.
 *
 * **THE ORDER IS LOAD-BEARING.** The decoder is proven against a published format value, then shown to
 * reject a corrupted and a transposed symbol, and ONLY THEN used as AC2's oracle. Freeze risk 2 is that a
 * wrong decoder and a wrong encoder agree, and it is not hypothetical: the first version of `readMask` took
 * the five data bits from positions 4-0 instead of 14-10 and recovered EC indicator 3 for a level-M symbol.
 * The encoder was right; the oracle was wrong. Had the round trip come first, the pair might have agreed.
 *
 * **WHY `data` IS NOT FORBIDDEN HERE, THOUGH T59 FORBIDS IT.** T59's AC4 scans its two screens for
 * `response.ok` and forbids `response.status`, `error`, `data` and `.json(` - correctly, because the
 * contract declares ONLY a `204` for both of its endpoints, so any body read there is reading a field the
 * contract does not promise. This operation declares a `201` **with a body**, and `provisioningUri` is
 * required in it, so reading `data` is the contract being honoured rather than broken. AC10 keeps T59's
 * mechanism - failure comes from `response.ok` and nothing else - and drops exactly that one entry, which
 * is why it says so instead of quietly shipping a shorter list.
 */
const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');

/** Scans assert what code DOES: T52 had two cases that matched their own header comments. */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const ENCODER = 'features/mfa/qr/encodeQr.ts';
const SYMBOL = 'app/ui/QrSymbol.tsx';
const PRODUCTION_FILES = [SCREEN, ENCODER, SYMBOL] as const;

const ENDPOINT = '/accounts/me/mfa/totp';
const TOKEN = 'a-token-this-tab-holds';

// ===================================================================================================
// THE PROVISIONING URI, BUILT THE WAY THE BACKEND BUILDS IT
// ===================================================================================================

/**
 * `TotpGenerator.buildProvisioningUri`, mirrored.
 *
 * The label is **always** `accountUuid.toString()` (`MfaService` passes it), so it is always 36 characters -
 * never an email - and the secret is always 20 bytes, so its Base32 is always 32 characters with no padding.
 * The issuer appears **twice**. That makes the length exactly `134 + 2 x len(issuer)`, asserted below rather
 * than asserted about, because the whole version-boundary argument rests on it.
 */
const uriFor = (issuer: string) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087`
  + `?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=${encodeURIComponent(issuer)}`
  + '&algorithm=SHA1&digits=6&period=30';

/**
 * More than one issuer, because `MFA_ISSUER_NAME` is environment-configurable (freeze risk 4) and the
 * default one sits exactly ON a version boundary. A suite that only ever saw `Themistra` would pass with a
 * `>` where the code needs `>=` for every other length and fail only in production.
 */
const ISSUERS: readonly { name: string; length: number; version: number }[] = [
  { name: 'Themistra', length: 152, version: 8 },
  { name: 'Checky', length: 146, version: 8 },
  // **186, NOT THE 178 THE FROZEN BRIEF'S TABLE PREDICTED.** The freeze's prose says it outright - "an
  // issuer containing a space percent-encodes to `%20`, three characters per space, twice over" - and then
  // its own table row for this issuer used the raw 22 characters anyway, giving 178. Measured here it is
  // 186, which needs version 10 rather than 9. The table was recited; this is the first thing to actually
  // run it. It also makes this fixture the most valuable of the three: it crosses the version 9/10
  // boundary, where the character-count indicator widens from 8 bits to 16.
  { name: 'Themistra Payments Ltd', length: 186, version: 10 },
];

// ===================================================================================================
// THE ORACLE: A QR DECODER, WRITTEN ONLY TO BE AC2's INDEPENDENT PATH
// ===================================================================================================

/**
 * It REIMPLEMENTS the function-pattern map rather than importing the encoder's. Sharing that geometry would
 * hide a bug in which modules the encoder reserves: both sides would skip the same wrong cells and agree.
 * Duplicating it here is the point, not an oversight. It needs no Reed-Solomon at all, because reading data
 * codewords back never requires correcting them - which is why a decoder is cheaper than a second encoder as
 * well as stronger.
 */
function reservedMap(version: number): boolean[][] {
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
  return reserved;
}

const ORACLE_MASKS: readonly ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

const ORACLE_EC_M = [10, 16, 26, 36, 48, 64, 72, 88, 110, 130,
  150, 176, 198, 216, 240, 280, 308, 338, 364, 416];
const ORACLE_BLOCKS_M = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
const ORACLE_TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
  404, 466, 532, 581, 655, 733, 815, 901, 991, 1085];

/** The BCH(15,5) format-information XOR mask (Annex C). */
const FORMAT_XOR = 0b101010000010010;

/** The raw 15 bits of format information, read from the top-left strip. */
function readFormat(modules: readonly boolean[][]): number {
  let raw = 0;
  for (let i = 0; i <= 5; i += 1) raw |= (modules[8][i] ? 1 : 0) << i;
  raw |= (modules[8][7] ? 1 : 0) << 6;
  raw |= (modules[8][8] ? 1 : 0) << 7;
  raw |= (modules[7][8] ? 1 : 0) << 8;
  for (let i = 9; i <= 14; i += 1) raw |= (modules[14 - i][8] ? 1 : 0) << i;
  return raw;
}

/**
 * The mask index the symbol declares.
 *
 * **THE FIVE DATA BITS SIT AT POSITIONS 14-10, NOT 4-0.** The first version of this reader took them from
 * the low end and recovered EC indicator 3 for a level-M symbol, which made the unmask wrong and turned
 * every round trip into garbage. `AC2 proves the oracle first` holds the case that would have caught it.
 */
const readMask = (modules: readonly boolean[][]) => ((readFormat(modules) ^ FORMAT_XOR) >> 10) & 0b111;

/** The error-correction level the symbol declares; `0b00` is level M. */
const readEcIndicator = (modules: readonly boolean[][]) =>
  ((readFormat(modules) ^ FORMAT_XOR) >> 13) & 0b11;

/** The order the encoder places data modules in - needed to read them back out, and to find the first one. */
function placementPath(version: number): [number, number][] {
  const size = 17 + 4 * version;
  const reserved = reservedMap(version);
  const path: [number, number][] = [];
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    const col = right <= 6 ? right - 1 : right;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (const c of [col, col - 1]) if (!reserved[row][c]) path.push([row, c]);
    }
    upward = !upward;
  }
  return path;
}

/**
 * The DATA CODEWORDS a symbol carries, de-interleaved and in block order.
 *
 * Split out of `decodeQr` so one case can pin the bitstream itself: the mode indicator, the character-count
 * field, the terminator, the bit packing and **the order of the pad codewords**. The pad bytes are
 * completely invisible to a round trip - the reader stops after `length` bytes and never looks at them - so
 * swapping `0xEC` and `0x11` would otherwise be a mutation with nothing to kill it.
 */
function interleavedCodewords(modules: readonly boolean[][]): number[] {
  const size = modules.length;
  if ((size - 17) % 4 !== 0) throw new Error(`decode: ${size} is not a QR size`);
  const version = (size - 17) / 4;
  if (version < 1 || version > 20) throw new Error(`decode: version ${version} out of range`);

  const mask = readMask(modules);
  const reserved = reservedMap(version);
  const unmasked = modules.map((row, r) =>
    row.map((m, c) => (!reserved[r][c] && ORACLE_MASKS[mask](r, c) ? !m : m)));

  const bits = placementPath(version).map(([r, c]) => (unmasked[r][c] ? 1 : 0));
  const interleaved: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    interleaved.push(byte);
  }
  return interleaved;
}

function decodeCodewords(modules: readonly boolean[][]): number[] {
  const version = (modules.length - 17) / 4;
  const interleaved = interleavedCodewords(modules);

  // De-interleave: rebuild the per-block data codewords, then read them back in block order.
  const blocks = ORACLE_BLOCKS_M[version - 1];
  const data = ORACLE_TOTAL[version - 1] - ORACLE_EC_M[version - 1];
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
  return out.flat();
}

/** Decode a QR matrix (quiet zone already stripped) back to its byte-mode payload. Throws, never guesses. */
function decodeQr(modules: readonly boolean[][]): string {
  const codewords = decodeCodewords(modules);
  const version = (modules.length - 17) / 4;

  const mode = codewords[0] >> 4;
  if (mode !== 0b0100) throw new Error(`decode: mode ${mode.toString(2)} is not byte mode`);

  // Re-read as a bit stream, because the character-count field can straddle a codeword boundary.
  const payloadBits: number[] = [];
  for (const byte of codewords) for (let i = 7; i >= 0; i -= 1) payloadBits.push((byte >> i) & 1);
  let at = 4;
  let length = 0;
  for (let i = 0; i < (version <= 9 ? 8 : 16); i += 1) {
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

/** Writes 15 bits of format information into the strip `readFormat` reads, over an otherwise blank grid. */
function gridWithFormat(size: number, value: number): boolean[][] {
  const modules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const bit = (i: number) => ((value >> i) & 1) === 1;
  for (let i = 0; i <= 5; i += 1) modules[8][i] = bit(i);
  modules[8][7] = bit(6);
  modules[8][8] = bit(7);
  modules[7][8] = bit(8);
  for (let i = 9; i <= 14; i += 1) modules[14 - i][8] = bit(i);
  return modules;
}

const transpose = (m: readonly boolean[][]) => m.map((_, r) => m.map((row) => row[r]));

/**
 * GF(256) with the published primitive polynomial `0x11D`, built here so the syndrome check below owes
 * the encoder nothing.
 */
const GF_EXP_ORACLE = new Uint8Array(512);
const GF_LOG_ORACLE = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP_ORACLE[i] = x;
    GF_LOG_ORACLE[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP_ORACLE[i] = GF_EXP_ORACLE[i - 255];
}
const gfMulOracle = (a: number, b: number) =>
  (a === 0 || b === 0 ? 0 : GF_EXP_ORACLE[GF_LOG_ORACLE[a] + GF_LOG_ORACLE[b]]);

/**
 * Every block of the symbol, data codewords **and error-correction codewords**.
 *
 * **THE EC BYTES ARE OTHERWISE READ BY NOTHING AT ALL.** The decoder needs no Reed-Solomon - that is the
 * reason it is cheaper than a second encoder - so every round trip in this file is completely blind to the
 * error-correction codewords of the symbol it decodes. `errorCorrectionFor` is pinned against the published
 * worked example, but that example is version 1, ten EC codewords, one block. For versions 2-20 nothing
 * looked at them until this existed.
 */
function decodeBlocks(modules: readonly boolean[][]): { data: number[]; ec: number[] }[] {
  const version = (modules.length - 17) / 4;
  const codewords = interleavedCodewords(modules);
  const blocks = ORACLE_BLOCKS_M[version - 1];
  const dataTotal = ORACLE_TOTAL[version - 1] - ORACLE_EC_M[version - 1];
  const ecPerBlock = ORACLE_EC_M[version - 1] / blocks;
  const base = Math.floor(dataTotal / blocks);
  const longBlocks = dataTotal % blocks;
  const lengths = Array.from({ length: blocks }, (_, b) => base + (b >= blocks - longBlocks ? 1 : 0));

  const out = lengths.map(() => ({ data: [] as number[], ec: [] as number[] }));
  let cursor = 0;
  for (let i = 0; i < base + 1; i += 1) {
    for (let b = 0; b < blocks; b += 1) {
      if (i < lengths[b]) {
        out[b].data.push(codewords[cursor]);
        cursor += 1;
      }
    }
  }
  // The EC codewords follow, interleaved too - and every block holds the same number of them.
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (let b = 0; b < blocks; b += 1) {
      out[b].ec.push(codewords[cursor]);
      cursor += 1;
    }
  }
  return out;
}

/**
 * The format information for level M and `mask`, written for the candidate grids the mask-selection case
 * compares.
 *
 * It repeats the encoder's BCH(15,5), which is the one place this file does that - so it is pinned twice
 * over: at mask 0 against the published value (which is the XOR mask itself), and at all eight masks
 * against `readMask`, whose own correctness rests on the published value rather than on this.
 */
function formatBitsOracle(mask: number): number {
  const value = (0b00 << 3) | mask;
  let bch = value << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if (bch & (1 << (i + 10))) bch ^= 0b10100110111 << i;
  }
  return ((value << 10) | bch) ^ FORMAT_XOR;
}

/**
 * The same symbol with a different mask applied, so the eight candidates can be scored against each other.
 *
 * Undoes the applied mask over the unreserved modules, applies the candidate, and rewrites both copies of
 * the format information. **The case asserts this reconstruction is faithful before it compares anything**
 * - rebuilding with the mask already in force must give back a byte-identical grid, or the comparison is
 * between eight things none of which is the symbol.
 */
function withMask(matrix: { modules: boolean[][]; version: number; mask: number }, mask: number) {
  const size = matrix.modules.length;
  const reserved = reservedMap(matrix.version);
  const grid = matrix.modules.map((row, r) => row.map((m, c) => {
    if (reserved[r][c]) return m;
    const bare = ORACLE_MASKS[matrix.mask](r, c) ? !m : m;
    return ORACLE_MASKS[mask](r, c) ? !bare : bare;
  }));
  const format = formatBitsOracle(mask);
  const bit = (i: number) => ((format >> i) & 1) === 1;
  for (let i = 0; i <= 5; i += 1) grid[8][i] = bit(i);
  grid[8][7] = bit(6);
  grid[8][8] = bit(7);
  grid[7][8] = bit(8);
  for (let i = 9; i <= 14; i += 1) grid[14 - i][8] = bit(i);
  for (let i = 0; i <= 7; i += 1) grid[size - 1 - i][8] = bit(i);
  for (let i = 8; i <= 14; i += 1) grid[8][size - 15 + i] = bit(i);
  // THE DARK MODULE, which the second format strip writes over and the encoder then forces back to dark.
  // Leaving it out is what the faithfulness self-check caught on the first run: one module in 2401, in a
  // cell that carries no information, and it would have made all eight candidates differ from the symbol
  // by the same single module - a comparison that still "worked" and measured something else.
  grid[size - 8][8] = true;
  return grid;
}

// ===================================================================================================
// READING THE RENDERED SVG BACK INTO A MATRIX
// ===================================================================================================

/**
 * Parses the `<svg>`'s `d` attribute into modules.
 *
 * **IT REFUSES TO IGNORE GEOMETRY IT DOES NOT UNDERSTAND.** Every dark module must be exactly one
 * `M{x} {y}h1v1h-1z`, and the matched substrings must account for the WHOLE of `d`. A parser that skipped
 * what it could not read would let a mutant draw anything it liked alongside the modules and still decode.
 */
function matrixFromSvg(svg: SVGSVGElement): boolean[][] {
  const box = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
  if (box.length !== 4 || box[0] !== 0 || box[1] !== 0 || box[2] !== box[3]) {
    throw new Error(`svg viewBox is not a square at the origin: ${svg.getAttribute('viewBox')}`);
  }
  const span = box[2];
  const paths = [...svg.querySelectorAll('path')];
  if (paths.length !== 1) throw new Error(`expected exactly one <path>, found ${paths.length}`);
  const d = paths[0].getAttribute('d') ?? '';
  const grid = Array.from({ length: span }, () => new Array<boolean>(span).fill(false));
  let consumed = 0;
  for (const match of d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    grid[Number(match[2])][Number(match[1])] = true;
    consumed += match[0].length;
  }
  if (consumed !== d.length) {
    throw new Error(`the path holds ${d.length - consumed} characters of geometry this parser cannot read`);
  }
  return grid;
}

/** The modules inside the quiet zone, and nothing else. */
function stripQuietZone(grid: readonly boolean[][], quiet: number): boolean[][] {
  const size = grid.length - quiet * 2;
  if (size <= 0) throw new Error(`a quiet zone of ${quiet} leaves nothing of a ${grid.length}-module span`);
  return Array.from({ length: size }, (_, r) => grid[r + quiet].slice(quiet, quiet + size));
}

/** Every module in the border ring of `quiet` modules; AC2 asserts they are all light. */
function quietZoneModules(grid: readonly boolean[][], quiet: number): boolean[] {
  const span = grid.length;
  const border: boolean[] = [];
  for (let r = 0; r < span; r += 1) {
    for (let c = 0; c < span; c += 1) {
      if (r < quiet || c < quiet || r >= span - quiet || c >= span - quiet) border.push(grid[r][c]);
    }
  }
  return border;
}

// ===================================================================================================
// THE SCREEN
// ===================================================================================================

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

/** Node's `Request` rejects a relative URL; a browser resolves it against the document (task 49's T05). */
function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { url: string; path: string; method: string; authorization: string | null };

/** The SEVENTH copy of this helper (FU-T43-2, still open) - and the first to answer with a 201 body. */
function installTypedTransport(uri: string, status = 201): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({
      url: request.url,
      path: new URL(request.url).pathname,
      method: request.method,
      authorization: request.headers.get('Authorization'),
    });
    return new Response(status === 201 ? JSON.stringify({ provisioningUri: uri }) : null, {
      status,
      ...(status === 201 ? { headers: { 'Content-Type': 'application/json' } } : {}),
    });
  }));
  return { sent };
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

/** `useEffect` is passive, so the QR can be a commit behind the settled promise (FU-T42-1). */
async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

/** Mounts the REAL route table at an `/app` location, so no case can pass on an unreachable screen. */
async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  const tree = (
    <I18nextProvider i18n={createI18n()}>
      <RouterProvider router={router} />
    </I18nextProvider>
  );
  await act(async () => {
    root.render(tree);
  });
  await settle();
  return container;
}

const symbol = (container: HTMLElement) => container.querySelector<SVGSVGElement>('svg[role="img"]');
const heading = (container: HTMLElement) => container.querySelector('h1');

/** Arrive signed in, wait for the symbol to commit, and hand back both the DOM and what was sent. */
async function enroll(issuer = ISSUERS[0].name): Promise<{
  container: HTMLElement; uri: string; sent: Sent[];
}> {
  const uri = uriFor(issuer);
  const { sent } = installTypedTransport(uri);
  const container = await arrive(MFA_PATH);
  await settleUntil(() => symbol(container) !== null);
  return { container, uri, sent };
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => {
      root.unmount();
    });
    container.remove();
  }
  mounted = undefined;
  router = undefined;
  clearAccessToken();
  // The boundary is a MODULE SINGLETON: without this it carries one case's in-flight renewal into the next.
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  globalThis.history.replaceState({}, '', '/');
});

describe('enrollmentBeginShowsProvisioningUriAndQr', () => {
  // =================================================================================================
  describe('AC3 the encoder answers to published figures, not to itself', () => {
    /**
     * The figures below are the published byte-mode capacities at level M. The encoder reaches them by a
     * completely different route - total codewords derived from the module grid, minus the error-correction
     * column, through `floor((8*data - 4 - lengthBits)/8)` - so agreement across all twenty versions means
     * the hand-entered error-correction column is right. A disagreement anywhere means the encoder is
     * producing symbols that scan nowhere, which is why this is the first case in the file.
     */
    const PUBLISHED_CAPACITY_M = [
      14, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666,
    ];

    it('derives the published byte-mode capacity for every version at level M', () => {
      expect(PUBLISHED_CAPACITY_M).toHaveLength(MAX_VERSION);
      for (let version = 1; version <= MAX_VERSION; version += 1) {
        expect(byteCapacity(version),
          `version ${version} at level M disagrees with the published byte-mode capacity, so the `
          + 'error-correction column is wrong and every symbol this encoder builds is suspect')
          .toBe(PUBLISHED_CAPACITY_M[version - 1]);
      }
    });

    it('puts version 8 at exactly 152 bytes, which is where the default deployment sits', () => {
      // The landmark. If this moves, either the arithmetic or the URI measurement below is wrong.
      expect(byteCapacity(8)).toBe(152);
    });

    it('measures the provisioning URI at 134 + 2 x len(issuer), the premise of the boundary', () => {
      for (const issuer of ISSUERS) {
        const uri = uriFor(issuer.name);
        expect(uri, `the mirrored URI for ${issuer.name} is not the length the backend produces`)
          .toHaveLength(issuer.length);
        expect(uri).toHaveLength(134 + 2 * encodeURIComponent(issuer.name).length);
      }
    });

    /**
     * **THE ROW THE DEFAULT CONFIGURATION EXPOSES.** `smallestVersionFor` compares with `>=`. With `>` the
     * default 152-byte URI would quietly become a version 9 symbol - larger, different, and still perfectly
     * scannable, so no visual check and no round trip would notice. Only this boundary does.
     */
    it('selects version 8 for 152 bytes and version 9 for 153', () => {
      expect(smallestVersionFor(152)).toBe(8);
      expect(smallestVersionFor(153)).toBe(9);
    });

    it('selects the SMALLEST fitting version at every boundary, not just that one', () => {
      for (let version = 1; version <= MAX_VERSION; version += 1) {
        expect(smallestVersionFor(byteCapacity(version)),
          `a payload of exactly version ${version}'s capacity should fit in version ${version}`)
          .toBe(version);
        if (version < MAX_VERSION) {
          expect(smallestVersionFor(byteCapacity(version) + 1)).toBe(version + 1);
        }
      }
    });

    it('refuses, loudly, a payload no version in range can hold', () => {
      expect(() => smallestVersionFor(byteCapacity(MAX_VERSION) + 1))
        .toThrow(/exceeds version 20/);
      expect(() => encodeQr('x'.repeat(byteCapacity(MAX_VERSION) + 1))).toThrow();
    });

    /**
     * The standard's worked example: the sixteen data codewords of a version 1, level M symbol, and the ten
     * error-correction codewords it publishes for them. `errorCorrectionFor` is exported precisely so this
     * can be fed in directly - driving it through `encodeQr` instead would only prove the encoder agrees
     * with itself, and a wrong remainder is the single most expensive silent failure in the file.
     */
    it('reproduces the published error-correction codewords of the worked 1-M example', () => {
      const data = [0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11,
        0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11];
      const published = [0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55];
      expect(errorCorrectionFor(data, 10)).toEqual(published);
    });

    /** Alignment-pattern centres (Annex E), including the irregular run from version 14 upwards. */
    it('places alignment patterns at the published centre coordinates', () => {
      const published: Record<number, number[]> = {
        1: [], 2: [6, 18], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 13: [6, 34, 62],
        14: [6, 26, 46, 66], 15: [6, 26, 48, 70], 16: [6, 26, 50, 74], 17: [6, 30, 54, 78],
        18: [6, 30, 56, 82], 19: [6, 30, 58, 86], 20: [6, 34, 62, 90],
      };
      for (const [version, coordinates] of Object.entries(published)) {
        expect(alignmentCoordinates(Number(version)),
          `version ${version}'s alignment centres do not match the published table`)
          .toEqual(coordinates);
      }
    });

    /**
     * **THE MASK PENALTY IS THE ONE THING A ROUND TRIP CANNOT SEE.** Changing the mask changes every module
     * yet leaves the decoded payload identical, so AC2 is mask-agnostic by construction and a broken penalty
     * rule would be completely unmeasured without these four grids (freeze risk 3). `maskPenalty` is a pure
     * function of a square boolean grid, so small grids whose score is computable by hand pin the rules
     * individually - which a 49-module production symbol never could.
     */
    it('scores the four penalty rules exactly, on grids computable by hand', () => {
      const light = (size: number) =>
        Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

      // 21x21 all light. N1: 42 lines of run 21, each 3+(21-5) = 19 -> 798. N2: 20x20 uniform blocks
      // at 3 each -> 1200. N3: the finder-like run contains dark modules, so none -> 0. N4: 0% dark,
      // floor(50/5)*10 -> 100.
      expect(maskPenalty(light(21))).toBe(798 + 1200 + 0 + 100);

      // A checkerboard scores ZERO on all four: no run reaches 5, no 2x2 is uniform, no three dark
      // modules are adjacent, and 221/441 dark is 50.11% - inside N4's first five-point band.
      const checker = light(21).map((row, r) => row.map((_, c) => (r + c) % 2 === 0));
      expect(checker.flat().filter(Boolean)).toHaveLength(221);
      expect(maskPenalty(checker)).toBe(0);

      // The pair that isolates N3. 11x11 all light: N1 198, N2 300, N4 100.
      expect(maskPenalty(light(11))).toBe(198 + 300 + 0 + 100);

      // The same grid with the finder-like run written across row 0. N1 falls to 184 and N2 to 279
      // because that row is no longer uniform, N4 falls to 90 because five modules are now dark - and
      // N3 contributes 40, the only rule that fires. An exact expectation is what makes a disabled
      // rule fail here; a `toBeGreaterThan` would not.
      const withFinder = light(11);
      [true, false, true, true, true, false, true, false, false, false, false]
        .forEach((dark, c) => { withFinder[0][c] = dark; });
      expect(maskPenalty(withFinder)).toBe(184 + 279 + 40 + 90);
    });

    /**
     * **THE BITSTREAM, HAND-DERIVED, AND THE ONLY CASE THAT CAN SEE THE PAD BYTES.** A one-byte payload
     * `'A'` at version 1 is `0100` (byte mode) + `00000001` (one character) + `01000001` + `0000`
     * (terminator) = 24 bits = `0x40 0x14 0x10`, and version 1 at level M holds 16 data codewords, so the
     * remaining thirteen are pad - alternating from `0xEC`.
     *
     * Every other case here is blind to those thirteen bytes, because the reader stops after `length`
     * bytes and never looks further. Swapping the two pad codewords would be a defect with nothing at all
     * to detect it, which is why this case exists rather than a round trip standing in for it.
     */
    it('packs the bitstream and the pad codewords exactly as the standard lays them out', () => {
      const codewords = decodeCodewords(encodeQr('A').modules);
      expect(codewords).toEqual([
        0x40, 0x14, 0x10,
        0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec,
      ]);
    });

    /**
     * **THE ERROR-CORRECTION CODEWORDS OF A RENDERED SYMBOL, WHICH NOTHING ELSE IN THIS FILE READS.**
     * The decoder needs no Reed-Solomon - that is why it is cheaper than a second encoder - so every round
     * trip here is blind to the EC bytes. The published worked example pins `errorCorrectionFor` at version
     * 1: ten EC codewords, one block. Versions 2-20 use between 16 and 416 of them over up to sixteen
     * blocks, and until this case existed none of those were looked at by anything.
     *
     * The check is the DEFINING PROPERTY of a Reed-Solomon codeword rather than a second computation of
     * it: a valid codeword polynomial is divisible by the generator, so evaluating it at each of the
     * generator's roots must give zero. That is the decoder's side of the algorithm, not the encoder's, and
     * it needs nothing published beyond the primitive polynomial `0x11D`.
     */
    it('produces error-correction codewords that satisfy the Reed-Solomon syndromes, at every version', () => {
      for (let version = 1; version <= MAX_VERSION; version += 1) {
        const matrix = encodeQr('y'.repeat(byteCapacity(version)));
        expect(matrix.version).toBe(version);
        const blocks = decodeBlocks(matrix.modules);

        // The block shape itself, derived the same way the standard shares codewords out.
        const expectedEc = [10, 16, 26, 36, 48, 64, 72, 88, 110, 130,
          150, 176, 198, 216, 240, 280, 308, 338, 364, 416][version - 1];
        expect(blocks.reduce((n, b) => n + b.ec.length, 0)).toBe(expectedEc);

        for (const [index, block] of blocks.entries()) {
          const codeword = [...block.data, ...block.ec];
          for (let root = 0; root < block.ec.length; root += 1) {
            let accumulator = 0;
            for (const byte of codeword) {
              accumulator = gfMulOracle(accumulator, GF_EXP_ORACLE[root]) ^ byte;
            }
            expect(accumulator,
              `version ${version} block ${index} is not divisible by the generator at root ${root}, so `
              + 'its error correction is wrong and the symbol will not recover from a smudge')
              .toBe(0);
          }
        }
      }
    });

    /**
     * **THE MASK IS CHOSEN, AND UNTIL THIS CASE NOTHING ASSERTED IT WAS CHOSEN WELL.** Every other claim
     * here survives an encoder that always picks mask 0: the penalty figures still hold, the recorded mask
     * still matches the declared one, and every round trip still decodes. But the mask is the whole reason
     * the penalty rules exist - a poorly masked symbol is valid and scans less reliably, which is this
     * task's characteristic defect: correct, plausible, and worse.
     *
     * The eight candidates are built by undoing the applied mask and applying each one, so the comparison
     * is between eight versions of THIS symbol. The reconstruction is checked first: rebuilding with the
     * mask already in force must give back a byte-identical grid, or the eight things being scored include
     * none that is the symbol itself.
     */
    it('chooses the mask with the LOWEST penalty, not merely a valid one', () => {
      // `formatBitsOracle` repeats the encoder's BCH, so it is pinned before it is used: at mask 0 against
      // the published value, and at all eight against the independently-proven reader.
      expect(formatBitsOracle(0)).toBe(FORMAT_XOR);
      for (let mask = 0; mask < 8; mask += 1) {
        expect(readMask(gridWithFormat(21, formatBitsOracle(mask)))).toBe(mask);
      }

      for (const issuer of ISSUERS) {
        const matrix = encodeQr(uriFor(issuer.name));
        expect(withMask(matrix, matrix.mask),
          'rebuilding the symbol with its own mask did not reproduce it, so the candidates below are not '
          + 'eight versions of this symbol and the comparison means nothing')
          .toEqual(matrix.modules);

        const penalties = Array.from({ length: 8 }, (_, mask) => maskPenalty(withMask(matrix, mask)));
        expect(penalties[matrix.mask],
          `${issuer.name}'s symbol uses mask ${matrix.mask} at penalty ${penalties[matrix.mask]}, but mask `
          + `${penalties.indexOf(Math.min(...penalties))} scores ${Math.min(...penalties)}`)
          .toBe(Math.min(...penalties));
        // And the eight are not all the same number, or "the lowest" would be satisfied by any of them.
        expect(new Set(penalties).size).toBeGreaterThan(1);
      }
    });

    it('chooses a mask in range and records the one it actually applied', () => {
      for (const issuer of ISSUERS) {
        const matrix = encodeQr(uriFor(issuer.name));
        expect(matrix.version,
          `${issuer.name} should encode at version ${issuer.version}`).toBe(issuer.version);
        expect(matrix.mask).toBeGreaterThanOrEqual(0);
        expect(matrix.mask).toBeLessThan(8);
        // The format information must DECLARE the mask that was applied. If it declared another, every
        // scanner would unmask with the wrong pattern - and the symbol would still look perfect.
        expect(readMask(matrix.modules)).toBe(matrix.mask);
        expect(readEcIndicator(matrix.modules), 'the symbol declares an error-correction level other than M')
          .toBe(0b00);
      }
    });
  });

  // =================================================================================================
  describe('AC2 the rendered symbol decodes back to the URI', () => {
    /**
     * **THE ORACLE IS PROVEN BEFORE IT IS TRUSTED, AND THIS IS THE CASE THAT DOES IT.** Freeze risk 2 is
     * that a wrong decoder and a wrong encoder agree, and it already happened once: the first `readMask`
     * read the five data bits from positions 4-0 and returned EC indicator 3 for a level-M symbol. The two
     * synthetic grids below are the published level-M format values, placed by hand, decoded with no
     * encoder involved at all - so this case fails if the reader drifts back to the low end.
     */
    it('PROVES the oracle against published format information before using it', () => {
      // Level M, mask 0. Its five data bits are zero and so is its BCH remainder, which is why this
      // value IS the XOR mask - the one format value statable without reciting a table.
      expect(readMask(gridWithFormat(21, FORMAT_XOR))).toBe(0);
      expect(readEcIndicator(gridWithFormat(21, FORMAT_XOR))).toBe(0b00);

      // Level M, mask 5: data bits 0b00101 at positions 14-10. A low-end read would return 0 here, not
      // 5, so this is the non-vacuous half - the first version of the reader failed exactly this.
      const maskFive = ((0b00101 << 10) | 0) ^ FORMAT_XOR;
      expect(readMask(gridWithFormat(21, maskFive))).toBe(5);
      expect(readEcIndicator(gridWithFormat(21, maskFive))).toBe(0b00);
    });

    it('REJECTS a corrupted symbol, so a round trip is not reading past the modules', () => {
      const matrix = encodeQr(uriFor(ISSUERS[0].name));
      const corrupted = matrix.modules.map((row) => [...row]);
      // The first cell on the placement path carries the top bit of the mode indicator, so flipping it
      // makes the mode something other than byte mode and the decoder must refuse rather than guess.
      const [row, col] = placementPath(matrix.version)[0];
      corrupted[row][col] = !corrupted[row][col];
      expect(() => decodeQr(corrupted)).toThrow(/not byte mode/);
    });

    it('REJECTS the transpose, which is the mutant a glance cannot catch', () => {
      const matrix = encodeQr(uriFor(ISSUERS[0].name));
      let decoded: string | undefined;
      try {
        decoded = decodeQr(transpose(matrix.modules));
      } catch {
        decoded = undefined;
      }
      expect(decoded, 'a transposed symbol decoded to the URI, so the oracle is reading symmetrically')
        .not.toBe(uriFor(ISSUERS[0].name));
    });

    it('decodes the matrix the encoder produced, at every issuer length', () => {
      for (const issuer of ISSUERS) {
        const uri = uriFor(issuer.name);
        expect(decodeQr(encodeQr(uri).modules), `the symbol for ${issuer.name} does not carry its URI`)
          .toBe(uri);
      }
    });

    it('decodes a payload at the exact capacity of every version in range', () => {
      for (let version = 1; version <= MAX_VERSION; version += 1) {
        const payload = 'x'.repeat(byteCapacity(version));
        const matrix = encodeQr(payload);
        expect(matrix.version).toBe(version);
        expect(decodeQr(matrix.modules), `a full version ${version} symbol does not round trip`)
          .toBe(payload);
      }
    });

    /** The claim T66 actually owns: the symbol ON THE SCREEN carries the URI the server sent. */
    it('decodes the SVG the screen rendered back to the exact URI it was given', async () => {
      const { container, uri } = await enroll();
      const svg = symbol(container);
      expect(svg).not.toBeNull();

      const rendered = matrixFromSvg(svg!);
      expect(rendered).toHaveLength(encodeQr(uri).modules.length + QUIET_ZONE_MODULES * 2);
      expect(decodeQr(stripQuietZone(rendered, QUIET_ZONE_MODULES)),
        'the rendered symbol does not decode to the URI the server sent')
        .toBe(uri);
    });

    it('surrounds the symbol with a four-module light quiet zone', async () => {
      const { container } = await enroll();
      const rendered = matrixFromSvg(symbol(container)!);
      expect(QUIET_ZONE_MODULES).toBe(4);
      const border = quietZoneModules(rendered, QUIET_ZONE_MODULES);
      expect(border.length).toBeGreaterThan(0);
      expect(border.filter(Boolean),
        'a dark module sits in the quiet zone, so the border is not light and a scanner may miss the symbol')
        .toHaveLength(0);
      // Without the positive half, a zero-width zone would satisfy "no dark modules in the border".
      expect(stripQuietZone(rendered, QUIET_ZONE_MODULES).flat().filter(Boolean).length)
        .toBeGreaterThan(0);
    });
  });

  // =================================================================================================
  describe('AC1 the provisioning URI is shown verbatim', () => {
    it('renders the URI the server sent, character for character', async () => {
      const { container, uri } = await enroll();
      expect(container.textContent).toContain(uri);
    });

    it('shows it for every issuer length, not only the default', async () => {
      for (const issuer of ISSUERS) {
        const { container, uri } = await enroll(issuer.name);
        expect(container.textContent, `${issuer.name}'s URI is not on screen`).toContain(uri);
        if (mounted) {
          const { root, container: host } = mounted;
          await act(async () => { root.unmount(); });
          host.remove();
          mounted = undefined;
        }
        vi.unstubAllGlobals();
        installBrowserRequest();
      }
    });
  });

  // =================================================================================================
  describe('AC5 the URI is an alternative to the QR, not a footnote to it', () => {
    it('puts the URI in a text node of its own, selectable rather than drawn', async () => {
      const { container, uri } = await enroll();
      const carriers = [...container.querySelectorAll('*')]
        .filter((element) => element.textContent?.trim() === uri);
      expect(carriers.length,
        'no element holds the URI as its own text, so it cannot be selected or read out')
        .toBeGreaterThan(0);
      // It must be TEXT, not something inside the symbol: an `<svg>` descendant is drawn, not selectable.
      expect(carriers.some((element) => element.closest('svg') !== null)).toBe(false);
      expect(carriers[carriers.length - 1].tagName).toBe('P');
    });

    it('gives the symbol an accessible name from the catalogue, and a hint beside it', async () => {
      const { container } = await enroll();
      const svg = symbol(container)!;
      expect(svg.getAttribute('role')).toBe('img');
      expect(svg.getAttribute('aria-label')).toBe(en.mfa.qrAccessibleName);
      expect(container.textContent).toContain(en.mfa.manualEntryHint);
      expect(container.textContent).toContain(en.mfa.provisioningUriLabel);
    });

    it('moves focus to the heading when the code arrives, so the step is announced', async () => {
      const { container } = await enroll();
      await settleUntil(() => document.activeElement === heading(container));
      expect(document.activeElement,
        'focus stayed where it was, so a screen reader is not told the setup code appeared')
        .toBe(heading(container));
    });
  });

  // =================================================================================================
  describe('AC4 the secret reaches no second origin', () => {
    it('renders no element that could fetch or leak to another origin', async () => {
      const { container } = await enroll();
      for (const selector of ['img', 'iframe', 'script', 'link', 'object', 'embed', 'source', 'track',
        '[src]', '[srcset]', 'use', 'image', 'a[href]']) {
        expect([...container.querySelectorAll(selector)],
          `the screen rendered ${selector}, which can carry the provisioning URI off this origin`)
          .toHaveLength(0);
      }
    });

    it('sends exactly one request, to this origin and no other', async () => {
      const { sent } = await enroll();
      expect(sent).toHaveLength(1);
      for (const request of sent) {
        expect(new URL(request.url).origin).toBe(window.location.origin);
      }
    });

    it('names no outside origin and no hand-rolled transport in its own source', async () => {
      for (const file of PRODUCTION_FILES) {
        const code = stripComments(await read(file));
        for (const forbidden of [
          /https?:\/\//, /\bfetch\s*\(/, /XMLHttpRequest/, /EventSource/, /WebSocket/,
          /sendBeacon/, /new Image\s*\(/, /createElement\(\s*['"](img|script|iframe|link)/,
        ]) {
          expect(code, `${file} reaches outside this origin, which L9 forbids for the TOTP secret`)
            .not.toMatch(forbidden);
        }
      }
    });
  });

  // =================================================================================================
  describe('AC6 the call is the generated client, bearing this tab\'s token', () => {
    it('POSTs the contract path once, with the bearer', async () => {
      const { sent } = await enroll();
      expect(sent).toHaveLength(1);
      expect(sent[0].path).toBe(ENDPOINT);
      expect(sent[0].method).toBe('POST');
      expect(sent[0].authorization).toBe(`Bearer ${TOKEN}`);
    });

    /**
     * **THE CONTROL THAT STOPS THE RECORDER REPORTING A CONSTANT.** Asserting the header equals
     * `Bearer <TOKEN>` is satisfied just as well by a transport that invents the string, and the case above
     * could not tell the difference. Retaining a different token has to move the recorded value, which it
     * can only do if the value came off the request.
     */
    it('carries THIS tab\'s token, not a constant the recorder made up', async () => {
      clearAccessToken();
      retainAccessToken('a-different-token-entirely');
      const { sent } = installTypedTransport(uriFor(ISSUERS[0].name));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => symbol(container) !== null);

      expect(sent).toHaveLength(1);
      expect(sent[0].authorization).toBe('Bearer a-different-token-entirely');
      expect(sent[0].authorization).not.toBe(`Bearer ${TOKEN}`);
    });

    it('declares the path through the generated client rather than assembling a URL', async () => {
      const code = stripComments(await read(SCREEN));
      expect(code).toMatch(/createAuthApi\(tabSessionBoundary\(navigate\)\)/);
      expect(code).toMatch(/\.POST\(\s*'\/accounts\/me\/mfa\/totp'/);
      // The contract declares this path; the screen must not build it out of pieces.
      expect(code).not.toMatch(/`[^`]*\/accounts[^`]*`/);
    });
  });

  // =================================================================================================
  describe('AC7 nothing is persisted', () => {
    it('writes to no store while showing the secret', async () => {
      // `Storage.prototype` catches BOTH `localStorage` and `sessionStorage` - spying on one would leave
      // the other open, which is the house pattern for exactly that reason.
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
      const cookiesBefore = document.cookie;

      const { container, uri } = await enroll();
      expect(container.textContent).toContain(uri);

      expect(setItem, 'the screen wrote to a store while the provisioning URI was on screen')
        .not.toHaveBeenCalled();
      expect(removeItem).not.toHaveBeenCalled();
      expect(document.cookie).toBe(cookiesBefore);
    });

    /**
     * **T70 NARROWED THIS CASE, AND THE BAN IT REPLACED WAS THE WEAKER INSTRUMENT.**
     *
     * This list forbade `/navigator\.clipboard/` and `/writeText/` outright, and T70 built
     * copy-to-clipboard for the recovery codes - so the ban fired on a feature the spec requires.
     * Deleting the two needles would have given up the claim; keeping them would have blocked R11's last
     * clause. Neither is right, because **neither states what this suite is actually about.** T66's subject
     * is the PROVISIONING URI, which is secret material (`BeginEnrollResponse` returns no separate secret
     * field because the secret is inside the URI), and what matters is not whether a clipboard call exists
     * on this screen - it does - but whether the SECRET can reach it.
     *
     * So the storage needles stay as they were for every file, and the clipboard becomes a claim with an
     * argument: exactly one write, and its argument is the codes. A ban cannot say that.
     */
    it('names no persistence API at all, and keeps the secret out of the one clipboard call', async () => {
      for (const file of PRODUCTION_FILES) {
        const code = stripComments(await read(file));
        for (const forbidden of [
          /localStorage/, /sessionStorage/, /indexedDB/i, /document\.cookie/, /caches\b/,
        ]) {
          expect(code, `${file} reaches for a store, and what it would store is the TOTP secret`)
            .not.toMatch(forbidden);
        }
        const writes = [...code.matchAll(/writeText\(((?:[^()]|\([^()]*\))*)\)/g)].map((match) => match[1]);
        for (const written of writes) {
          expect(written, `${file} passes something other than the recovery codes to the clipboard, and `
            + 'the provisioning URI is a secret with no business leaving this page')
            .toBe("recoveryCodes.join('\\n')");
        }
        expect(code, `${file} names the provisioning URI inside a clipboard call`)
          .not.toMatch(/writeText\([^)]*(provisioningUri|uri)/i);
      }
      // AND THE SCAN IS NOT VACUOUS: the one write exists, so the loop above measured something. Without
      // this, a task that deleted the copy control would leave this case passing on an empty list.
      const screen = stripComments(await read(SCREEN));
      expect(screen.match(/writeText\(/g) ?? [],
        'the screen makes no clipboard call at all, so the claim above about its argument is empty')
        .toHaveLength(1);
    });
  });

  // =================================================================================================
  describe('AC8 account/mfa is no longer inert, and is still gated', () => {
    it('resolves to the enrollment screen through the real route table', async () => {
      const { container } = await enroll();
      expect(heading(container)?.textContent).toBe(en.mfa.heading);
      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${MFA_PATH}`);
      expect(symbol(container)).not.toBeNull();
    });

    it('redirects to sign-in when the tab holds no token', async () => {
      clearAccessToken();
      const { sent } = installTypedTransport(uriFor(ISSUERS[0].name));
      const container = await arrive(MFA_PATH);

      expect(router?.state.location.pathname).toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
      expect(symbol(container)).toBeNull();
      // And it must not have begun enrollment on the way past: a secret minted for a redirect is a
      // secret nobody will ever confirm.
      expect(sent).toHaveLength(0);
    });
  });

  // =================================================================================================
  describe('AC9 every word on the screen comes from the catalogue', () => {
    it('uses exactly the keys the catalogue declares for this feature, and no others', async () => {
      const code = stripComments(await read(SCREEN));
      const used = new Set([...code.matchAll(/\bt\(\s*'(mfa\.[A-Za-z]+)'\s*\)/g)].map((m) => m[1]));
      const declared = new Set(Object.keys(en.mfa).map((key) => `mfa.${key}`));
      expect(used.size).toBeGreaterThan(0);
      expect([...used].sort(),
        'the screen uses a key the catalogue does not declare, or leaves one declared and unused')
        .toEqual([...declared].sort());
    });

    it('holds none of those sentences as a literal in any production file', async () => {
      for (const file of PRODUCTION_FILES) {
        const code = stripComments(await read(file));
        for (const sentence of Object.values(en.mfa)) {
          expect(code, `${file} holds user-facing copy as a literal, which L11 forbids`)
            .not.toContain(sentence);
        }
      }
    });

    it('renders every one of those sentences through i18n, so none is dead', async () => {
      const { container } = await enroll();
      const text = container.textContent ?? '';
      for (const key of ['heading', 'manualEntryHint', 'provisioningUriLabel'] as const) {
        expect(text, `mfa.${key} is declared but never reaches the screen`).toContain(en.mfa[key]);
      }
      expect(symbol(container)?.getAttribute('aria-label')).toBe(en.mfa.qrAccessibleName);
    });
  });

  // =================================================================================================
  describe('AC10 failure comes from response.ok and nothing else', () => {
    it('shows the one failure sentence when the response is not ok, and no symbol', async () => {
      installTypedTransport(uriFor(ISSUERS[0].name), 500);
      const container = await arrive(MFA_PATH);
      await settleUntil(() => (container.textContent ?? '').includes(en.mfa.beginFailureMessage));

      expect(container.textContent).toContain(en.mfa.beginFailureMessage);
      expect(symbol(container), 'a failed begin still drew a QR, so it drew one of nothing').toBeNull();
      expect(container.textContent).not.toContain('otpauth://');
    });

    it('fails the same way when the transport rejects outright', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
      const container = await arrive(MFA_PATH);
      await settleUntil(() => (container.textContent ?? '').includes(en.mfa.beginFailureMessage));

      expect(container.textContent).toContain(en.mfa.beginFailureMessage);
      expect(symbol(container)).toBeNull();
    });

    /**
     * **THE ONE ENTRY THIS LIST DROPS FROM T59's, AND WHY.** T59 forbids `data` on its two surfaces because
     * `contracts/api/auth.yaml` declares only a `204` for both, so any body read there reads a field the
     * contract never promised. This operation declares a `201` whose body REQUIRES `provisioningUri`, so
     * `data` is the contract being kept. Everything else T59 forbids is forbidden here too: there is no
     * typed `error` for this operation, so reaching for one would invent a field.
     */
    it('consults response.ok and no status, error or problem document', async () => {
      const code = stripComments(await read(SCREEN));
      // POSITIVE FIRST: deleting the branch would satisfy every forbidden-read assertion below.
      expect(code, 'the screen no longer consults response.ok, so it cannot report failure at all')
        .toMatch(/response\.ok/);
      /*
       * TASK 68 MADE `/\.json\(/` POSITIONAL, FOR THE SAME REASON T67 HAD TO DO IT TO `/parseAs/` ABOVE -
       * and this is the second needle in this one case to be file-scoped when its claim was about a call.
       *
       * The claim is that THE BEGIN CALL reads no field the `201` does not declare. T68's confirm call
       * parses its own body on purpose: `openapi-fetch` throws on an unparseable one, which would report a
       * failed enrollment after an irreversible success, so the screen clones the response and parses it
       * with a catch. That is a different call, a different contract and a different concern, and a
       * file-level needle could not tell them apart - it would have forced the confirm call back into a
       * shape that misreports a 200.
       *
       * So `.json(` is asserted NOT to appear inside the begin call's handler, and counted elsewhere. The
       * other needles stay file-level because none of them is legitimate anywhere in this screen.
       *
       * **TWO, NOT ONE, SINCE TASK 72 - AND THE NUMBER CAME DOWN FROM THREE WHILE T72 WAS BEING BUILT.**
       * T68's confirm call parses its 200; T72's regenerate call parses its 200 for the new codes. T72
       * first parsed its 400 the same way, to tell `current-password-mismatch` from `validation-error`,
       * and that third parse NEVER SETTLED: measured, `openapi-fetch` parses a non-2xx body itself even
       * under `parseAs: 'stream'`, so `response.bodyUsed` is already true when the handler runs and the
       * clone waits forever. The problem document comes from the destructured `error` instead.
       *
       * Both remaining parses are clone-and-catch parses outside the begin handler, which is what this
       * case is actually about.
       */
      expect(code.match(/\.json\(/g) ?? [], 'a call started parsing a body itself')
        .toHaveLength(2);
      expect(code, 'the BEGIN call parses its own body, which openapi-fetch already does for it')
        .not.toMatch(/'\/accounts\/me\/mfa\/totp',[\s\S]{0,200}?\.json\(/);
      /*
       * **`/response\.status/` WAS IN THIS LIST AND T71 REMOVED IT, BECAUSE THE PREMISE WAS WRONG RATHER
       * THAN THE SCOPE.** It was here because `auth.yaml` declares a single 201 for this operation, so
       * reading a status looked like reaching for something the contract does not describe.
       *
       * **The contract is incomplete, and the server was measured** (T71 Phase 4, running stack,
       * 2026-12-05): `POST /accounts/me/mfa/totp` on an account with a CONFIRMED enrollment answers
       * **409** - `MfaService.beginEnroll` throws `MfaAlreadyEnrolledException` before any write. That is
       * the only signal this client has that the visitor is enrolled at all, and R12 needs it, so reading
       * it is now correct. T71 owns that branch.
       *
       * The rest of the list stays, and the reason it stays is sharper than it was: the screen still must
       * not read the problem DOCUMENT here. There is no declared `type` to branch on - and two fixtures
       * in this package carried a `type` the server has never sent, so code branching on one would have
       * passed every test it had. **Status: yes. Document: no.**
       *
       * This is the same narrowing T66 already performed on `.json(` eight lines above, for the same
       * reason in the same block: a file-level needle cannot tell two calls apart.
       */
      /*
       * **TASK 72 NARROWED THIS LIST TO THE BEGIN HANDLER, which is the narrowing the block above
       * predicted in writing: "a file-level needle cannot tell two calls apart."** It is the third needle
       * in this one case to need it, after `.json(` and `parseAs`.
       *
       * "Status: yes. Document: no." is still exactly right FOR THIS CALL. It is wrong for T72's, and
       * measurably so: `POST /accounts/me/mfa/recovery-codes` answers 400 for a wrong password AND 400
       * for a blank code, as `current-password-mismatch` and `validation-error` - measured on the running
       * stack. The status alone cannot say which credential was refused, so that call must read the
       * problem `type`, and a file-level needle would have forced it to blame the password for a code the
       * visitor never typed.
       *
       * The window runs from the begin call to the end of the effect that holds it, which is where the
       * next declaration begins.
       */
      const begun = code.indexOf(".POST('/accounts/me/mfa/totp', {})");
      expect(begun, 'the begin call could not be located, so the needles below scan an empty string')
        .toBeGreaterThan(-1);
      const beginHandler = code.slice(begun, code.indexOf('\n  function ', begun));
      // A SENTINEL, because a window that collapsed to nothing cannot fail any negative below.
      expect(beginHandler, 'the begin window is empty or unbounded').toContain('provisioningUri');
      expect(beginHandler.length, 'the begin window ran past its own effect').toBeLessThan(2600);
      for (const forbidden of [
        /\berror\b/, /error\.type/, /error\.title/, /error\.detail/,
        /classifyRejection/, /ProblemDetail/,
      ]) {
        expect(beginHandler, 'the begin call reads a response field this operation does not declare')
          .not.toMatch(forbidden);
      }
      /*
       * TASK 67 MADE THIS A FILE-LEVEL CLAIM THAT CANNOT BE TRUE, so it is narrowed to the call it was
       * always about. A bare `not.toMatch(/parseAs/)` said "this FILE never streams", and the two calls in
       * this file now need OPPOSITE treatment: the begin 201 carries `provisioningUri`, which must be
       * parsed, while the confirm 200 carries ten recovery codes that are T68's to show exactly once, so
       * T67 must NOT parse it - `generatedClientCallsDoNotParseBodiesTheyNeverRead` requires
       * `parseAs: 'stream'` on any call that ignores its body, or a 200 with a non-JSON body would reach
       * the failure arm. Both rules are right; only this needle's scope was wrong.
       *
       * So the claim became positional: exactly one `parseAs` in the file, and not in the begin call's
       * options.
       *
       * TASK 68 LEFT IT AT ONE, and the near-miss is worth recording. T68 shows the ten codes, so its
       * plan was to let `openapi-fetch` parse the confirm body and take this needle to zero. Measurement
       * refused: `openapi-fetch` throws on an unparseable body, which would have shown the confirm FAILURE
       * line on a 200 whose enrollment was already irreversibly confirmed. So the confirm call still
       * streams and parses the clone itself, and the count stays exactly one - for a different reason than
       * T67 had, which is why this positional claim is the right shape and a bare `not.toMatch(/parseAs/)`
       * would have been wrong in both directions.
       */
      /*
       * **TWO FROM T71, AND THE POSITIONAL CLAIM BELOW IS WHY THE COUNT CAN GROW SAFELY.** T71's `DELETE`
       * streams because its outcome is a status and it reads no body at all - the second legitimate
       * non-reader on this screen. The count is what makes a new one visible; the line beneath is what
       * keeps BEGIN out of the set, which is this case's actual claim.
       */
      expect(code.match(/parseAs/g) ?? [], 'a fourth call started streaming, or the begin call did')
        .toHaveLength(3);
      expect(code, 'the 201 carries a body that must be parsed, so parseAs must stay absent from BEGIN')
        .not.toMatch(/'\/accounts\/me\/mfa\/totp',\s*\{[^}]*parseAs/);
    });

    it('CITES T59\'s two surfaces rather than re-proving the mechanism on them', async () => {
      const t59 = await read('features/account/identityErrorsIdenticalAcrossTokenStates.test.tsx');
      expect(t59, 'T59 no longer holds the response.ok scan this screen is the third surface of')
        .toContain("'%s consults response.ok and nothing else'");
      expect(t59).toContain('.toMatch(/response\\.ok/);');
      // Its two surfaces, by file, so a rename of either breaks this citation rather than silently
      // leaving T66 claiming a precedent that moved.
      expect(t59).toContain('features/account/VerifyScreen.tsx');
      expect(t59).toContain('features/account/PasswordResetScreen.tsx');
    });
  });

  // =================================================================================================
  describe('AC11 the task claims only the first clause of R11', () => {
    /**
     * The recovery codes, their acknowledgement, disabling, regenerating and the tree-wide accessibility
     * gate all belong to later tasks. Cited by their verification names, so moving one breaks this case
     * instead of letting T66 quietly annex it.
     *
     * **TASK 67 WAS THE FIRST ROW TO FALL AWAY, AND IT FELL AWAY BY BEING BUILT.** This list held
     * `[67, 'enrollmentConfirmRequiresLiveCode']` and the scan below forbade the word `confirm` anywhere in
     * the screen. R11 clause 2 then put the confirm step in that same file, which is not T66 annexing
     * anything - it is the successor arriving. So the row is removed and the scan narrowed to T68-T72,
     * rather than the exclusion being left to fail or quietly loosened.
     *
     * **THIS WAS A DEVIATION FROM T67'S FROZEN BRIEF**, which listed this file under "Files NOT to modify"
     * on the reasoning that T67 changed nothing T66 reads. That reasoning was incomplete in a way worth
     * recording: T66 pinned a SCOPE-EXCLUSION SCAN over a file it shares with every later MFA task, so any
     * successor must edit it. A closed task's suite is not immutable when its subject is what a shared file
     * does not yet do.
     */
    const EXCLUDED: readonly [number, string][] = [
      [68, 'voluntaryEnrollmentShowsRecoveryCodesExactlyOnce'],
      [69, 'recoveryCodesNeverPersistedClientSide'],
      [70, 'recoveryCodesRequireAcknowledgement'],
      [71, 'disableMfaRequiresPasswordAndCode'],
      [72, 'regenerateRecoveryCodesShowsOnce'],
      [135, 'phase1ScreensPassAccessibilityChecks'],
    ];

    it('names each excluded task by the verification that owns it', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      for (const [number, verification] of EXCLUDED) {
        expect(tasks, `task ${number} no longer verifies ${verification}, so this exclusion is stale`)
          .toMatch(new RegExp(`^${number}\\. \\*\\*.*\`${verification}\``, 'm'));
      }
    });

    it('builds none of what those tasks own', async () => {
      const code = stripComments(await read(SCREEN));
      // TASK 67 REMOVED TWO NEEDLES AND TASK 68 REMOVED THE THIRD, and which ones went is the record of
      // what each was allowed to add. T67 dropped `/\bconfirm\b/i` and `/\bcode\b.*input/i` because R11
      // clause 2 IS a confirm step with a code input, and left a comment here saying `/recovery/i` was
      // "the needle that matters most, because T67's own 200 response carries the ten codes T68 must show
      // exactly once". T68 IS THAT TASK, so this edit is the one that comment predicted. What is left is
      // everything T69 to T72 own, and none of it is built: no acknowledgement gate, no disable, no
      // regenerate.
      // TASK 70 REMOVED `/acknowledge/i`, AND IT HAD TO LEAVE ALL THREE SCANS AT ONCE. T66, T67 and T68
      // each run a DIFFERENT needle list against the SAME file, so the effective rule on
      // `MfaEnrollmentScreen.tsx` is their UNION - and removing a needle from fewer than all three would
      // have narrowed nothing while reading as though it had. That union is stated, applied and pinned in
      // ONE place now: `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12, which also asserts that this
      // list is exactly its row. What is left here is T71's and T72's.
      // TASK 71 TOOK ITS OWN WORD. `/\bdisable\b/i` named R12, which is now built on this screen, so the
      // needle would forbid the thing the specification asks for. T72's `/regenerate/i` is untouched, and
      // the union in `recoveryCodesRequireAcknowledgement.test.tsx`'s AC12 is re-stated to match.
      /*
       * **TASK 72 TOOK THE LAST WORD IN THIS LIST, so the loop is gone with it.** `/regenerate/i` named
       * R13, which is now built on this screen, and `/mfa\/recovery-codes/` named its endpoint. An
       * emptied loop would read like a rule while forbidding nothing; what replaces it is the claim that
       * NO LATER TASK OWNS WORDS ON THIS SCREEN - the four MFA endpoints in `auth.yaml` are now all built
       * and all called from here.
       *
       * Not "nothing comes after T72", which is false and grep-falsifiable: T73 exercises this screen -
       * L5 calls the bootstrap path "the SPA's own wizard" - and T74 reads whether MFA is confirmed from
       * an API-key screen. Neither adds an endpoint or a word here, which is why the path set below is
       * the right instrument and a needle list is not. `recoveryCodesRequireAcknowledgement`'s AC12 pins
       * both verification names.
       */
      const mfaPaths = [...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)]
        .map((match) => match[1]!))].sort();
      expect(mfaPaths, 'the screen calls a set of MFA paths this file does not recognise - if a FIFTH '
        + 'endpoint has appeared then there is a later task again, and this file needs a forbidden needle '
        + 'for it the way it held one for T72').toEqual([
        '/accounts/me/mfa/recovery-codes',
        '/accounts/me/mfa/totp',
        '/accounts/me/mfa/totp/confirm',
      ]);
      for (const forbidden of [] as RegExp[]) {
        expect(code, 'the screen reaches into a later task in the MFA sequence').not.toMatch(forbidden);
      }
      // THREE posts now: begin (T66), confirm (T67) and regenerate (T72). A FOURTH would be a later
      // task's call arriving early, which is what this count is for - it was never about the number.
      expect(code.match(/\.POST\(/g) ?? []).toHaveLength(3);
      // THE RECOVERY-CODES ENDPOINT IS NO LONGER FORBIDDEN HERE - it is T72's and T72 is built. It is
      // named ONCE, by the regenerate call, and the `mfaPaths` set above is what proves the screen names
      // no MFA path beyond the three it owns.
      expect(code.match(/mfa\/recovery-codes/g) ?? [], 'the recovery-codes endpoint is named more than '
        + 'once, so some second call reaches it').toHaveLength(1);
      // THREE NOW, NOT TWO. T71's disable is a `DELETE` to the begin path - `/accounts/me/mfa/totp` -
      // so the literal appears a third time for a third operation. The claim is unchanged: every MFA path
      // this screen names is one of its own.
      expect(code.match(/mfa\/totp(\/confirm)?'/g) ?? [], 'the screen names an MFA path that is not its own')
        .toHaveLength(3);
    });
  });
});
