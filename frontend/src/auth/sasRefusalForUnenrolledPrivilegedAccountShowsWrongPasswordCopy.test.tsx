/// <reference types="node" />
/**
 * `sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy` (package.md §8) — R10, L5, L4, L2.
 *
 * R10 says a SAS refusal for an unenrolled MERCHANT or ADMIN shows the wrong-password copy. The premise this
 * file was built on was MEASURED IN THE BACKEND in Phase 0, and it changes what there is to verify:
 *
 *     `TotpAuthenticationProvider.java:100-101` throws `BadCredentialsException("Bad credentials")` for a
 *     MERCHANT or ADMIN with no confirmed enrollment - the SAME exception with the SAME message as an unknown
 *     user (`:118-119`), a wrong password (`:125`) and a bad TOTP (`:132`). Its class comment (`:49-56`)
 *     records that a distinct "please enroll" signal was CONSIDERED AND REJECTED, because a reply that said
 *     "your password was right but you are not enrolled" is a password-correctness oracle.
 *
 * SO THE REFUSAL IS A LOGIN FAILURE, NOT AN AUTHORIZATION ERROR, and the wrong-password copy R10 names is
 * SAS's own login page - server-rendered, on the identity origin, and not this bundle's (L2). The visitor
 * never leaves it, so no SPA screen is reached at all on that path. This file does not get to assert the
 * refusal sentence, because the refusal sentence is not ours to assert.
 *
 * WHAT IS OURS, AND IT IS THE WHOLE OF R10's OBLIGATION ON THE CLIENT:
 *
 *     **the SPA knows nothing about enrollment, and every sign-in failure it can observe ends the same way.**
 *
 * Both halves matter and they fail differently. A SPA that LEARNED about enrollment - a branch, a sentence, a
 * module, a catalogue key - would be able to leak what the backend deliberately does not say. A SPA whose
 * failures DIVERGED would turn the authorization error response into the oracle the backend refused to be: a
 * callback is reachable with a chosen `error=` code, so a screen that said something different for one code
 * than another would answer questions about an account to anyone who can put a URL in front of a visitor.
 *
 * WHY THIS IS A FILE RATHER THAN A PARAGRAPH. Both halves are ABSENCE claims, so they pass by default, and
 * vacuity rather than incorrectness is the dominant risk. Four instruments, and every one of them is shown to
 * report DIRTY before it is trusted (AC11, T22-D14):
 *   1. a CONTENT SCAN over the comment-stripped tree for enrollment vocabulary, including `two-factor`;
 *   2. a PATH SCAN over the production file names, which catches an `EnrollMfaScreen.tsx` that says nothing
 *      incriminating inside itself;
 *   3. a GATING SCAN for account-state-shaped and role-shaped names, which is the shape a divergence would
 *      take BEFORE any copy existed to notice;
 *   4. a CATALOGUE SCAN over every user-facing string, with the `signIn.*` key set pinned to exactly six.
 * And one comparison - the OUTCOME STRUCT - which carries the uniformity half.
 *
 * WHY `two-factor` IS IN THE CONTENT PATTERN AND T27's SCAN WAS NOT ENOUGH (Kimi F3, accepted in part).
 * Measured: T27's `MFA_IDENTIFIER_SOURCE` does NOT match `"two-factor authentication"`, because its alternative
 * is `multi[-_ ]?factor`. So Kimi's own example sentence -
 *
 *     "Your account needs two-factor authentication set up before you can sign in"
 *
 * - would have passed every scan in this package. That is the hole, and it is the reason this file's content
 * pattern exists at all rather than deferring to T27's.
 *
 * WHY `required`, `incomplete` AND `please` ARE NOT IN IT (Kimi F3, the rejected half, and the important one).
 * Kimi asked for them. They would forbid the ordinary form-validation copy that tasks 43-57 are specified to
 * write - "Email is required", "Please enter an amount" - so the scan would block a permitted feature while
 * reporting an R10 breach. That is T26's lesson in its exact form: a guard must not forbid what the spec
 * permits. The pattern below names enrollment, not politeness.
 *
 * WHY THE GATING SCAN NEVER LOOKS FOR `state ===` (Kimi F6, accepted, suggested pattern refused). Kimi's
 * `state === 'PENDING_ENROLLMENT'` suggestion generalises to a bare `state ===`, which was MEASURED to have
 * three legitimate hits: `CallbackScreen.tsx`'s two OAuth `state` comparisons - the very checks R8 requires -
 * and `registerServiceWorker.ts:72`'s `installing.state === 'installed'`, a Workbox lifecycle read. A scan
 * that fired on those would be deleted by the next person to see it fail. It keys on the NAME OF THE THING
 * BEING ASKED ABOUT instead, which is T26's namespace lesson: `accountState`, `.mfaEnrolled`, `requiresMfa`,
 * `enrollmentState`, `mfaRequired`, `PENDING_ENROLLMENT`, and a role comparison. All measured to zero hits, so
 * none of them fires on anything that exists, and a case below proves the scan stays SILENT on
 * `CallbackScreen`'s own comparisons.
 *
 * WHY THE NOTICE IS NOT IN THE OUTCOME STRUCT, which the Phase 4 brief asked for and reality refused.
 * MEASURED: `SignInScreen.tsx:22` takes the notice in a `useState` initialiser, and `takeSignInNotice()` CLEARS
 * on read (`signInNotice.ts:22-26`). By the time a test can look, the screen has already consumed it, so the
 * taker returns `null` on every path - after a discard and after a success alike. A struct field reading it
 * would have been identical for the right and the wrong reason, and a test that TOOK it before the screen
 * rendered would have changed the copy it was also measuring. The notice is observed HERE THROUGH THE RENDERED
 * DOCUMENT, which is where it reaches the visitor anyway. Recorded as T28-D3.
 *
 * WHY THE CONSOLE SWEEP LOOKS FOR THE NEEDLE AND NOT FOR SILENCE. MEASURED: this suite's jsdom environment
 * emits React's own "testing environment is not configured to support act(...)" warning through
 * `console.error`, so a sweep asserting NOTHING was written would fail on ambient noise unrelated to T28. It
 * asserts instead that nothing the SPA wrote to any channel CONTAINS the error code, description or URI, which
 * is also the claim R10 actually makes. A sentinel per channel proves each one is read.
 *
 * WHAT THIS FILE CANNOT DO, said plainly because a page of green invites the opposite conclusion:
 *   - It cannot verify the refusal copy. That is SAS's server-rendered login page (L2, T28-D1). The only test
 *     that could is `oidcRoundTripEndToEnd`, which has no suite and no owning task.
 *   - It cannot prove the SPA is enrollment-blind for libraries nobody named. The content and path scans are
 *     enumerative; T27's dependency-manifest check is the one instrument in this package that fires on an
 *     arrival rather than on a word.
 *   - It cannot see a divergence introduced in a screen that does not exist yet. Only two routes have
 *     elements; the scans cover the tree, so a new screen is scanned, but no struct comparison reaches it.
 *   - It performs no navigation (T23-D5). `document.cookie` is empty and there is no `indexedDB` in jsdom, so
 *     those two surfaces are declared out of reach rather than swept and reported clean. `window.name` IS
 *     swept, at Kimi's I4 request.
 *
 * THE MUTATION HARNESS THAT SCORED THIS FILE is `.ai/prompts/frontend/T28/artifacts/07-mutation-harness.py`
 * (Kimi I7), run as `python3 -I .ai/prompts/frontend/T28/artifacts/07-mutation-harness.py [filter]` from
 * anywhere in the repository. It EDITS PRODUCTION SOURCE and reverts with `git checkout -- src/` plus
 * `git clean`, so everything under `frontend/src/` must be committed before it runs. 23 mutants; the one that
 * ever survived was MB04, which wrote `error_description` into `document.title` - see `surfacesAfter`.
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, type Mock, vi } from 'vitest';
import { en } from '../i18n/catalogue';
import { createI18n } from '../i18n/i18n';
import { DENYLISTED_NAVIGATION_PATHS } from '../pwa/navigationDenylist';
import { AUTHORIZE_STORAGE_KEYS } from './authorizeRequest';

// ---------------------------------------------------------------------------------------------------------
// The vocabulary, and why each pattern is drawn where it is
// ---------------------------------------------------------------------------------------------------------

/**
 * Enrollment, as a word and as an intent.
 *
 * `two-factor` is the addition this task exists for (see the header). `second factor`, `set up two` and
 * `register your authenticator` are the phrasings a helpful sentence takes when it avoids the word "enroll"
 * altogether - which is exactly how the breach would arrive, since nobody writes "enroll" in product copy.
 *
 * DELIBERATELY ABSENT: `required`, `incomplete`, `please`. Kimi asked for them and they were refused at the
 * Phase 4 gate, because they forbid the form-validation copy tasks 43-57 are specified to write. Do not add
 * them. If a future reader wants to, the reason they are gone belongs in this comment rather than in a commit
 * message nobody will find.
 */
const ENROLLMENT_SOURCE =
  'enroll|enrolment|two[-_ ]?factor|second[-_ ]?factor|multi[-_ ]?factor|set\\s+up\\s+two'
  + '|register\\s+your\\s+authenticator|activate\\s+mfa|pending[-_ ]?enrollment';
// `multi[-_ ]?factor` is Kimi Gap 1, and it closes the exact hole MB17 opened from the other side: T27's
// pattern has `multi-factor` and no `two-factor`, this one had `two-factor` and no `multi-factor`, so each
// file's instrument was blind to the phrasing the other caught. The optional separator covers `multifactor`
// too, so no second alternative is needed.

/**
 * A FRESH regex per use. A `g`-flagged constant carries `lastIndex` between calls, so a shared one answers
 * differently on its second `.test()` than on its first - found in T27's own first draft, where it made a case
 * pass in isolation and fail after a neighbour matched.
 */
function enrollmentWords(): RegExp {
  return new RegExp(ENROLLMENT_SOURCE, 'gi');
}

function namesEnrollment(text: string): boolean {
  return new RegExp(ENROLLMENT_SOURCE, 'i').test(text);
}

/**
 * The shape a divergence takes in code, keyed on the NAME OF THE THING BEING ASKED ABOUT.
 *
 * Never `state ===`: measured, three legitimate hits, two of them the OAuth comparisons R8 requires. A case
 * below asserts this scan finds none of them, because an instrument that fires on the code it is protecting
 * gets deleted rather than fixed.
 */
const ACCOUNT_STATE_SOURCE =
  'accountState|account_state|\\.mfaEnrolled|mfa_enrolled|requiresMfa|requires_mfa|enrollmentState'
  + '|enrollment_state|mfaRequired|mfa_required|PENDING_ENROLLMENT'
  + "|role\\s*[=!]==|\\.role\\s*[=!]==|=== *'(?:MERCHANT|ADMIN)'|=== *\"(?:MERCHANT|ADMIN)\""
  // Kimi Gap 4, accepted IN PART. `roles.includes('MERCHANT')` was a real hole: it is a role gate that names
  // no `role ===`. The other half of the finding - `account.type === 'MERCHANT'` - was already caught, by the
  // `=== 'MERCHANT'` alternatives above; the case below measures that rather than taking the claim.
  + "|\\.includes\\s*\\( *['\"](?:MERCHANT|ADMIN)";

function accountStateGates(): RegExp {
  return new RegExp(ACCOUNT_STATE_SOURCE, 'g');
}

/**
 * THE ONE PERMITTED ROLE GATE (task 81). R27 requires the SPA to offer the admin area to ADMIN and COMPLIANCE
 * only, and `auth/roles.ts` is where that is decided. It is not a gate on a failed sign-in, which is what this
 * scan exists for: it runs behind the session, over the access token's `roles`, and decides only what to
 * OFFER. Exact file, exact hit, exact count, so a second role comparison anywhere - including a second one in
 * this file - is still reported. The case beside the scan holds the lower bound: the hit is really there.
 */
const PERMITTED_ROLE_GATES: ReadonlyArray<{ file: string; hit: string; count: number }> = [
  { file: 'auth/roles.ts', hit: ".includes('admin", count: 1 },
  // TASK 98 (frozen D1): the second gate in the same file. Invoices are offered to MERCHANT only (`payments.yaml`:
  // every operation is `[MERCHANT]`). It decides what to OFFER behind the session, never a sign-in outcome.
  { file: 'auth/roles.ts', hit: ".includes('merchant", count: 1 },
];

