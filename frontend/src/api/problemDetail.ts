import {
  PROBLEM_CURRENT_PASSWORD_MISMATCH, PROBLEM_VALIDATION_ERROR, type components,
} from '@themistra/api-client';

/**
 * T56 - classifying an RFC 9457 problem document, for R17 clause 1.
 *
 * **THE DISCRIMINATOR IS `type`, NOT THE STATUS.** `/accounts/me/password` answers two different failures
 * with the same `400`: a wrong current password and a rejected new one. A screen that keys on the status
 * cannot tell them apart, and one that renders `detail` unconditionally shows an **empty message** for the
 * mismatch, because that problem carries a title and no detail.
 *
 * **THE URIs ARE TYPED, AND THAT IS NOT DECORATION.** The first version of T56's contract amendment wrote
 * them as an about:blank fragment; the server emits a checky.pro problems URI
 * (see the registry in @themistra/api-client). The host is NOT spelled here, because the scan that
 * forbids it reads RAW SOURCE and does not strip comments - a prose mention would fail it exactly as
 * code would, which is the right behaviour for a rule about what ships.
 * (`ProblemTypes.java:11-26`). Branching on a value the server never sends would have failed **quietly**,
 * because an unmatched `type` falls through to the generic arm and looks like it is working. So the two
 * values are now an `enum` in the contract, `openapi-typescript` emits them as a literal union, and the
 * constants below are declared with that union's type: **a typo is now a `tsc` error.**
 *
 * **THREE SHAPES, ALL MEASURED** against the real client rather than assumed. With `parseAs: 'stream'`:
 *
 * | reply | `typeof error` |
 * |---|---|
 * | well-formed `problem+json` | `object`, with `detail` |
 * | malformed body | **`string`** - the library falls back to `response.text()` |
 * | empty body, `content-length: 0` | **`undefined`** |
 *
 * `parseAs` is consulted ONLY inside `if (response.ok)`, so the error branch parses regardless. That is why
 * T175's `parseAs: 'stream'` and this task coexist with no manual parsing: nothing parses on success, and
 * the library parses the problem document on failure. A naive `error.detail` would throw on the string
 * shape and read `undefined` on the empty one, which is what AC7 and TR125 are about.
 */
type ProblemDetail = components['schemas']['ProblemDetail'];

/*
 * IMPORTED, NOT SPELLED. The URIs live in `@themistra/api-client` beside the generated types whose
 * contract they belong to - see that file's note. Two scans forbid an absolute URL anywhere in app
 * source, and `shellBuildsAndMounts`'s is a blanket regex with no excusal; a problem type is an
 * identifier that is never fetched, so the right move was to put it where contract vocabulary lives
 * rather than to teach a security scan an exception.
 */
const VALIDATION_ERROR = PROBLEM_VALIDATION_ERROR;
const CURRENT_PASSWORD_MISMATCH = PROBLEM_CURRENT_PASSWORD_MISMATCH;

/**
 * What a screen should show. `policy` carries the server's own sentence; the other two carry nothing,
 * because the screen supplies its own copy for them.
 */
export type Rejection =
  | { kind: 'policy'; message: string }
  | { kind: 'mismatch' }
  | { kind: 'unknown' };

/**
 * `policy` is returned ONLY when a non-empty `detail` is actually present. R17 asks for the server's
 * message *as returned*, so a `validation-error` with no detail is not a message to show - it falls to
 * `unknown` rather than rendering an empty region, which is the same hazard as the mismatch arm.
 */
export function classifyRejection(error: unknown): Rejection {
  if (typeof error !== 'object' || error === null) return { kind: 'unknown' };

  const problem = error as ProblemDetail;
  if (problem.type === CURRENT_PASSWORD_MISMATCH) return { kind: 'mismatch' };
  if (problem.type === VALIDATION_ERROR && typeof problem.detail === 'string' && problem.detail !== '') {
    // VERBATIM, AND NEVER MATCHED (OQ-T56-8). Three policy reasons share this type - blank, length and
    // breach - and they differ only in this sentence. Testing it for the word "breach" to decide anything
    // would make the client the author of a distinction the server already made. TR127 plants that test.
    return { kind: 'policy', message: problem.detail };
  }
  return { kind: 'unknown' };
}