/** Real-tree gate hits that no `PERMITTED_ROLE_GATES` row accounts for. */
function unpermittedGates(hits: ReadonlyArray<{ file: string; hit: string }>) {
  const budget = new Map(PERMITTED_ROLE_GATES.map((row) => [`${row.file}\u0000${row.hit}`, row.count]));
  return hits.filter((hit) => {
    const key = `${hit.file}\u0000${hit.hit.toLowerCase()}`;
    const left = budget.get(key) ?? 0;
    if (left === 0) return true;
    budget.set(key, left - 1);
    return false;
  });
}

/**
 * Enrollment in a FILE OR DIRECTORY NAME (Kimi F5).
 *
 * The content scan cannot see this: a module named `EnrollMfaScreen.tsx` whose body spells nothing out would
 * pass it, and T27's import scan only catches it once something imports it. `mfa`, `totp` and `authenticator`
 * are included here although they are not enrollment words, because a file is named for what it does and this
 * is the one scan where the broader net costs nothing - measured zero hits across all 24 production files.
 */
function enrollmentShapedPath(): RegExp {
  return /enroll|enrolment|two[-_]?factor|second[-_]?factor|\bmfa\b|mfa[A-Z_-]|totp|authenticator/i;
}

/**
 * What NO user-facing string may ever mention, on any screen.
 *
 * The second factor, in every spelling. There is no screen in this application where this vocabulary is
 * permitted today: R11's voluntary enrollment wizard is tasks 56-60's and does not exist yet, and when it does
 * its copy will need a row in `PERMITTED_COPY` below with a reason - which is the friction that table is for.
 */
const ALWAYS_FORBIDDEN_COPY =
  ENROLLMENT_SOURCE
  + '|\\bmfa\\b|authenticator|\\botp\\b|\\btotp\\b|one[-_ ]?time|recovery|backup\\s+code|security\\s+key'
  + '|passkey|webauthn|not\\s+enrolled';

/**
 * What a FAILED SIGN-IN may never mention, which is a different and narrower claim - and getting this wrong
 * was the most serious defect either review of this file found (Kimi I5, enlarged at the Phase 9 gate).
 *
 * The first draft put all of this in one global pattern. Measured against `spec/frontend/tasks.md`, SIX of
 * these terms forbid copy a later task is SPECIFIED to write:
 *
 *     \brole\b       tasks 88-89, `getEffectiveRoles` and `assignRole`
 *     merchant       tasks 28 and 73 name MERCHANT; the admin area lists merchants
 *     administrator  tasks 81-89, the whole admin area
 *     suspended      task 85, `adminSuspendAccount`
 *     locked         task 87, `adminUnlockAccount`
 *     \bcode\b       Kimi's own instance: a postal, reference or country code
 *
 * So the global version would have been discovered by task 81 failing a test in `src/auth/` - the worst place
 * to find out that a guard forbids a specified feature. It is the error class the other half of Kimi's F3 was
 * REJECTED for at the Phase 4 gate ("a guard must not forbid what the spec permits", T26's lesson), committed
 * here in a worse form.
 *
 * Scoped to the keys a failed sign-in can show, this is a BETTER statement of R10, not a weaker one. R10 says
 * a failed sign-in discloses nothing about the account. It does not say the application may never use the
 * word "role".
 */
const SIGN_IN_FORBIDDEN_COPY =
  '\\bcode\\b|locked|lockout|suspended|\\brole\\b|merchant|administrator|disabled|deactivated';

/** The key prefixes a failed sign-in can render. Everything else is another screen's copy. */
const SIGN_IN_SCOPED_PREFIXES = ['signIn.', 'callback.'] as const;

/**
 * Copy permitted despite matching, with the reason. EMPTY TODAY - measured, zero hits across all ten values.
 * A future "Postal code" on a sign-in screen belongs here with a reason rather than in a narrowed pattern.
 */
const PERMITTED_COPY: ReadonlyArray<{ key: string; why: string }> = [
  // TASK 82: two status words whose KEY names a lockout or a suspension. D-033 (task 82): the ADMIN-only account lookup shows the status of an account to a trusted operator, the one disclosure L4 was scoped to exclude. It is in the admin. group, so the sign-in-scoped claim is untouched.
  { key: 'admin.statusLocked', why: 'task 82, D-033: an ADMIN reads an account status; behind the session gate and the role.' },
  { key: 'admin.statusSuspended', why: 'task 82, D-033: an ADMIN reads an account status; behind the session gate and the role.' },
  /*
   * TASK 66, and `ALWAYS_FORBIDDEN_COPY`'s own note called this shot: "R11's voluntary enrollment wizard
   * ... when it does its copy will need a row in PERMITTED_COPY below with a reason - which is the friction
   * that table is for." (That note says the wizard is "tasks 56-60's"; it is tasks 66-72. Tasks 60-65 were
   * removed in full, which is why the range drifted - recorded, not corrected, since it is prose.)
   *
   * Every row below is copy on a screen reachable ONLY behind the session gate. The narrower claim - that a
   * FAILED SIGN-IN mentions none of this - is held by the scoped scan over `SIGN_IN_SCOPED_PREFIXES`, and
   * these keys are in the `mfa.` group, so that claim is untouched.
   */
  { key: 'mfa.heading', why: 'task 66: "Set up an authenticator app" is the enrollment screen name.' },
  { key: 'mfa.manualEntryHint', why: 'task 66: names the authenticator app and the manual alternative.' },
  { key: 'mfa.provisioningUriLabel', why: 'task 66: the key is in the mfa. group; its VALUE is neutral.' },
  { key: 'mfa.qrAccessibleName', why: 'task 66: the accessible name a screen reader reads for the QR.' },
  { key: 'mfa.submitting', why: 'task 66: the key is in the mfa. group; its VALUE names no factor.' },
  { key: 'mfa.beginFailureMessage', why: 'task 66: the key is in the mfa. group; its VALUE is generic.' },
  /*
   * TASK 67's five, on exactly task 66's terms: every one is copy on a screen reachable only behind the
   * session gate, and all five are in the `mfa.` group, so the scoped claim over `SIGN_IN_SCOPED_PREFIXES`
   * - that a FAILED SIGN-IN mentions none of this - is untouched.
   */
  { key: 'mfa.totpCodeLabel', why: 'task 67: "Code from your authenticator app". The visitor has to be told which app to open.' },
  { key: 'mfa.confirmAction', why: 'task 67: the key is in the mfa. group; its VALUE is "Confirm".' },
  { key: 'mfa.confirming', why: 'task 67: the key is in the mfa. group; its VALUE names no factor.' },
  { key: 'mfa.confirmFailureMessage', why: 'task 67: one line for four server failures; it names the app to re-check and blames no code.' },
  { key: 'mfa.confirmSuccessMessage', why: 'task 67: "Your authenticator app is set up." No recovery code in it - T68 owns those.' },
  /*
   * TASK 68's four (R11 clause 3), and the row above predicted them. THIS TABLE'S CLAIM IS THE NARROW ONE
   * AND IT STILL HOLDS: no string a visitor sees while being REFUSED A SIGN-IN may mention enrollment, a
   * factor, a code or a lockout, because a refusal that says why tells an attacker which accounts are
   * privileged. These four are read at the end of a voluntary enrollment the visitor started, behind the
   * session gate, after a password and a live code have already succeeded. Nobody being refused can reach
   * them.
   *
   * Three are flagged on the KEY grammar, which no visitor reads. The one whose VALUE names a recovery
   * code is the heading, and a heading that does not name the thing beneath it is not a heading.
   */
  { key: 'mfa.recoveryCodesHeading', why: 'task 68: "Your recovery codes" - names the list it heads, at the end of a voluntary enrollment.' },
  { key: 'mfa.recoveryCodesWarning', why: 'task 68: the key is in the mfa. group; its VALUE names neither a factor nor a code - it says these are shown once.' },
  { key: 'mfa.recoveryCodesAccessibleName', why: 'task 68: what a screen reader reads in place of the list. Never rendered on a refusal path.' },
  { key: 'mfa.recoveryCodesMissingMessage', why: 'task 68: the key is in the mfa. group; its VALUE says the setup worked and the codes could not be shown.' },
  /*
   * TASK 70's five (R11's last clause), on the same terms a fourth time. What makes them admissible is not
   * that they are harmless words - three of them name a recovery code outright - but WHERE they can be
   * read: after a password, a live code and a server-side confirmation, inside a voluntary enrollment the
   * visitor started, on a route a signed-out visitor cannot reach. A refusal path renders none of them.
   *
   * `accountLinkLabel` IS THE ONE WORTH LOOKING AT TWICE, because it is flagged on the `mfa.` group prefix
   * and on nothing else: its value is "Go to your account", which names a destination and no factor. It is
   * in this table because the key grammar is deliberately unbounded - `signIn.mfaRequired` has no word
   * boundary before `mfa`, which is T27's lesson - and the price of that breadth is rows like this one.
   */
  { key: 'mfa.recoveryCodesAcknowledgeLabel', why: 'task 70: "I have saved my recovery codes somewhere I can get to them." R11 asks for an EXPLICIT acknowledgement, so the label must name what is acknowledged; a visitor being refused a sign-in is never asked it.' },
  { key: 'mfa.recoveryCodesCopyAction', why: 'task 70: the key is in the mfa. group; its VALUE is "Copy codes".' },
  { key: 'mfa.recoveryCodesCopiedMessage', why: 'task 70: "Your recovery codes were copied." The result of the one action on that screen whose outcome the visitor cannot otherwise see.' },
  { key: 'mfa.recoveryCodesCopyFailedMessage', why: 'task 70: the same outcome negated, naming the alternative rather than a retry - a blocked clipboard is not fixed by clicking again.' },
  { key: 'mfa.accountLinkLabel', why: 'task 70: flagged on the mfa. group prefix alone; its VALUE is "Go to your account" and names no factor, no code and no lockout.' },
  /*
   * TASK 71's ten (R12). THE FIRST ROWS IN THIS TABLE WHOSE VALUES NAME THE SECOND FACTOR OUTRIGHT, and
   * they are permitted for the reason this table exists rather than in spite of it.
   *
   * The claim this file holds is about a FAILED SIGN-IN: an unenrolled privileged account is refused with
   * the same copy as a wrong password, so no string reachable from that refusal may hint that enrollment
   * is the real problem. Every string below is reachable only from `/app/account/mfa`, behind the session
   * gate, by a visitor who has already authenticated - and it is reachable only when the server has
   * already told the screen the account IS enrolled (a 409 from begin). A sign-in that failed reaches
   * none of them.
   */
  { key: 'mfa.disableHeading', why: 'task 71: "Turn off your authenticator app". Names the device and the action; conducts no authentication.' },
  { key: 'mfa.disableIntro', why: 'task 71: says both credentials are required and that the recovery codes stop working. R12 asks for the password and the code in its own words; this is the sentence that says why.' },
  { key: 'mfa.disablePasswordLabel', why: 'task 71: "Your current password". A re-authentication of an already-authenticated session, not a sign-in (L2 is untouched: SAS still owns every login step).' },
  { key: 'mfa.disableAction', why: 'task 71: names what the button does - turn two-factor authentication off. Spelled out rather than softened, because a visitor removing the protection on their account should read what they are removing.' },
  { key: 'mfa.disabling', why: 'task 71: the in-flight line, matching submitting and confirming.' },
  { key: 'mfa.disableSuccessMessage', why: 'task 71: reports that it is off and what changes next sign-in. It DESCRIBES a future login; it does not conduct one.' },
  { key: 'mfa.disableIncompleteMessage', why: "task 71: the LOCAL refusal - R12's central claim is that the client requires both values before calling the operation, so this names what is missing with no request having been sent and no server verdict to report." },
  { key: 'mfa.disablePasswordRejectedMessage', why: 'task 71: the 400, measured as current-password-mismatch. Says the password was wrong and that two-factor authentication is STILL ON, which is the reassurance the sentence exists for.' },
  { key: 'mfa.disableCodeRejectedMessage', why: 'task 71: the 401, measured as mfa-invalid-code. Separate from the line above because the server really distinguishes them; conflating the two would send a visitor to re-read their authenticator app when their password was the problem.' },
  { key: 'mfa.disableFailureMessage', why: 'task 71: the unknown arm - an undeclared status or a transport failure. Reports the one thing certainly true: nothing changed.' },
  /*
   * TASK 72 (R13). ELEVEN KEYS, AND THE SCAN FLAGS THEM FOR TWO DIFFERENT REASONS - nine on their VALUE
   * and two on their KEY, which is why they are all listed individually rather than as a prefix. Every
   * one is shown only behind the session gate, to a visitor who has already authenticated, on a screen a
   * failed sign-in cannot reach. This scan's claim is about what a REFUSED SIGN-IN can see; none of this
   * is reachable from one.
   */
  { key: 'mfa.regenerateAction', why: 'task 72: the affordance and the submit label. Flagged on its value, which names recovery codes.' },
  { key: 'mfa.regenerateHeading', why: 'task 72: the heading for the regenerate view. NOT `mfa.heading`, which says "Set up an authenticator app" and is false for an already-enrolled account replacing its codes.' },
  { key: 'mfa.regenerateIntro', why: 'task 72: flagged on its KEY, not its value. Says what stops working - measured: two successive regenerations shared 0 of 10 codes, so a saved list is worthless once the 200 is issued.' },
  { key: 'mfa.regeneratePasswordLabel', why: 'task 72: flagged on its KEY. R13 requires `PasswordAndTotpRequest`, so the form re-authenticates an already-authenticated action, as R12 and R16 do.' },
  { key: 'mfa.regenerating', why: 'task 72: the in-flight line, so the live region says something between the submit and the reply.' },
  { key: 'mfa.regenerateSuccessMessage', why: 'task 72: the new set has arrived. NOT `mfa.confirmSuccessMessage` - nothing was set up, and it also says what the success cost: the old codes no longer work.' },
  { key: 'mfa.regenerateIncompleteMessage', why: 'task 72: the local refusal. R13 requires both credentials before the call, so the commonest failure is one the server never saw.' },
  { key: 'mfa.regeneratePasswordRejectedMessage', why: 'task 72: the 400 whose problem type is `current-password-mismatch`. Read by TYPE because a blank code also answers 400, as `validation-error` - measured.' },
  { key: 'mfa.regenerateCodeRejectedMessage', why: 'task 72: the 401, measured as `mfa-invalid-code`.' },
  { key: 'mfa.regenerateNotEnrolledMessage', why: 'task 72: the 404, measured as `mfa-not-enrolled` and only when the password was RIGHT. Not "try again": there is no enrollment to mint codes against, so trying again can never work.' },
  { key: 'mfa.regenerateFailureMessage', why: 'task 72: the unknown arm. Reports the one thing certainly true: the codes the visitor has now still work.' },
  { key: 'apiKeys.requirementMessage', why: 'task 74: R24\'s fixed copy for a refused API-key creation. States what a key REQUIRES, never the cause: the same 403 answers a USER with two-factor, a USER without it and a MERCHANT without it (measured). On an authenticated screen, so R10\'s sign-in rule does not reach it.' },
  { key: 'admin.assignTemplateConflictMessage', why: 'task 91: the ATOMIC 409 for a template containing MERCHANT or ADMIN, measured as `invalid-state` "must have a confirmed TOTP enrollment before it can hold" the role, with none of the template granted. Says what a role in the TEMPLATE requires of another account, on the ADMIN-only lookup behind the session gate; R10\'s sign-in rule does not reach it.' },
  { key: 'admin.assignRoleConflictMessage', why: 'task 89: the 409 for assigning MERCHANT or ADMIN, measured as `invalid-state` "must have a confirmed TOTP enrollment before it can hold" the role. Says what the ROLE requires of another account, on the ADMIN-only lookup behind the session gate; R10\'s sign-in rule does not reach it, and it reveals nothing to the account it names.' },
  { key: 'apiKeys.requirementAction', why: 'task 74: the link R24 asks for, "directing the user to enrollment". Names the destination only.' },
  { key: 'merchantAccess.requirement', why: '2026-12-24 (owner): the request screen states D-031 (merchant access needs two-step sign-in) before anyone asks; the same words for every signed-in visitor, behind the session gate.' },
  { key: 'merchantRequests.needsTwoStep', why: '2026-12-24 (owner): an ADMIN is told why an approval was refused (409, D-031). ADMIN only, behind the session gate.' },
  { key: 'shell.mfa', why: '2026-12-24 (owner): the signed-in banner\'s link to the enrollment wizard. Shown only behind the session gate, never on a sign-in failure; names the destination only.' },
];

function forbiddenCopy(scoped: boolean): RegExp {
  const source = scoped ? `${ALWAYS_FORBIDDEN_COPY}|${SIGN_IN_FORBIDDEN_COPY}` : ALWAYS_FORBIDDEN_COPY;
  return new RegExp(source, 'gi');
}

/**
 * The key grammar, written out rather than derived.
 *
 * T27 used two explicit constants and this file's first draft computed the second from the first with
 * `ALWAYS_FORBIDDEN_COPY.replace(/\\b/g, '')` (Kimi I2). That worked, and both controls proved it, but it
 * coupled the two grammars through a textual rewrite: an alternative whose meaning depended on a `\b` would
 * have been silently changed rather than reported. Written out, the difference between the two is readable.
 *
 * WHY THE KEY GRAMMAR HAS NO WORD BOUNDARIES. A key is an identifier, so `signIn.mfaRequired` has no boundary
 * before `mfa` and `signIn.enterTotp` none before `totp`. T27's first draft missed `signIn.enterTotp` for
 * exactly that reason.
 */
const FORBIDDEN_KEY_SOURCE =
  'enroll|enrolment|two[-_]?factor|second[-_]?factor|mfa|authenticator|otp|totp|one[-_ ]?time'
  + '|recovery|backup|security[-_ ]?key|passkey|webauthn|lockout|locked|suspended';

/**
 * The `signIn.*` keys that exist, pinned as an exact set (Kimi F7, reformulated).
 *
 * Kimi asked for an assertion that the failed-sign-in screen renders exactly `signIn.failed` and
 * `signIn.discarded`. That enumeration is factually wrong and would fail against correct code: the screen
 * renders `heading`, `explanation` and `action` as well, always. The defensible pin is the KEY SET - a new
 * `signIn.*` key is a new sentence somebody added, and this fails until they justify it here.
 *
 * JUSTIFIED, once: `sessionEnded` was added by **task 33** (R22) for a session that had completed and is no
 * longer usable. It could not reuse `discarded`, whose sentence says sign-in did not complete - false for a
 * visitor who signed in hours ago - and L4 does not require the reuse, because L4 makes copy identical across
 * account states and token conditions, not across every event in a session's life. The new key matches no
 * alternative in `FORBIDDEN_KEY_SOURCE` and its sentence names no cause, which the cases below still check.
 */
const SIGN_IN_KEYS = [
  // 2026-12-24 `registerLink`: the sign-in screen's one way to registration; it names no state or factor.
  'action', 'discarded', 'explanation', 'failed', 'heading', 'registerLink', 'sessionEnded', 'starting',
] as const;

// ---------------------------------------------------------------------------------------------------------
// Instrument 1 and 2 — the source and path scans
// ---------------------------------------------------------------------------------------------------------

type ScanTarget = { path: string; code: string };
type Hit = { file: string; hit: string };

/** A production file's code with its comments removed, because a file explains the rules it obeys. */
function strip(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

/**
 * Every production file under `src/`, comment-stripped, with the test files excluded.
 *
 * STRIPPING IS LOAD-BEARING HERE IN A WAY IT IS NOWHERE ELSE IN THE PACKAGE. `CallbackScreen.tsx:84-85` says
 * "task 28 maps even a SAS refusal onto the generic wrong-password copy" - it names this task, in a comment,
 * while explaining the rule this scan enforces. An unstripped scan reads its own justification as the defect,
 * and this file's header does the same thing four times over.
 *
 * The empty case THROWS rather than returning `[]`: a scan over nothing reports clean, which is the single
 * most likely way for this file to pass while proving nothing.
 */
async function productionSources(): Promise<ScanTarget[]> {
  const files = await productionFiles();
  const srcRoot = sourceRoot();
  const targets: ScanTarget[] = [];
  for (const file of files) {
    targets.push({ path: rel(srcRoot, file), code: strip(await readFile(file, 'utf8')) });
  }
  return targets;
}

/** The same tree as PATHS, which is a different claim: a name can incriminate a file whose body does not. */
async function productionPaths(): Promise<string[]> {
  const srcRoot = sourceRoot();
  return (await productionFiles()).map((file) => rel(srcRoot, file));
}

function sourceRoot(): string {
  // Two levels up from this file: `src/auth/<this>` -> `src`. Derived from the runner rather than written, so
  // moving the file does not silently narrow the scan to a directory that no longer exists.
  return dirname(dirname(expect.getState().testPath as string));
}

function rel(root: string, file: string): string {
  return relative(root, file).split(/[\\/]/).join('/');
}

/**
 * The emptiness guard, factored out so the CONTROL cases can call the REAL one.
 *
 * Its first draft was inlined at each call site, and the controls that proved it worked re-implemented the
 * same three lines - so they tested a copy of the logic and would have stayed green if the real guard were
 * deleted. A guard against vacuity that is itself vacuously tested is the joke this file cannot afford.
 */
function refuseEmpty<T>(items: T[], refusal: string): T[] {
  if (items.length === 0) throw new Error(refusal);
  return items;
}

const NO_SOURCES = 'scan refused: no production sources found under src/';
const NO_STRINGS = 'catalogue scan refused: no strings found';

async function productionFiles(): Promise<string[]> {
  async function walk(dir: string): Promise<string[]> {
    const found: string[] = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) found.push(...(await walk(full)));
      else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) found.push(full);
    }
    return found;
  }
  return refuseEmpty((await walk(sourceRoot())).sort(), NO_SOURCES);
}

type PermittedHit = { file: string; hit: string; count: number; why: string };

/**
 * The hits a scan found that no row in the permitted table accounts for.
 *
 * COUNTED, not merely matched: a row says how many times a file may legally say the word, so a second
 * occurrence appearing in a file that was allowed one is reported. Factored out of the case that uses it so
 * the control can drive it with synthetic rows - the real table is empty today, which would otherwise leave
 * this accounting entirely untested.
 */
function unexplained(hits: Hit[], permittedHits: readonly PermittedHit[]): Hit[] {
  const budget = new Map(permittedHits.map((row) => [`${row.file}:${row.hit}`, row.count]));
  return hits.filter((hit) => {
    const key = `${hit.file}:${hit.hit}`;
    const allowed = budget.get(key) ?? 0;
    if (allowed === 0) return true;
    budget.set(key, allowed - 1);
    return false;
  });
}

function hitsOf(targets: ScanTarget[], pattern: RegExp): Hit[] {
  const found: Hit[] = [];
  for (const target of targets) {
    for (const match of target.code.matchAll(pattern)) {
      found.push({ file: target.path, hit: match[0].toLowerCase() });
    }
  }
  return found;
}

/** A hand-written target, for the synthetic violations AC11 requires. Never read from disk. */
function synthetic(path: string, code: string): ScanTarget {
  return { path, code: strip(code) };
}

// ---------------------------------------------------------------------------------------------------------
// Instrument 3 — the catalogue scan
// ---------------------------------------------------------------------------------------------------------

/**
 * Every string in the catalogue, flattened to `a.b.c` keys.
 *
 * The `root` parameter exists for ONE reason: Kimi Gap 6 claimed an array-valued entry would be skipped, and
 * the claim is wrong - `typeof [] === 'object'`, so `Object.entries` walks it and yields index keys. Rather
 * than argue it in a comment, the control below passes a synthetic root containing an array and measures what
 * comes back. A rejected finding that leaves a case behind is worth more than one that leaves a sentence.
 */
function catalogueStrings(root: unknown = en): Array<{ key: string; value: string }> {
  const flat: Array<{ key: string; value: string }> = [];
  const visit = (node: unknown, path: string[]): void => {
    if (typeof node === 'string') {
      flat.push({ key: path.join('.'), value: node });
      return;
    }
    if (typeof node === 'object' && node !== null) {
      for (const [key, value] of Object.entries(node)) visit(value, [...path, key]);
    }
  };
  visit(root, []);
  // Same reason `productionFiles` refuses: an empty catalogue satisfies every claim below.
  return refuseEmpty(flat, NO_STRINGS);
}

/**
 * Two grammars and two scopes.
 *
 * A VALUE is prose, matched word-bounded. A KEY is an identifier, matched unbounded (see
 * `FORBIDDEN_KEY_SOURCE`). The second-factor vocabulary applies to every entry; the account-state vocabulary
 * applies only to the keys a failed sign-in can render, which is Kimi I5 as enlarged at the Phase 9 gate.
 */
function forbiddenCopyEntries(entries: Array<{ key: string; value: string }>): string[] {
  const permitted = new Set(PERMITTED_COPY.map((row) => row.key));
  const flagged: string[] = [];
  for (const entry of entries) {
    if (permitted.has(entry.key)) continue;
    const scoped = SIGN_IN_SCOPED_PREFIXES.some((prefix) => entry.key.startsWith(prefix));
    if (forbiddenCopy(scoped).test(entry.value)) flagged.push(`${entry.key} (value)`);
    else if (new RegExp(FORBIDDEN_KEY_SOURCE, 'i').test(entry.key)) flagged.push(`${entry.key} (key)`);
  }
  return flagged;
}

// ---------------------------------------------------------------------------------------------------------
// Instrument 4 — the console watcher
// ---------------------------------------------------------------------------------------------------------

const CONSOLE_CHANNELS = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const;

type ConsoleChannel = (typeof CONSOLE_CHANNELS)[number];

type ConsoleWatch = { lines: string[]; channels: readonly ConsoleChannel[] };

/**
 * Collects everything written to every console channel.
 *
 * Installed BEFORE the code under test runs, always. AC11 holds the control that a watcher installed
 * afterwards reports nothing - the shape every spy mistake in this package has taken.
 */
function watchConsole(): ConsoleWatch {
  const lines: string[] = [];
  for (const channel of CONSOLE_CHANNELS) {
    vi.spyOn(console, channel).mockImplementation((...args: unknown[]) => {
      lines.push(`${channel}: ${args.map((arg) => String(arg)).join(' ')}`);
    });
  }
  return { lines, channels: CONSOLE_CHANNELS };
}

// ---------------------------------------------------------------------------------------------------------
// The arrival harness
// ---------------------------------------------------------------------------------------------------------

const STATE = 'the-state-this-tab-stored';
const NONCE = 'the-nonce-this-tab-stored';
const CODE = 'THE-AUTHORIZATION-CODE';
const VERIFIER = 'v'.repeat(64);

/** Mints an ID token. Encoded through TextEncoder rather than `btoa(JSON.stringify())`, which throws above U+00FF. */
function tokenWith(claims: unknown): string {
  const segment = (value: unknown) => {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  return `${segment({ alg: 'RS256', kid: 'test' })}.${segment(claims)}.c2lnbmF0dXJl`;
}

function tokenEndpointAnswers(claims: Record<string, unknown> = {}): () => Response {
  return () =>
    new Response(
      JSON.stringify({
        id_token: tokenWith({ nonce: NONCE, sub: 'the-subject', iss: 'http://localhost:5173', ...claims }),
        access_token: 'the-access-token',
        token_type: 'Bearer',
        expires_in: 300,
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
}

function tokenEndpointRefuses(): () => Response {
  return () =>
    new Response(JSON.stringify({ error: 'invalid_grant' }), {
      status: 400,
      headers: { 'content-type': 'application/json' },
    });
}

let mounted: { root: Root; container: HTMLElement } | undefined;

afterEach(() => {
  if (mounted) {
    act(() => mounted?.root.unmount());
    mounted.container.remove();
    mounted = undefined;
  }
  document.body.innerHTML = '';
  // The two surfaces added for Kimi I1 and I4 are GLOBAL and survive a document reset, so one case's sentinel
  // would be the next case's leak. Found while adding them.
  document.title = '';
  window.name = '';
  globalThis.sessionStorage.clear();
  globalThis.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

/** One macrotask turn inside act, because the real `crypto.subtle` settles later than act's microtask flush. */
async function turn(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

function stubFetch(answer: () => Response | Promise<Response>): Mock {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal(
    'Request',
    class extends NodeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' ? new URL(input, 'http://localhost:3000') : input, init);
      }
    },
  );
  const spy = vi.fn(async () => answer());
  vi.stubGlobal('fetch', spy);
  return spy;
}

/** The three items T15 writes and the callback reads back (L16). Seeded so a callback can be admitted at all. */
function seedPkceItems(): void {
  globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.state, STATE);
  globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.nonce, NONCE);
  globalThis.sessionStorage.setItem(AUTHORIZE_STORAGE_KEYS.codeVerifier, VERIFIER);
}

type Arrival = {
  container: HTMLElement;
  router: ReturnType<typeof createMemoryRouter>;
  fetchSpy: Mock;
  unmount(): void;
};

/**
 * Drives the real route graph at the real callback URL, with the token endpoint answering `answer`.
 *
 * The route graph is imported DYNAMICALLY because `vi.resetModules()` runs in `afterEach`: a statically
 * imported module would be a different instance than the screens hold (recorded in T26). A dynamic import is
 * still compile-checked, so a renamed export is a type error rather than a silent `undefined`.
 */
async function arriveAt(query: string, answer: () => Response | Promise<Response>): Promise<Arrival> {
  const fetchSpy = stubFetch(answer);
  const routes = await import('../app/routes');
  const router = createMemoryRouter(routes.appRoutes, {
    basename: routes.APP_BASENAME,
    initialEntries: [`${routes.APP_BASENAME}/${routes.CALLBACK_PATH}${query}`],
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  await turn();
  mounted = { root, container };
  return {
    container,
    router,
    fetchSpy,
    // `arrival.unmount()`, never `mounted = undefined` - abandoning a root without unmounting leaves its
    // effects live, and a second `CallbackScreen` still running would have its writes attributed to the next
    // arrival. T26's own self-review found exactly that defect in its first draft.
    unmount: () => {
      act(() => root.unmount());
      container.remove();
      mounted = undefined;
    },
  };
}

// ---------------------------------------------------------------------------------------------------------
// The outcome struct — the uniformity half of the claim
// ---------------------------------------------------------------------------------------------------------

type Outcome = {
  destination: string;
  historyAction: string;
  search: string;
  hash: string;
  text: string;
  liveText: string[];
  liveRegions: number;
  storedKeys: string[];
  tokenHeld: boolean;
};

/**
 * ONE comparison unit for all four failure kinds, compared with a single `toEqual` over the whole struct.
 *
 * Not a field-by-field comparison spread across cases, and that is the design rather than a shortcut: a
 * forgotten field is exactly where a refusal-specific branch would hide, and a whole-struct `toEqual` cannot
 * forget one. `historyAction` is in it at Kimi's F4 request - a `push` instead of a `replace` would leave a
 * discarded callback reachable with the back button, breaking R8's discard semantics while every other field
 * stayed identical.
 *
 * THE NOTICE IS NOT A FIELD. It is already consumed by the time this runs (see the header, T28-D3); it is
 * observed through `liveText`, which is where it reaches the visitor.
 *
 * `accessToken` is imported DYNAMICALLY, inside this function, in the same module generation the screens hold.
 * A static import would be a stale instance from the generation before `vi.resetModules()` ran, and
 * `tokenHeld` would then read `false` for the right answer by accident.
 */
async function outcomeOf(arrival: Arrival): Promise<Outcome> {
  const { accessToken } = await import('./accessToken');
  const regions = [...document.querySelectorAll('[aria-live], [role=status], [role=alert]')];
  return {
    destination: arrival.router.state.location.pathname,
    historyAction: arrival.router.state.historyAction,
    search: arrival.router.state.location.search,
    hash: arrival.router.state.location.hash,
    text: document.body.textContent ?? '',
    liveText: regions.map((node) => node.textContent ?? ''),
    liveRegions: regions.length,
    storedKeys: Object.keys({ ...globalThis.sessionStorage }).sort(),
    tokenHeld: accessToken.current() !== null,
  };
}

type FailureKind = 'error-response' | 'mismatched-state' | 'refused-exchange' | 'bad-nonce';

/** Every way a sign-in can fail where the SPA is the one that notices. R8's four faults, plus R10's refusal. */
const FAILURE_KINDS: ReadonlyArray<{ kind: FailureKind; why: string }> = [
  { kind: 'error-response', why: "SAS refused - R10's path, including the unenrolled MERCHANT or ADMIN" },
  { kind: 'mismatched-state', why: "the callback is not this tab's (R8, T18)" },
  { kind: 'refused-exchange', why: 'the token endpoint said no (R8, T20)' },
  { kind: 'bad-nonce', why: 'the token was minted for another login (R7, T19)' },
];

function queryFor(kind: FailureKind): string {
  if (kind === 'error-response') return `?error=access_denied&state=${STATE}`;
  if (kind === 'mismatched-state') return `?code=${CODE}&state=a-state-this-tab-never-stored`;
  return `?code=${CODE}&state=${STATE}`;
}

function answerFor(kind: FailureKind): () => Response | Promise<Response> {
  if (kind === 'refused-exchange') return tokenEndpointRefuses();
  if (kind === 'bad-nonce') return tokenEndpointAnswers({ nonce: 'a-nonce-from-another-login' });
  return tokenEndpointAnswers();
}

/**
 * Arrives, measures and cleans up, so four kinds can be compared inside one case.
 *
 * The cleanup is not `afterEach`'s: within one case the module registry is shared, so a held token or a
 * pending notice from the previous arrival would be read as this one's. Everything stateful is reset through
 * the SAME generation the arrival used.
 */
/**
 * Everything one arrival leaves behind, cleared in ONE place.
 *
 * Kimi Gap 2. Phase 10 added `document.title` and `window.name` to the sweep and reset them in `afterEach`,
 * which is too late for the contamination that matters: AC2 measures four arrivals INSIDE a single case, so
 * the first arrival's globals were still set when the second was measured. The deeper defect was that two
 * call sites each cleared their own list and the lists had drifted - the exchange-count loop never cleared
 * `localStorage` either, which Kimi did not catch. There is now one list and no second place to get it wrong.
 *
 * Deliberately NOT called from `afterEach`: the dynamic imports would make it async, and `afterEach` already
 * has `vi.resetModules()`, after which the module state these two functions touch is discarded wholesale.
 */
async function clearArrivalSurfaces(): Promise<void> {
  const { clearAccessToken } = await import('./accessToken');
  const { takeSignInNotice } = await import('./signInNotice');
  clearAccessToken();
  takeSignInNotice();
  document.body.innerHTML = '';
  document.title = '';
  window.name = '';
  globalThis.sessionStorage.clear();
  globalThis.localStorage.clear();
}

async function measure(query: string, answer: () => Response | Promise<Response>): Promise<Outcome> {
  seedPkceItems();
  const arrival = await arriveAt(query, answer);
  await turn();
  const outcome = await outcomeOf(arrival);
  arrival.unmount();
  await clearArrivalSurfaces();
  return outcome;
}

function measureFailure(kind: FailureKind): Promise<Outcome> {
  return measure(queryFor(kind), answerFor(kind));
}

// ---------------------------------------------------------------------------------------------------------
// The leak sweep
// ---------------------------------------------------------------------------------------------------------

type Surface = { name: string; text: string };

/**
 * Every surface a value could survive on, after the discard.
 *
 * THE DOCUMENT SURFACE REACHES THE TITLE AND THE HEAD, and that is the one hole the mutation harness found.
 * The first draft read `document.body` alone, and MB04 - `document.title = params.get('error_description')`
 * in the discard closure - SURVIVED all 1335 tests. The tab title is read by the visitor, announced by screen
 * readers on navigation, and kept in browser history and session restore, so it outlives the discard in a way
 * the DOM does not. AC4 says "the rendered document"; narrowing that to "body" without saying so is exactly
 * the silent narrowing this package's rules forbid. (Self-review S1, Kimi I1, independently found.)
 *
 * `window.name` is here at Kimi's I4 request - beyond AC4's wording, which is the right direction for a leak
 * sweep. It persists across navigations and jsdom supports it.
 *
 * `document.cookie` and `indexedDB` are NOT here, and that is declared rather than quietly omitted: jsdom
 * gives an empty cookie jar and no `indexedDB`, so sweeping them would report clean for an environmental
 * reason and read as evidence. T22 owns the leak claim across the application; this sweep is R10's slice of it.
 */
function surfacesAfter(arrival: Arrival, consoleWatch: ConsoleWatch): Surface[] {
  return [
    {
      name: 'document',
      text: [
        document.body.textContent ?? '',
        document.body.innerHTML,
        document.title,
        document.head.innerHTML,
      ].join(' '),
    },
    { name: 'window.name', text: window.name },
    { name: 'sessionStorage', text: JSON.stringify({ ...globalThis.sessionStorage }) },
    { name: 'localStorage', text: JSON.stringify({ ...globalThis.localStorage }) },
    { name: 'router location', text: JSON.stringify(arrival.router.state.location) },
    { name: 'console', text: consoleWatch.lines.join('\n') },
  ];
}

/** Which surfaces carry which needle. Returns `surface/needle` pairs so a failure names both. */
function leaks(surfaces: Surface[], needles: string[]): string[] {
  const found: string[] = [];
  for (const surface of surfaces) {
    for (const needle of needles) {
      if (surface.text.toLowerCase().includes(needle.toLowerCase())) found.push(`${surface.name}/${needle}`);
    }
  }
  return found;
}

// ---------------------------------------------------------------------------------------------------------
// AC1 — the refusal is discarded
// ---------------------------------------------------------------------------------------------------------

describe('AC1: a SAS refusal ends in the one discard closure', () => {
  it('routes to the sign-in start with the discarded copy, replacing history, holding no token', async () => {
    const outcome = await measureFailure('error-response');
    expect(outcome.destination).toBe('/app/sign-in');
    expect(outcome.historyAction).toBe('REPLACE');
    expect(outcome.liveText).toEqual([en.signIn.discarded]);
    expect(outcome.tokenHeld).toBe(false);
    // Kimi Gap 5. `search` and `hash` are in the struct, so AC2 would catch a DIVERGENCE - but four kinds that
    // all kept their query string would compare equal and pass. Asserted absolutely here, on the one kind
    // whose arrival URL carried the error code, the description and the URI.
    expect(outcome.search).toBe('');
    expect(outcome.hash).toBe('');
  });

  it('never exchanges the code, because an error response carries none (RFC 6749 §4.1.2.1)', async () => {
    seedPkceItems();
    const arrival = await arriveAt(`?error=access_denied&state=${STATE}`, tokenEndpointAnswers());
    await turn();
    expect(arrival.fetchSpy).not.toHaveBeenCalled();
  });

  it('shows the visitor the same sentence the catalogue owns, not a literal written here', async () => {
    const outcome = await measureFailure('error-response');
    // Both halves matter: the sentence is the catalogue's, and it names no cause. A refusal-specific sentence
    // would satisfy the first and breach R10 through the second.
    expect(outcome.text).toContain(en.signIn.discarded);
    expect(namesEnrollment(outcome.text)).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC1/AC2 — the error branch precedes the state check (Kimi F1)
// ---------------------------------------------------------------------------------------------------------

describe('AC2: the three state shapes are indistinguishable when an error is present', () => {
  /**
   * Kimi F1, accepted at the Phase 4 gate - and the mutation harness then showed the accept was REDUNDANT.
   *
   * THE ORDERING IS NOT THIS FILE'S CLAIM, and the block was renamed to say so (Kimi I6, self-review S2).
   * `callbackWithMismatchedStateIsDiscarded.test.tsx` owns it, under the name "the error check still precedes
   * the comparison (D-12 ordering)", and owns it PROPERLY: it spies on `getItem` and asserts the stored state
   * is never READ on an error path, which observes the order even though the outcome does not change. Measured:
   * MB12 (the branch deleted) and MB23 (the branch MOVED below the state check) are both killed by that case
   * and by nothing in this file - because this file compares OUTCOMES, and the three shapes discard identically
   * under either order.
   *
   * What the case below does prove is still worth having, and it is a different thing: the three shapes are
   * INDISTINGUISHABLE. That forecloses a FUTURE divergence rather than today's order.
   *
   * `CallbackScreen.tsx:101-104` tests `error` BEFORE the state comparison at `:138`. If those were swapped, a
   * refusal carrying no `state` and a refusal carrying a matching one would still both discard, but they would
   * discard for different reasons - and anything that later distinguished the reasons would hand an attacker a
   * test for "did this tab start a sign-in". Three `state` shapes, one outcome, is what forecloses it.
   */
  const stateShapes = [
    { label: 'no state parameter at all', query: '?error=access_denied' },
    { label: 'a state this tab never stored', query: '?error=access_denied&state=not-the-stored-one' },
    { label: 'the state this tab did store', query: `?error=access_denied&state=${STATE}` },
  ];

  it('treats all three state shapes identically when an error is present', async () => {
    const outcomes: Array<{ label: string; outcome: Outcome }> = [];
    for (const shape of stateShapes) {
      outcomes.push({ label: shape.label, outcome: await measure(shape.query, tokenEndpointAnswers()) });
    }
    expect(outcomes).toHaveLength(3);
    for (const { label, outcome } of outcomes.slice(1)) {
      expect(outcome, `${label} diverged from the no-state arrival`).toEqual(outcomes[0].outcome);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC2 — outcome equivalence, and the control that it is not blind
// ---------------------------------------------------------------------------------------------------------

describe('AC2: four failure kinds, one outcome', () => {
  it('produces an identical struct for the refusal, a bad state, a refused exchange and a bad nonce', async () => {
    const measured: Array<{ kind: FailureKind; outcome: Outcome }> = [];
    for (const { kind } of FAILURE_KINDS) measured.push({ kind, outcome: await measureFailure(kind) });
    // Guards the loop itself. An absolute four, not `FAILURE_KINDS.length`: both sides of that comparison come
    // from the same array, so it would stay green if the list were emptied and every assertion below became
    // vacuous. R8's four faults are the four this file is for.
    expect(measured).toHaveLength(4);
    expect(measured.map((entry) => entry.kind)).toEqual(FAILURE_KINDS.map((entry) => entry.kind));
    const reference = measured[0];
    for (const { kind, outcome } of measured.slice(1)) {
      expect(outcome, `${kind} diverged from ${reference.kind}`).toEqual(reference.outcome);
    }
  });

  it('CONTROL: the comparison fails on a successful callback, so it is not blind', async () => {
    const failure = await measureFailure('error-response');
    const success = await measure(`?code=${CODE}&state=${STATE}`, tokenEndpointAnswers());
    expect(success).not.toEqual(failure);
    // Named rather than left to `not.toEqual`, which would also pass if only one field differed. A struct
    // comparison is only as strong as the number of fields that actually move, so the four that move are
    // asserted: a success lands on /app/home with no live region and no items, and SINCE TASK 174 with the
    // landing screen's copy. `''` was what an element-less route rendered, never what this control claimed;
    // copy that is plainly not a refusal message separates success from failure more strongly than silence.
    expect(success.destination).toBe('/app/home');
    // GROWN AGAIN BY TASK 42: the authenticated chrome's sign-out label is the first text in the body on
    // the success side, in DOM order. Exact, not `toContain`, for the reason named in
    // `identityErrorsIndistinguishableAcrossAccountStates.test.tsx` beside the same assertion.
    // 2026-12-24: the banner's place links (owner) come before the sign-out label, in DOM order.
    expect(success.text).toBe(`${en.shell.home}${en.shell.merchantAccess}${en.shell.notifications}${en.shell.account}${en.shell.mfa}${en.shell.apiKeys}${en.shell.sessions}${en.shell.signOut}${en.home.heading}${en.home.explanation}`);
    expect(success.liveRegions).toBe(0);
    expect(success.storedKeys).toEqual([]);
    expect(failure.storedKeys.length).toBeGreaterThan(0);
  });

  it('attempts exactly one exchange per failure kind, and none for the refusal', async () => {
    /**
     * Kimi I3, accepted in substance and MOVED out of the struct, which is where Kimi asked for it.
     *
     * A `fetchCount` field would make the equivalence `toEqual` fail BY CONSTRUCTION: the `error=` path
     * exchanges nothing, the other three exchange once. Kimi's recommendation contradicts the case it was
     * placed in.
     *
     * And the reason it belongs outside is the interesting part. An authorization error response carries no
     * `code` to exchange (RFC 6749 §4.1.2.1, and `CallbackScreen.tsx:81-85` says so), so the difference is in
     * the MECHANISM and not in anything the visitor can observe - which is what AC2's struct is about. The gap
     * Kimi identified is real all the same: a retry on one kind and not another would be a uniformity breach,
     * and nothing before this case would have seen it.
     */
    const EXPECTED: ReadonlyArray<{
      label: string;
      query: string;
      answer: () => Response | Promise<Response>;
      exchanges: number;
    }> = [
      { label: 'error-response', query: queryFor('error-response'), answer: answerFor('error-response'), exchanges: 0 },
      { label: 'mismatched-state', query: queryFor('mismatched-state'), answer: answerFor('mismatched-state'), exchanges: 0 },
      { label: 'refused-exchange', query: queryFor('refused-exchange'), answer: answerFor('refused-exchange'), exchanges: 1 },
      { label: 'bad-nonce', query: queryFor('bad-nonce'), answer: answerFor('bad-nonce'), exchanges: 1 },
      // Kimi Gap 3. The block above drives three `state` shapes under an error; this table reached only the
      // one with a matching `state`. None of the three can exchange - an error response carries no `code`
      // (RFC 6749 §4.1.2.1) - but "cannot" was asserted for one of them and assumed for two.
      { label: 'error with no state at all', query: '?error=access_denied', answer: tokenEndpointAnswers(), exchanges: 0 },
      {
        label: 'error with a state this tab never stored',
        query: '?error=access_denied&state=not-the-stored-one',
        answer: tokenEndpointAnswers(),
        exchanges: 0,
      },
    ];
    const counted: Array<{ label: string; exchanges: number }> = [];
    for (const row of EXPECTED) {
      seedPkceItems();
      const arrival = await arriveAt(row.query, row.answer);
      await turn();
      counted.push({ label: row.label, exchanges: arrival.fetchSpy.mock.calls.length });
      arrival.unmount();
      await clearArrivalSurfaces();
    }
    expect(counted).toHaveLength(6);
    expect(counted).toEqual(EXPECTED.map((row) => ({ label: row.label, exchanges: row.exchanges })));
  });

  it('CONTROL: the struct is not a shell of empty fields', async () => {
    const outcome = await measureFailure('error-response');
    // Every assertion in this file rests on these fields carrying something. T27's equivalent struct had an
    // empty `text` on its success path, which is why that file could not use this control; here the discard
    // renders copy, so it can.
    expect(outcome.text.length).toBeGreaterThan(0);
    expect(outcome.liveText.join('').length).toBeGreaterThan(0);
    expect(outcome.storedKeys).toEqual(
      [AUTHORIZE_STORAGE_KEYS.state, AUTHORIZE_STORAGE_KEYS.nonce, AUTHORIZE_STORAGE_KEYS.codeVerifier].sort(),
    );
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC3 — an error that names its cause changes nothing
// ---------------------------------------------------------------------------------------------------------

describe('AC3: naming the cause changes nothing', () => {
  /**
   * The vendor row and the two OIDC description fields are Kimi F2, accepted.
   *
   * The point is not that SAS sends these - it sends `BadCredentialsException` and nothing else, measured in
   * Phase 0. It is that `/app/callback` is a PUBLIC ROUTE and anyone can put any of these in front of a
   * visitor. A screen that behaved differently for `mfa_enrollment_required` than for `access_denied` would be
   * an oracle reachable by URL, which is a worse leak than the one the backend refused to make.
   */
  const NAMED_CAUSES: ReadonlyArray<{ label: string; query: string }> = [
    { label: 'access_denied', query: `?error=access_denied&state=${STATE}` },
    { label: 'invalid_request', query: `?error=invalid_request&state=${STATE}` },
    { label: 'unauthorized_client', query: `?error=unauthorized_client&state=${STATE}` },
    { label: 'login_required', query: `?error=login_required&state=${STATE}` },
    { label: 'interaction_required', query: `?error=interaction_required&state=${STATE}` },
    {
      label: 'a vendor code spelling enrollment',
      query: `?error=mfa_enrollment_required&state=${STATE}`,
    },
    {
      label: 'a description naming two-factor enrollment',
      query:
        `?error=access_denied&state=${STATE}`
        + `&error_description=${encodeURIComponent('Two-factor authentication must be set up before you can sign in')}`,
    },
    {
      label: 'a URI pointing at an enrollment page',
      query:
        `?error=access_denied&state=${STATE}`
        + `&error_uri=${encodeURIComponent('https://id.example/help/enroll-your-authenticator')}`,
    },
  ];

  it('produces the same outcome for every named cause', async () => {
    const measured: Array<{ label: string; outcome: Outcome }> = [];
    for (const cause of NAMED_CAUSES) {
      measured.push({ label: cause.label, outcome: await measure(cause.query, tokenEndpointAnswers()) });
    }
    // Absolute, for the reason spelled out in AC2's loop: a length read from the array under test proves
    // nothing about it.
    expect(measured).toHaveLength(8);
    for (const { label, outcome } of measured.slice(1)) {
      expect(outcome, `${label} produced a different outcome`).toEqual(measured[0].outcome);
    }
  });

  it('shows the enrollment-naming description none of its own words', async () => {
    const DESCRIPTION = 'Two-factor authentication must be set up before you can sign in';
    const outcome = await measure(
      `?error=access_denied&state=${STATE}&error_description=${encodeURIComponent(DESCRIPTION)}`,
      tokenEndpointAnswers(),
    );
    expect(namesEnrollment(outcome.text)).toBe(false);
    expect(outcome.text).not.toContain('Two-factor');
    // The control for the line above: the needle IS enrollment-shaped, so a scan blind to it would pass the
    // assertion for the wrong reason.
    expect(namesEnrollment(DESCRIPTION)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC4 — nothing of the error survives the discard
// ---------------------------------------------------------------------------------------------------------

describe('AC4: the code, description and URI do not survive the discard', () => {
  const CODE_NEEDLE = 'mfa_enrollment_required';
  const DESCRIPTION_NEEDLE = 'Two-factor authentication must be set up';
  const URI_NEEDLE = 'https://id.example/help/enroll-your-authenticator';

  function loudQuery(): string {
    return (
      `?error=${CODE_NEEDLE}&state=${STATE}`
      + `&error_description=${encodeURIComponent(DESCRIPTION_NEEDLE)}`
      + `&error_uri=${encodeURIComponent(URI_NEEDLE)}`
    );
  }

  it('leaves none of the three on the document, either store, the location or any console channel', async () => {
    const watch = watchConsole();
    seedPkceItems();
    const arrival = await arriveAt(loudQuery(), tokenEndpointAnswers());
    await turn();
    const swept = surfacesAfter(arrival, watch);
    // The arrival URL carried all three, because SAS put them there. The claim is about what survives.
    expect(arrival.router.state.location.pathname).toBe('/app/sign-in');
    expect(leaks(swept, [CODE_NEEDLE, DESCRIPTION_NEEDLE, URI_NEEDLE])).toEqual([]);
  });

  it('CONTROL: every swept surface is actually read, proven with a sentinel on each', async () => {
    const watch = watchConsole();
    seedPkceItems();
    const arrival = await arriveAt(loudQuery(), tokenEndpointAnswers());
    await turn();
    // One sentinel per surface, planted by this test rather than by the SPA. If `leaks` does not report all
    // five, a surface in `surfacesAfter` is being collected and never searched - which is how a sweep passes
    // while reading four things and claiming five.
    document.body.append(Object.assign(document.createElement('p'), { textContent: 'SENTINEL-DOCUMENT' }));
    // The title and the head are the surfaces MB04 escaped through, so each gets its own sentinel: a surface
    // added to a sweep without one is a surface nobody has proved is read.
    document.title = 'SENTINEL-TITLE';
    document.head.append(Object.assign(document.createElement('meta'), { name: 'SENTINEL-HEAD' }));
    window.name = 'SENTINEL-WINDOW-NAME';
    globalThis.sessionStorage.setItem('sentinel-session', 'SENTINEL-SESSION');
    globalThis.localStorage.setItem('sentinel-local', 'SENTINEL-LOCAL');
    console.warn('SENTINEL-CONSOLE');
    const swept = surfacesAfter(arrival, watch);
    expect(leaks(swept, ['SENTINEL-DOCUMENT'])).toEqual(['document/SENTINEL-DOCUMENT']);
    expect(leaks(swept, ['SENTINEL-TITLE'])).toEqual(['document/SENTINEL-TITLE']);
    expect(leaks(swept, ['SENTINEL-HEAD'])).toEqual(['document/SENTINEL-HEAD']);
    expect(leaks(swept, ['SENTINEL-WINDOW-NAME'])).toEqual(['window.name/SENTINEL-WINDOW-NAME']);
    expect(leaks(swept, ['SENTINEL-SESSION'])).toEqual(['sessionStorage/SENTINEL-SESSION']);
    expect(leaks(swept, ['SENTINEL-LOCAL'])).toEqual(['localStorage/SENTINEL-LOCAL']);
    expect(leaks(swept, ['SENTINEL-CONSOLE'])).toEqual(['console/SENTINEL-CONSOLE']);
    // The router location is the one surface a test cannot plant into, so it is asserted by content: the
    // sweep reads the real location object, which carries the path it navigated to.
    expect(leaks(swept, ['/app/sign-in'])).toEqual(['router location//app/sign-in']);
  });

  it('CONTROL: a measured arrival leaves the two GLOBAL surfaces clean for the next one', async () => {
    // Kimi Gap 2. `document.title` and `window.name` outlive a document reset, and AC2 measures four arrivals
    // inside one case - so if `measure` did not clear them, the second arrival would be swept with the first
    // arrival's values still present and a leak could be read as pre-existing noise. Sentinels planted BEFORE
    // the arrival, so this case fails if the clearing is removed from either surface.
    document.title = 'TITLE-SENTINEL-FROM-A-PREVIOUS-ARRIVAL';
    window.name = 'NAME-SENTINEL-FROM-A-PREVIOUS-ARRIVAL';
    await measureFailure('error-response');
    expect(document.title).toBe('');
    expect(window.name).toBe('');
  });

  it('CONTROL: every console channel is watched, not only the ones the flow happens to use', async () => {
    const watch = watchConsole();
    for (const channel of watch.channels) {
      console[channel](`SENTINEL-${channel.toUpperCase()}`);
    }
    expect(watch.lines).toEqual(
      watch.channels.map((channel) => `${channel}: SENTINEL-${channel.toUpperCase()}`),
    );
  });

  it('CONTROL: a console watcher installed after the arrival sees nothing that was written before it', async () => {
    const early = watchConsole();
    console.warn('WRITTEN-BEFORE-THE-SECOND-WATCHER');
    vi.restoreAllMocks();
    const late = watchConsole();
    expect(early.lines).toContain('warn: WRITTEN-BEFORE-THE-SECOND-WATCHER');
    expect(late.lines).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC5 — structural silence, by content
// ---------------------------------------------------------------------------------------------------------

describe('AC5: no production module names enrollment', () => {
  /**
   * Every hit the pattern is allowed to find, with the reason. Empty TODAY, and that is the measured fact
   * rather than an unfilled table: zero hits across all 24 production files, comment-stripped. A future
   * permitted hit belongs here with its reason, which is the friction this table exists to create.
   */
  const PERMITTED_HITS: readonly PermittedHit[] = [
    /*
     * TASK 66 FILLED THIS TABLE, and the comment above predicted the occasion almost exactly: "a future
     * permitted hit belongs here with its reason, which is the friction this table exists to create."
     *
     * **WHAT THIS SUITE PROTECTS IS UNCHANGED.** Its subject is that a SAS refusal for an unenrolled
     * privileged account is indistinguishable from a wrong password - so the claim that matters is about
     * the sign-in surfaces, which AC8's scoped scan still holds absolutely. These three rows are the
     * enrollment screen's own identifier, reached only behind the session gate, and the route entry that
     * attaches it. L5 is explicit that this wizard exists: "the normal USER-level enrollment flow is the
     * bootstrap path."
     */
    {
      file: 'app/routes.tsx',
      hit: 'enroll',
      count: 3,
      why: "task 66 attaches MfaEnrollmentScreen to 'account/mfa'. Three hits, not one: the import name, "
        + 'the import path and the element. A route table that could not name the screen it routes could '
        + 'not route it.',
    },
    {
      file: 'features/mfa/MfaEnrollmentScreen.tsx',
      hit: 'enroll',
      /*
       * **FIVE SINCE TASK 72, AND THE FOUR NEW ONES ARE ALL THE SAME MEASUREMENT.** Regenerating without
       * a confirmed enrollment answers 404 `…/problems/mfa-not-enrolled`, so R13's outcome set has a
       * `not-enrolled` arm: the union member, the setter call, the render comparison and the catalogue key
       * it reaches. The word is in the code because the SERVER says it, not because a sign-in surface
       * hints at it - and this screen is behind the session gate, which is what keeps the leak this scan
       * exists for impossible.
       *
       * COUNTED FROM THE SCAN'S OWN TOTALS, not inferred from the overage: the `two-factor` row below
       * records what reciting a number off a failure's head cost one task ago.
       */
      count: 5,
      why: 'task 66, the screen itself - its exported identifier. Task 72 adds four for the `not-enrolled` '
        + 'arm of R13, which exists because a 404 is measurable on that operation. Its COPY is accounted '
        + "for separately in PERMITTED_COPY, and none of it is reachable from a failed sign-in: this "
        + 'screen is behind the session gate.',
    },
    /*
     * TASK 71. THE CATALOGUE SAYS `two-factor` NOW, AND IT SAYS IT TO TAKE IT AWAY.
     *
     * This scan exists because a sign-in surface must never mention a second factor - an unenrolled
     * privileged account is refused with the SAME copy as a wrong password, so any hint that enrollment is
     * the real problem would be the leak. All six are shown only behind the session gate, to a visitor who
     * has already authenticated, on a screen a failed sign-in cannot reach.
     *
     * **SIX, AND THE FIRST ATTEMPT SAID THREE.** The number was read off the head of this scan's failure
     * output instead of counted - the recited-table mistake, in the row written to fix it. The six are
     * `disableAction`, `disabling`, `disableSuccessMessage`, `disablePasswordRejectedMessage`,
     * `disableCodeRejectedMessage` and `disableFailureMessage`: three of them are rejection lines that say
     * two-factor authentication is STILL ON, which is the most reassuring thing they can say and the
     * reason they say it in words.
     *
     * The phrase is spelled out rather than avoided because the alternative is worse: a button reading
     * 'Turn this off' names nothing, and a visitor about to remove the protection on their account should
     * be told in words what they are removing.
     */
    {
      file: 'i18n/catalogue.ts',
      hit: 'two-factor',
      // SEVEN SINCE TASK 72, MEASURED FROM THIS SCAN'S OWN PER-KEY TOTALS. The seventh is
      // `mfa.regenerateNotEnrolledMessage`, which names the phrase for the opposite purpose to the other
      // six: they say the protection is being removed or is still required, and this one says it was
      // never switched on, which is why "try again" would have been advice that can never work.
      // EIGHT SINCE TASK 74: `apiKeys.requirementMessage`, R24's copy for a refused API-key creation. Its
      // link, "Set up two-factor authentication", is counted by the `set up two` row below instead, because
      // the scan's alternation consumes that phrase first. MEASURED as a budget, which is what this table
      // is: 7 fails and 8 passes. A budget passes when set too HIGH, so a guessed 9 would have left room for
      // one more unexplained string - which is the first number this row was given, and was wrong.
      count: 8,
      why: "task 71's disable flow (R12), behind the session gate: the action, its in-flight line, the "
        + 'success message and all three rejection lines. Task 72 adds the `not-enrolled` line (R13). The '
        + 'only place in this application where the words appear, and they appear in order to stop '
        + 'requiring the thing they name - or, in the rejection lines, to say it is still required, or '
        + 'was never required at all.',
    },
    {
      file: 'i18n/catalogue.ts',
      hit: 'set up two',
      // THREE since 2026-12-24 (owner): the budget is keyed by file and hit, so a second row would REPLACE this one.
      count: 3,
      why: 'task 74: `apiKeys.requirementAction`, "Set up two-factor authentication", the link R24 requires '
        + 'when API-key creation is refused. On the authenticated API-key screen, never on the sign-in '
        + 'surface this suite protects: there the hint would leak which accounts are privileged, and here '
        + 'the visitor is already signed in and R24 asks for the direction. 2026-12-24 (owner): two more - '
        + '`merchantAccess.requirement` states D-031 (merchant access needs two-step sign-in) to every signed-in '
        + 'visitor alike, and `merchantRequests.needsTwoStep` tells an ADMIN why an approval was refused. Both '
        + 'behind the session gate, on no sign-in surface, telling no account from another.',
    },
    {
      file: 'i18n/catalogue.ts',
      hit: 'enroll',
      // ONE, AND IT IS A KEY RATHER THAN A VALUE: `mfa.regenerateNotEnrolledMessage`. This scan reads
      // keys as well as values, which is correct - a key is source text in the bundle either way.
      count: 1,
      why: 'task 72: the key `mfa.regenerateNotEnrolledMessage` names the 404 arm of R13, measured as '
        + '`mfa-not-enrolled`. Its VALUE deliberately avoids the word, saying "is not switched on for '
        + 'this account" - but the key carries it, and a key in the bundle is as real as a string.',
    },
  ];

  it('finds no enrollment vocabulary outside the permitted table', async () => {
    const targets = await productionSources();
    expect(targets.length).toBeGreaterThanOrEqual(20);
    expect(unexplained(hitsOf(targets, enrollmentWords()), PERMITTED_HITS)).toEqual([]);
  });

  it("CONTROL: the scan flags Kimi's own example sentence, which T27's pattern missed", async () => {
    // The sentence is quoted verbatim from `artifacts/03-design-challenge.md` F3, because it is the exact
    // phrasing that would have escaped this package before T28: T27's `MFA_IDENTIFIER_SOURCE` has
    // `multi[-_ ]?factor` and no `two[-_ ]?factor`, so it does not match this.
    const offender = synthetic(
      'auth/HelpfulSignInScreen.tsx',
      `export function Hint() {
         return <p>Your account needs two-factor authentication set up before you can sign in</p>;
       }`,
    );
    expect(hitsOf([offender], enrollmentWords()).length).toBeGreaterThan(0);
  });

  it('CONTROL: the scan flags each enrollment phrasing on its own', () => {
    const phrasings = [
      'please enroll in MFA',
      'complete your enrolment',
      'two-factor authentication',
      'two factor setup',
      'a second factor is needed',
      'multi-factor authentication',
      'multifactor setup',
      'multi factor is required for your role',
      'set up two steps',
      'register your authenticator app',
      'activate MFA now',
      "state === 'PENDING_ENROLLMENT'",
    ];
    const missed = phrasings.filter((phrasing) => !namesEnrollment(phrasing));
    expect(missed).toEqual([]);
  });

  it('CONTROL: the scan does NOT flag the form-validation copy tasks 43-57 are specified to write', () => {
    // Kimi F3's rejected half, held as a case so it cannot be re-accepted quietly. These are permitted copy;
    // a scan that flagged them would block a specified feature while reporting an R10 breach.
    const permitted = [
      'Email is required',
      'Please enter an amount',
      'This field is incomplete',
      'Please try again',
      'Enter the invoice reference',
    ];
    const wronglyFlagged = permitted.filter((sentence) => namesEnrollment(sentence));
    expect(wronglyFlagged).toEqual([]);
  });

  it('CONTROL: a scan over an empty tree is refused rather than reported clean', () => {
    // The vacuity that matters most: `hitsOf([], …)` returns `[]`, which satisfies the claim above while
    // reading nothing at all. The guard below is the REAL one the walker calls, not a copy of it.
    expect(hitsOf([], enrollmentWords())).toEqual([]);
    expect(() => refuseEmpty([], NO_SOURCES)).toThrow(NO_SOURCES);
    expect(refuseEmpty(['one'], NO_SOURCES)).toEqual(['one']);
  });

  it('CONTROL: the permitted-hit accounting admits an explained hit and no more', async () => {
    // `PERMITTED_HITS` is EMPTY today, which means the accounting below is never exercised by the real tree -
    // so a wrong count in a future row would go unnoticed. This case exercises it against synthetic rows.
    const offender = synthetic('auth/Hint.tsx', 'const a = "enroll"; const b = "enroll";');
    const hits = hitsOf([offender], enrollmentWords());
    expect(hits).toHaveLength(2);
    expect(unexplained(hits, [{ file: 'auth/Hint.tsx', hit: 'enroll', count: 2, why: 'synthetic' }])).toEqual([]);
    // One short: the second hit is reported, which is what a wrong count looks like.
    expect(
      unexplained(hits, [{ file: 'auth/Hint.tsx', hit: 'enroll', count: 1, why: 'synthetic' }]),
    ).toEqual([{ file: 'auth/Hint.tsx', hit: 'enroll' }]);
    // A row for another file explains nothing here.
    expect(
      unexplained(hits, [{ file: 'auth/Other.tsx', hit: 'enroll', count: 2, why: 'synthetic' }]),
    ).toHaveLength(2);
  });

  it('CONTROL: comment stripping is what makes this scan survivable at all', async () => {
    // `CallbackScreen.tsx:84-85` names task 28 inside a comment while explaining this very rule, and this
    // file's own header spells `two-factor` several times. An unstripped scan reads its justification as the
    // defect - so the stripper is asserted against the real file rather than a fixture.
    const srcRoot = sourceRoot();
    const raw = await readFile(join(srcRoot, 'auth', 'CallbackScreen.tsx'), 'utf8');
    expect(raw).toContain('task 28');
    expect(strip(raw)).not.toContain('task 28');
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC6 — structural silence, by path
// ---------------------------------------------------------------------------------------------------------

describe('AC6: no production file or directory is named for enrollment', () => {
  /*
   * TASK 66 ADDED THIS TABLE, and unlike AC5's and AC8's it did not exist to be filled - this scan was
   * written as an absolute. The amendment is deliberate and is the narrowest one available.
   *
   * **WHY THE ABSOLUTE CLAIM COULD NOT SURVIVE.** L5 settles that the SPA owns a voluntary enrollment
   * wizard and that it is also the privileged bootstrap path: "there is no separate 'privileged bootstrap'
   * UI; the normal USER-level enrollment flow is the bootstrap path." A wizard whose files may not be named
   * for what they do would have to be named for something else, which is worse than the scan it satisfied.
   *
   * **WHAT IS KEPT, AND IT IS THE PART THAT MATTERS.** This suite's subject is that a SAS refusal for an
   * unenrolled privileged account is indistinguishable from a wrong password. That claim lives on the
   * sign-in surfaces, and nothing here relaxes it: `auth/` remains absolutely forbidden from naming
   * enrollment. A new `auth/EnrollMfaScreen.tsx` still fails this case, which the control below proves.
   *
   * **TASK 67 BROKE THE SENTENCE THAT SAID THE PERMITTED PATHS ARE ALL UNDER `features/mfa/`**, so the
   * sentence is corrected rather than left standing. `app/ui/TotpCodeField.tsx` is a design-system
   * primitive, and the layer's rule is that a screen may not render an element itself - so R11's code input
   * HAS to live in `app/ui/`, where nothing is behind the session gate because primitives are behind
   * nothing. What replaces the gate as this row's guarantee is a different instrument in a different file:
   * `loginChallengeRunsInsideSasFlowAndResumesAtCallback`'s credential scan mounts the sign-in screen and
   * asserts no credential input appears in its DOM, so a sign-in surface rendering this field fails there.
   * The locality argument is weaker here than for the two `features/mfa/` rows, and saying so is better
   * than a row that implies a gate it does not have.
   */
  const PERMITTED_PATHS: ReadonlyArray<{ path: string; why: string }> = [
    {
      path: 'features/mfa/MfaEnrollmentScreen.tsx',
      why: 'task 66: R11 clause 1, the enrollment screen itself, behind the session gate.',
    },
    {
      path: 'features/mfa/qr/encodeQr.ts',
      why: "task 66: the local QR encoder. Its NAME does not name enrollment; the path does, via the "
        + 'feature folder. L9 forbids a hosted QR service, so this file has to exist somewhere.',
    },
    {
      path: 'app/ui/TotpCodeField.tsx',
      why: 'task 67: R11 clause 2 requires a live code to confirm, and the design-system layer forbids a '
        + 'screen rendering an `<input>` of its own, so the field must be a primitive. The FIRST permitted '
        + 'row outside `features/mfa/` - see the header for what guarantees it in place of the session '
        + 'gate. It names TOTP because that is the factor it carries; a field named for nothing would be '
        + 'worse than this scan is good.',
    },
  ];

  it('finds no enrollment-shaped path in the production tree outside the permitted table', async () => {
    const paths = await productionPaths();
    expect(paths.length).toBeGreaterThan(0);
    const permitted = new Set(PERMITTED_PATHS.map((row) => row.path));
    const offenders = paths.filter((path) => enrollmentShapedPath().test(path) && !permitted.has(path));
    expect(offenders).toEqual([]);
    // The table may not rot: every row must still name a file that exists and still match the pattern.
    for (const row of PERMITTED_PATHS) {
      expect(paths, `${row.path} is permitted but no longer in the tree`).toContain(row.path);
      expect(enrollmentShapedPath().test(row.path), `${row.path} no longer matches`).toBe(true);
    }
  });

  it('KEEPS THE CLAIM ABSOLUTE UNDER auth/, which is what this suite is about', async () => {
    const paths = await productionPaths();
    const underAuth = paths.filter((path) => path.startsWith('auth/'));
    expect(underAuth.length).toBeGreaterThan(5);
    expect(underAuth.filter((path) => enrollmentShapedPath().test(path))).toEqual([]);
    // and the permitted table may never be used to excuse one
    expect(PERMITTED_PATHS.filter((row) => row.path.startsWith('auth/'))).toEqual([]);
  });

  it('CONTROL: the scan flags a file whose NAME incriminates it and whose body does not', () => {
    // Kimi F5's case, and the reason this scan is separate from AC5's: this module would pass the content
    // scan, pass T27's identifier scan, and pass T27's import scan until something imported it.
    const innocent = 'export function Screen() { return <p>Follow the steps on the next page.</p>; }';
    expect(hitsOf([synthetic('auth/EnrollMfaScreen.tsx', innocent)], enrollmentWords())).toEqual([]);
    expect(enrollmentShapedPath().test('auth/EnrollMfaScreen.tsx')).toBe(true);
    expect(enrollmentShapedPath().test('auth/enrollment/index.ts')).toBe(true);
    expect(enrollmentShapedPath().test('account/two-factor/Setup.tsx')).toBe(true);
  });

  it('CONTROL: the scan does not fire on the paths that exist today', async () => {
    // A path pattern is easy to draw too wide - `mfa` unbounded would hit `mfaFree.ts`, and a bare `code`
    // would hit `codeExchange.ts`, which is PKCE's and permitted. Asserted against the real tree so the
    // pattern's width is measured rather than assumed.
    const paths = await productionPaths();
    expect(paths).toContain('auth/codeExchange.ts');
    expect(paths).toContain('auth/pkce.ts');
    expect(enrollmentShapedPath().test('auth/codeExchange.ts')).toBe(false);
    expect(enrollmentShapedPath().test('auth/pkce.ts')).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC7 — no account-state or role gating
// ---------------------------------------------------------------------------------------------------------

describe('AC7: nothing gates a failed sign-in on an account state or a role', () => {
  it('CONTROL (task 81): the permitted role gate is really there, so its row is not spare budget', async () => {
    const targets = await productionSources();
    const hits = hitsOf(targets, accountStateGates());
    for (const row of PERMITTED_ROLE_GATES) {
      const found = hits.filter((hit) => hit.file === row.file && hit.hit.toLowerCase() === row.hit);
      expect(found, `${row.file}: the permitted gate is gone, so its row grants budget nobody uses`)
        .toHaveLength(row.count);
    }
    expect(unpermittedGates(hits)).toEqual([]);
    // And the filter can still fail: the same hit in another file is reported.
    expect(unpermittedGates([{ file: 'auth/Other.tsx', hit: ".includes('ADMIN" }])).toHaveLength(1);
  });

  it('finds no account-state-shaped or role-shaped comparison in production source', async () => {
    const targets = await productionSources();
    expect(targets.length).toBeGreaterThan(0);
    expect(unpermittedGates(hitsOf(targets, accountStateGates()))).toEqual([]);
  });

  it('CONTROL: the scan flags a role gate', () => {
    const offender = synthetic(
      'auth/SignInScreen.tsx',
      "if (account.role === 'MERCHANT') { return <p>Set up your authenticator first.</p>; }",
    );
    expect(hitsOf([offender], accountStateGates()).length).toBeGreaterThan(0);
  });

  it('CONTROL: the scan flags an account-state gate', () => {
    // Kimi F6's substance: a gate on enrollment state breaks the same rule as a role gate and the role-only
    // control would not see it.
    const offenders = [
      synthetic('auth/A.tsx', 'if (account.mfaEnrolled === false) discard();'),
      synthetic('auth/B.tsx', 'if (user.requiresMfa) showEnrollmentHint();'),
      synthetic('auth/C.tsx', "if (accountState === 'PENDING_ENROLLMENT') return null;"),
      synthetic('auth/D.tsx', 'const { enrollmentState } = session;'),
      synthetic('auth/E.tsx', 'if (mfaRequired) navigate(SETUP);'),
    ];
    const unflagged = offenders.filter((target) => hitsOf([target], accountStateGates()).length === 0);
    expect(unflagged.map((target) => target.path)).toEqual([]);
  });

  it('CONTROL: the scan flags a role gate written as a membership test, and already flagged a type gate', () => {
    // Kimi Gap 4, both halves, measured rather than assumed.
    //
    // The membership test is the half that was a real hole: it gates on a role and contains no `role ===`.
    // The type comparison is the half that was NOT - `=== 'MERCHANT'` was already an alternative - and it is
    // asserted here against the pattern AS IT WAS, so a future tidy-up that drops those alternatives in
    // favour of the new one fails this case instead of silently narrowing the scan.
    const offenders = [
      synthetic('auth/F.tsx', "if (roles.includes('MERCHANT')) showEnrollmentHint();"),
      synthetic('auth/G.tsx', "if (session.roles.includes('ADMIN')) return null;"),
      synthetic('auth/H.tsx', "if (account.type === 'MERCHANT') discard();"),
    ];
    const unflagged = offenders.filter((target) => hitsOf([target], accountStateGates()).length === 0);
    expect(unflagged.map((target) => target.path)).toEqual([]);
  });

  it('CONTROL: the membership alternative does not fire on the ordinary includes() calls in production', async () => {
    // The risk the new alternative carries. `.includes(` is common; the alternative is narrow because it
    // requires one of the two role literals immediately inside the call.
    const targets = await productionSources();
    const anyIncludes = targets.filter((target) => /\.includes\s*\(/.test(target.code));
    expect(anyIncludes.length).toBeGreaterThan(0);
    expect(unpermittedGates(hitsOf(targets, accountStateGates()))).toEqual([]);
  });

  it("CONTROL: the scan stays SILENT on CallbackScreen's own OAuth state comparisons", async () => {
    // Kimi F6's suggested pattern - `state === 'PENDING_ENROLLMENT'` generalised to a bare `state ===` - was
    // measured to have THREE legitimate hits: the two comparisons R8 requires, and Workbox's
    // `installing.state === 'installed'`. This case is why the pattern keys on the name of the thing being
    // asked about. An instrument that fails on the code it protects gets deleted, not fixed.
    const targets = await productionSources();
    const bareState = targets.flatMap((target) =>
      [...target.code.matchAll(/state\s*===/g)].map(() => target.path),
    );
    expect(bareState.length).toBeGreaterThanOrEqual(3);
    expect(bareState).toContain('auth/CallbackScreen.tsx');
    // The same files, under this file's actual pattern: nothing.
    expect(unpermittedGates(hitsOf(targets, accountStateGates()))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC8 / AC9 — the catalogue
// ---------------------------------------------------------------------------------------------------------

describe('AC8: no user-facing string mentions enrollment, a factor, a code or a lockout', () => {
  it('scans every string in the catalogue and finds none', () => {
    const entries = catalogueStrings();
    expect(entries.length).toBeGreaterThan(0);
    expect(forbiddenCopyEntries(entries)).toEqual([]);
  });

  it('CONTROL: a synthetic enrollment sentence is flagged by its VALUE', () => {
    expect(
      forbiddenCopyEntries([
        { key: 'signIn.hint', value: 'Set up two-factor authentication to continue.' },
      ]),
    ).toEqual(['signIn.hint (value)']);
  });

  it('CONTROL: a synthetic key is flagged by its NAME even when its value is innocent', () => {
    // T27's lesson: `signIn.mfaRequired` has no word boundary before `mfa`, so a prose pattern misses it.
    // Two grammars, and this case is the one that proves the second exists.
    expect(forbiddenCopyEntries([{ key: 'signIn.mfaRequired', value: 'Try again.' }])).toEqual([
      'signIn.mfaRequired (key)',
    ]);
    expect(forbiddenCopyEntries([{ key: 'signIn.enterTotp', value: 'Try again.' }])).toEqual([
      'signIn.enterTotp (key)',
    ]);
  });

  it('CONTROL: the account-state vocabulary is forbidden on a sign-in key and PERMITTED elsewhere', () => {
    /**
     * Kimi I5 as ENLARGED at the Phase 9 gate, and the case that stops the enlargement from being undone.
     *
     * `role`, `merchant`, `administrator`, `suspended`, `locked` and `code` are all words a LATER TASK IS
     * SPECIFIED TO WRITE - tasks 81-89 build the admin area, with `assignRole`, `adminSuspendAccount` and
     * `adminUnlockAccount`. The first draft of this file forbade them globally, so task 81 would have
     * discovered the problem by failing a test in `src/auth/`.
     */
    for (const word of ['role', 'merchant', 'administrator', 'suspended', 'locked', 'code']) {
      const sentence = `The ${word} is shown here.`;
      // Forbidden on a failed sign-in, which is R10's actual claim...
      expect(
        forbiddenCopyEntries([{ key: 'signIn.hint', value: sentence }]),
        `"${word}" should be forbidden in sign-in copy`,
      ).toEqual(['signIn.hint (value)']);
      // ...and permitted on the admin screens that need it.
      expect(
        forbiddenCopyEntries([{ key: 'admin.roles.heading', value: sentence }]),
        `"${word}" should be permitted in admin copy`,
      ).toEqual([]);
    }
  });

  it('CONTROL: the second-factor vocabulary is forbidden EVERYWHERE, not only on a sign-in key', () => {
    // The other half of the split. If this ever passes an admin key, the global group has been scoped by
    // mistake and R10's structural claim has quietly become a sign-in-only one.
    for (const key of ['signIn.hint', 'admin.roles.heading', 'invoices.empty', 'apiKeys.created']) {
      expect(
        forbiddenCopyEntries([{ key, value: 'Set up two-factor authentication to continue.' }]),
        `enrollment copy should be forbidden under "${key}"`,
      ).toEqual([`${key} (value)`]);
    }
  });

  it('CONTROL: a permitted-copy row admits exactly the key it names', () => {
    // `PERMITTED_COPY` is EMPTY today, so the accounting is never exercised by the real catalogue - the same
    // hole the Phase 6 self-audit found in `PERMITTED_HITS`, and closed the same way.
    const admitted = (rows: ReadonlyArray<{ key: string; why: string }>, key: string): string[] => {
      const permitted = new Set(rows.map((row) => row.key));
      if (permitted.has(key)) return [];
      return forbiddenCopyEntries([{ key, value: 'Enter your postal code.' }]);
    };
    expect(admitted([], 'signIn.postcode')).toEqual(['signIn.postcode (value)']);
    expect(admitted([{ key: 'signIn.postcode', why: 'a postal code, not a one-time code' }], 'signIn.postcode'))
      .toEqual([]);
    // A row for another key explains nothing.
    expect(admitted([{ key: 'signIn.other', why: 'unrelated' }], 'signIn.postcode'))
      .toEqual(['signIn.postcode (value)']);
  });

  it('CONTROL: an array-valued entry IS flattened, which is why Kimi Gap 6 was rejected', () => {
    // Gap 6 said an array of strings would be skipped by `catalogueStrings`. It is not: an array is an object,
    // so `Object.entries` yields its indices and every element is visited. The keys read `help.0`, which is
    // ugly and harmless - the scan matches on the value, and `FORBIDDEN_KEY_SOURCE` cares about words, not
    // digits. Measured here so the rejection is evidence rather than an opinion in a comment.
    const strings = catalogueStrings({ help: ['Please enroll in MFA', 'Innocent sentence'] });
    expect(strings).toEqual([
      { key: 'help.0', value: 'Please enroll in MFA' },
      { key: 'help.1', value: 'Innocent sentence' },
    ]);
    expect(forbiddenCopyEntries(strings)).toEqual(['help.0 (value)']);
  });

  it('CONTROL: an empty catalogue is refused rather than reported clean', () => {
    expect(forbiddenCopyEntries([])).toEqual([]);
    expect(() => refuseEmpty([], NO_STRINGS)).toThrow(NO_STRINGS);
    expect(catalogueStrings().length).toBeGreaterThanOrEqual(10);
  });

  it('pins the signIn key set to exactly the eight that exist, so a ninth fails', () => {
    // Kimi F7, reformulated: Kimi asked for "exactly signIn.failed and signIn.discarded", which is wrong -
    // the screen renders heading, explanation and action as well. The defensible pin is the key set.
    expect(Object.keys(en.signIn).sort()).toEqual([...SIGN_IN_KEYS]);
  });

  it("CONTROL: the key-set pin fails when one more key arrives, whatever it is called", () => {
    const withSeventh = { ...en.signIn, needsEnrollment: 'Set up your authenticator.' };
    expect(Object.keys(withSeventh).sort()).not.toEqual([...SIGN_IN_KEYS]);
    // And its value would be caught by the copy scan too, which is the belt to the key set's braces.
    expect(
      forbiddenCopyEntries([{ key: 'signIn.needsEnrollment', value: withSeventh.needsEnrollment }]).length,
    ).toBeGreaterThan(0);
  });
});

describe('AC9: one sentence per outcome, and no sentence names a cause', () => {
  it('keeps the failed and discarded sentences distinct', () => {
    expect(en.signIn.failed).not.toBe(en.signIn.discarded);
    expect(en.signIn.failed.length).toBeGreaterThan(0);
    expect(en.signIn.discarded.length).toBeGreaterThan(0);
  });

  it('names no cause in any of them', () => {
    // `sessionEnded` joined in task 33 and is held to the same bar rather than exempted from it.
    for (const sentence of [en.signIn.failed, en.signIn.discarded, en.signIn.sessionEnded]) {
      expect(namesEnrollment(sentence)).toBe(false);
      expect(forbiddenCopyEntries([{ key: 'probe', value: sentence }])).toEqual([]);
    }
  });

  it('renders exactly one of them at a time, so no screen shows two epitaphs at once', async () => {
    const outcome = await measureFailure('error-response');
    expect(outcome.liveText).toEqual([en.signIn.discarded]);
    expect(outcome.text).not.toContain(en.signIn.failed);
    expect(outcome.text).not.toContain(en.signIn.starting);
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC10 — /login is not ours to answer
// ---------------------------------------------------------------------------------------------------------

describe('AC10: the SAS login page is unanswerable by the SPA', () => {
  it('denylists /login, cited from the module that owns the list', () => {
    // One assertion, from `navigationDenylist.ts`, which copies the list verbatim from `agents.md:88-89`.
    // R10's copy lives on that page (L2), so the worker handing it a cached shell would replace the only
    // screen that can show the refusal with one that cannot.
    expect(DENYLISTED_NAVIGATION_PATHS).toContain('/login');
  });
});

// ---------------------------------------------------------------------------------------------------------
// AC11 — the instruments, rolled up
// ---------------------------------------------------------------------------------------------------------

describe('AC11: every instrument has been shown to report dirty', () => {
  /**
   * A SIGNPOST, NOT EVIDENCE, and said so because T27's Kimi review found a maintainer could read its
   * equivalent as proof (Gap 6). This table cannot fail for the right reason - it fails only if a row is
   * deleted without updating the count. The real proof is the CONTROL cases named in each row, which fail if
   * their instrument stops working.
   *
   * Kimi Gap 7 - the harness, repeated here rather than only in the header, because this is the block a reader
   * arrives at when they want to know what the instruments were tested against:
   *
   *   python3 .ai/prompts/frontend/T28/artifacts/07-mutation-harness.py
   *
   * 23 mutants, 23 killed. It reverts with `git checkout -- src/`, so commit before running it.
   */
  const INSTRUMENTS = [
    { instrument: 'content scan', dirtiedBy: "Kimi's own two-factor sentence (AC5)" },
    { instrument: 'path scan', dirtiedBy: 'auth/EnrollMfaScreen.tsx with an innocent body (AC6)' },
    { instrument: 'gating scan', dirtiedBy: 'a role gate, five account-state gates, two membership gates (AC7)' },
    { instrument: 'catalogue scan', dirtiedBy: 'a value and two keys (AC8)' },
    { instrument: 'key-set pin', dirtiedBy: 'a seventh signIn key (AC8)' },
    { instrument: 'leak sweep', dirtiedBy: 'a sentinel on each of five surfaces, and on the two that outlive one (AC4)' },
    { instrument: 'console watcher', dirtiedBy: 'a sentinel on each of six channels (AC4)' },
    { instrument: 'outcome struct', dirtiedBy: 'a successful callback (AC2)' },
  ];

  it('names one dirtying violation per instrument', () => {
    expect(INSTRUMENTS).toHaveLength(8);
    expect(INSTRUMENTS.filter((row) => row.dirtiedBy.length === 0)).toEqual([]);
  });

  it('refuses a scan that reads nothing, through the one guard both walkers call', async () => {
    // The one case in this block that is evidence rather than signposting. It calls the REAL guard, which is
    // the whole reason `refuseEmpty` was factored out of the two walkers.
    expect(() => refuseEmpty([], NO_SOURCES)).toThrow(NO_SOURCES);
    expect(() => refuseEmpty([], NO_STRINGS)).toThrow(NO_STRINGS);
    expect((await productionSources()).length).toBeGreaterThanOrEqual(20);
    expect((await productionPaths()).length).toBeGreaterThanOrEqual(20);
    expect(catalogueStrings().length).toBeGreaterThanOrEqual(10);
  });
});
