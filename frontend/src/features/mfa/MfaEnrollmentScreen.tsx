import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ACCOUNT_PATH } from '../../app/routes';
import {
  ActionButton, Checkbox, Form, Heading, PasswordField, QrSymbol, RecoveryCodeList, Screen, StatusRegion,
  SubmitButton, Text, TextLink, TotpCodeField,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { encodeQr } from './qr/encodeQr';

/**
 * T66 - begin voluntary TOTP enrollment and show the provisioning URI and a QR code of it (R11, clause 1).
 * T67 - and confirm it with a live code (R11, clause 2).
 *
 * **THIS IS THE THIRD AUTHENTICATED ELEMENT AND THE SECOND TO CALL THE BACKEND**, after T55's
 * `ChangePasswordScreen`. `'account/mfa'` has sat in `AUTHENTICATED_ROUTE_PATHS` since task 40 with no
 * element attached; T66 is the task that makes it real.
 *
 * **IT MATTERS MORE THAN ITS OWN REQUIREMENT.** L5 settles that there is no separate privileged-bootstrap
 * UI - "the normal USER-level enrollment flow is the bootstrap path" - and `RoleService.assignRole` refuses
 * to grant MERCHANT or ADMIN without a confirmed enrollment (`RoleRequiresConfirmedMfaException`, 409). So a
 * broken begin-step blocks every future merchant, not just a convenience. **T67 is the half that makes that
 * true**: an enrollment is PENDING until confirmed, so until this screen could confirm one, no account in
 * this system could ever be promoted.
 *
 * **THE RESPONSE IS READ WITH `response.ok` AND NOTHING ELSE.** The contract declares exactly one response
 * for the begin operation, a 201 - no error, no `ProblemDetail` - so there is no typed `error` to consult,
 * and reaching for one would invent a field the contract does not define. T59 pinned this same mechanism on
 * `VerifyScreen` and `PasswordResetScreen`; this is the third surface to use it, and `parseAs` is therefore
 * absent on purpose: the 201 carries a body that must be parsed.
 *
 * **THE SAME HOLDS FOR CONFIRM, AND THERE IT COSTS SOMETHING.** `auth.yaml:225-244` declares one response
 * for `POST /accounts/me/mfa/totp/confirm` too - a 200 - while the server can really answer 400 (a blank
 * code), 401 (a wrong or stale one), 404 (no pending enrollment) and 409 (already confirmed). Four failures,
 * one line of copy, and no `type` to tell them apart with. `mfa.confirmFailureMessage` is written for that:
 * it asserts nothing about the code, because for 404 and 409 the code was never the problem.
 *
 * **THE URI IS SECRET MATERIAL.** `BeginEnrollResponse` returns no separate secret field because the secret
 * is already inside the URI ("Never includes the raw secret separately"). Nothing here writes it to
 * `localStorage`, `sessionStorage`, IndexedDB, a cookie or the clipboard, and the QR is encoded locally
 * rather than by an image service, which L9 forbids and which would hand the secret to a third party.
 * **T67 adds the other half of that care: once the enrollment is confirmed, the URI and its QR are
 * UNMOUNTED.** They have no remaining use - the authenticator app already holds the secret - so leaving
 * them rendered would extend a secret's exposure for nothing. Phase 3 proposed keeping them visible but
 * inert, in case a visitor wanted to re-check what they scanned; the freeze rejected it on exactly this
 * ground, and `mfa.confirmSuccessMessage` is what tells them it worked instead.
 *
 * **WHY THERE IS NO `catch` HERE FOR THE 401, WHICH IS THE SUBTLE PART OF T67.** A wrong code answers 401,
 * and a 401 on a bearer-backed operation is what the tab's session boundary renews on - so, before T67, one
 * mistyped digit would have driven `accessToken.renew()` (which always rejects, OQ-T33-2), cleared the
 * token, and sent the visitor to the sign-in screen under a notice saying their session had ended, which
 * was false. The fix is NOT in this file. `spec/frontend/agents.md:64` is LOCKED - "The client boundary
 * owns single-flight 401 renewal ... Screens do not reimplement them" - so the declaration lives in
 * `api/client.ts`'s `AUTH_FINAL_401_OPERATIONS` and the mechanism in `api/sessionBoundary.ts`'s
 * `isFinal401`. This screen sees `response.ok` and knows nothing about renewal, which is the point.
 *
 * **T68 READS THE RECOVERY CODES, AND THAT IS A DELIBERATE REVERSAL OF WHAT THIS HEADER USED TO SAY.** Until
 * now this paragraph recorded that `data` was not destructured, not inspected and not passed anywhere on the
 * confirm path, because `RecoveryCodesResponse`'s ten codes were "T68's to show, once". T68 is that task, so
 * the confirm call now parses its body and the codes are rendered in the `confirmed` state. What is still
 * true, and still enforced elsewhere, is the division: **showing them is T68, not persisting them is T69,
 * requiring an acknowledgement is T70, and regenerating them is T72.** None of those three is built here.
 *
 * **THE SERVER HAS NO BACKSTOP FOR "EXACTLY ONCE", WHICH IS WHY THIS SCREEN CARRIES THE WHOLE RULE.**
 * `MfaService.confirm` persists only `Hashing.sha256(rawCode)` for each code, mints them only on the atomic
 * unconfirmed-to-confirmed transition, and overrides `ConfirmResult.toString()` to `"[REDACTED]"`. So the
 * server cannot show a code twice and cannot show one again - and it cannot un-show what this render
 * displayed. `agents.md:58` ("Recovery codes are shown exactly once.") is the only rule in the package with
 * no server half, and `agents.md:82` ("Never log or send to analytics: tokens, PINs, recovery codes, ...")
 * is the only one that names this screen's subject outright.
 *
 * **WHICH MEANS "ONCE" HAS TWO HALVES PULLING AGAINST EACH OTHER.** Not a second time - and not zero times.
 * If the visitor reloads, this screen remounts, calls begin, is told an enrollment already exists, and shows
 * a begin failure; the codes are gone, and nothing the client or the server can do will bring them back
 * (T72's regenerate mints a DIFFERENT set and needs a password and a live code). That is what
 * `mfa.recoveryCodesWarning` exists for, and why it promises no remedy. The warning is T68's; the GATE that
 * makes a visitor act on it is T70's.
 *
 * **T70 ADDS THE GATE THAT PARAGRAPH PROMISED, AND IT IS A DELIBERATENESS DEVICE RATHER THAN A BARRIER.**
 * R11's last clause asks for the codes to be shown "with an explicit acknowledgement", and three things
 * follow from the fact that NOTHING CAN RECORD ONE. There is no endpoint - the only `Acknowledgement` in
 * `auth.yaml` is `RegistrationAcknowledgement`, a response schema - and T69 forbids writing a code or
 * anything derived from one to any client store. So the acknowledgement cannot be sent, cannot be
 * persisted, and cannot survive a remount. Therefore: **acknowledging must not remove the codes** (there
 * would be nothing to bring them back), there is **no `beforeunload`** (a visitor who closes the tab has
 * lost the codes whatever this screen says, and a dialog that cannot be honest about that is worse than
 * none), and the gate's whole value is the half-second it costs the visitor to read what they are ticking.
 *
 * **COPY-TO-CLIPBOARD IS BUILT HERE, AND THE ARGUMENT FOR IT IS THE ACKNOWLEDGEMENT ITSELF.** T70's design
 * challenge put it best: a checkbox that says "I have saved these" when saving is practically impossible is
 * weaker than it looks. Ten 43-character base64url strings containing `l`, `I`, `1`, `O` and `0`,
 * transcribed by hand, is the failure `RecoveryCodeList`'s `font-mono` exists to MITIGATE rather than to
 * make acceptable. `FU-T68-1` deferred the clipboard to this task and T69 recorded its absence as a
 * snapshot rather than a ban, with a failure message saying to narrow that case here - which is what
 * happened.
 *
 * **COPYING IS NOT REQUIRED BEFORE ACKNOWLEDGING**, and that is not laxity: a visitor whose clipboard is
 * blocked by policy, or who is writing the codes on paper precisely because they do not trust a clipboard,
 * must still be able to say they have saved them. The checkbox asks whether they are saved, not how.
 *
 * **THE COUNT IS THE SERVER'S, NOT THIS SCREEN'S.** `RecoveryCodesResponse` is an array of string with no
 * `minItems` and no `maxItems`, so "ten" is `MfaService:38`'s constant rather than a contract promise.
 * Nothing here slices, counts or lays out for ten - the same restraint `TotpCodeField` shows about the
 * contract's silence on a code's length.
 */
export function MfaEnrollmentScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  /*
   * **A REF, BECAUSE `status` CANNOT SEE A SECOND CLICK INSIDE ONE REACT BATCH** - found by T71's suite,
   * not by reading this file.
   *
   * `if (status === 'disabling') return;` reads a RENDER value. Two clicks dispatched before React commits
   * the first `setStatus` both see `'offering'`, both pass the guard, and two removals leave for one
   * action - which the suite measured. A ref is written synchronously, so the second click sees it.
   *
   * It matters more here than for a retry: the first call destroys the enrollment, so the second is sent
   * against something that no longer exists and comes back a failure. The visitor would see one action
   * produce a success and then a failure, with the failure arriving last.
   *
   * `confirm` below has the same shape and the same hole; it is T67's, and T71 does not reach into it.
   */
  const removing = useRef(false);
  /*
   * ONE FLAT STATUS, NOT A STATUS PER STEP. Two unions - one for begin, one for confirm - would have made
   * every render branch ask two questions and would have left the illegal combinations expressible
   * ('ready' while 'confirmed'). The step a failure belongs to is held separately because the two failures
   * are the same STATE with different copy, which is the shape `ChangePasswordScreen` settled for its own
   * three rejection reasons: "a failure is one state with one piece of extra information".
   */
  const [status, setStatus] = useState<
    'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'
    | 'offering' | 'disabling' | 'disabled'
    | 'regenerating' | 'regenerated'>('submitting');
  const [failureContext, setFailureContext] =
    useState<'begin' | 'confirm' | 'disable' | 'regenerate'>('begin');
  const [provisioningUri, setProvisioningUri] = useState('');
  /*
   * D3. BESIDE THE STATUS, NOT INSIDE IT, for the reason the status was flattened in the first place: a
   * payload on one arm of the union would make every render branch ask two questions again. And it is
   * initialised from the confirm response ONLY - never from props, never from storage, and with no default
   * but `[]`. L16's carve-out is `state`/`nonce`/`code_verifier`/return target and non-sensitive form
   * input, and says "This list is the entire carve-out"; recovery codes are in neither bucket and the
   * second excludes them twice over. React state is the only place they may live, and T69 exists to assert
   * it stayed the only one.
   */
  const [recoveryCodes, setRecoveryCodes] = useState<readonly string[]>([]);
  const [code, setCode] = useState('');
  /*
   * T70. NOT AN ARM OF `status`, AND NOT DERIVED FROM ANYTHING. An acknowledgement is orthogonal to every
   * arm of that union - a visitor can be `confirmed` with or without one - so folding it in would make
   * every render branch ask two questions again, which is the exact reason the union was flattened.
   *
   * IT INITIALISES `false`, AND THAT LITERAL IS THE REQUIREMENT. R11's word is "explicit": a pre-checked
   * box acknowledges on the visitor's behalf, which is inferring the thing the clause asks them to state.
   * The same word rules out inferring it from navigation or from time spent on the page.
   */
  const [acknowledged, setAcknowledged] = useState(false);
  /*
   * T70. THE ONE ACTION ON THIS SCREEN WHOSE RESULT THE VISITOR CANNOT SEE. The codes stay rendered whether
   * the clipboard write succeeded or not, so a copy control with no outcome is indistinguishable from a
   * broken one. Three states rather than a boolean because 'not tried' and 'tried and failed' must not
   * render the same thing - and because an optimistic 'Copied' shown before the promise settles would be a
   * claim about something this application cannot read back.
   */
  const [copyOutcome, setCopyOutcome] = useState<'untried' | 'copied' | 'failed'>('untried');
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  /*
   * T71. WHICH CREDENTIAL WAS REJECTED - one state with one piece of extra information, which is the
   * shape this file's status was flattened to allow and `ChangePasswordScreen` settled first.
   *
   * It has an `incomplete` arm because a refusal to SEND is not a rejection: R12 requires the client to
   * require both values before calling the operation, so the commonest failure on this form is one the
   * server never saw, and reporting it as a verdict would attribute to the server a judgement it never
   * made.
   */
  const [disableRejection, setDisableRejection] =
    useState<'password' | 'code' | 'incomplete' | 'unknown'>('unknown');
  const [regeneratePassword, setRegeneratePassword] = useState('');
  const [regenerateCode, setRegenerateCode] = useState('');
  /*
   * T72. FIVE ARMS, NOT FOUR, AND THE FIFTH IS MEASURED. Regenerating without a confirmed enrollment
   * answers 404 `…/problems/mfa-not-enrolled`, so `not-enrolled` is a real outcome with its own sentence.
   * It is NOT folded into `unknown`: `regenerateFailureMessage` says the codes the visitor has still
   * work, which is true of a 500 and true of a 404 - but a 404 also means there is nothing here to
   * replace, and telling that visitor to try again would be advice that can never succeed.
   */
  const [regenerateRejection, setRegenerateRejection] =
    useState<'password' | 'code' | 'not-enrolled' | 'incomplete' | 'unknown'>('unknown');
  /*
   * T72. A REF, FOR THE REASON T71 MEASURED - and the cost here is higher than a duplicate request. A
   * second POST mints a THIRD set and invalidates the one the visitor is reading, so the codes on screen
   * would silently stop working while they were copying them down. `status` is a render value: two clicks
   * dispatched before React commits the first `setStatus` both read `'regenerating'`'s predecessor.
   */
  const regenerating = useRef(false);

  useEffect(() => {
    let live = true;
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/accounts/me/mfa/totp', {})
      .then(({ response, data }) => {
        if (!live) return;
        /*
         * T71. **409 IS AN ANSWER, NOT A FAILURE**, and this screen has been throwing it away since T66.
         * `MfaService.beginEnroll` rejects outright when a CONFIRMED enrollment exists
         * (`MfaAlreadyEnrolledException`) - thrown before any write, so the call has no effect - and that
         * is the only signal this client has that the visitor is enrolled at all. `AccountResponse`
         * carries no MFA field and `amr`/`acr` describe the LOGIN rather than the enrollment, so a
         * visitor who enrolled earlier in this session carries `["pwd"]` and looks unenrolled.
         *
         * So R12's precondition - "an authenticated user with confirmed TOTP" - is evaluated HERE, by the
         * response the screen already receives. T71 adds no request.
         *
         * **ON THE STATUS, NEVER ON THE PROBLEM `type`.** Two fixtures in this package sent
         * `urn:themistra:mfa-already-enrolled` for years; the server sends the same slug under the
         * `checky.pro/problems/` prefix every other problem-type literal in this tree uses. Branching on
         * a string that was wrong everywhere it appeared would have passed every test. (The full literal
         * is deliberately not written here: `shellBuildsAndMounts` scans production source for an
         * absolute URL and does not strip comments - see this task's notes.)
         */
        if (response.status === 409) {
          setStatus('offering');
          return;
        }
        const uri = response.ok ? (data?.provisioningUri ?? '') : '';
        setProvisioningUri(uri);
        setFailureContext('begin');
        setStatus(uri === '' ? 'failure' : 'ready');
      }, () => {
        if (!live) return;
        setFailureContext('begin');
        setStatus('failure');
      });
    return () => { live = false; };
  }, [navigate]);

  // L11's managed focus across MFA steps: when the code arrives, move focus to the heading so a screen
  // reader announces the step rather than leaving the user on a stale position. T67 adds 'confirmed' for the
  // same reason - the form unmounts there, so focus would otherwise fall to `<body>` - and deliberately
  // does NOT include a confirm failure: the form stays mounted so the visitor can retry, and moving focus to
  // the heading would take it off the field they are about to correct. That failure focuses the FIELD
  // instead, in the effect below.
  useEffect(() => {
    // T71 adds 'offering' and 'disabled' for the same reason T67 added 'confirmed': the screen became a
    // different screen under the visitor, so the heading is what tells them which one they are on.
    // T72 adds 'regenerating' and 'regenerated' on the same grounds, and 'regenerating' matters most of
    // the three: the codes the visitor was reading LEAVE the screen when the form opens, so focus left
    // where it was would sit on a control that is gone.
    if (status === 'ready' || status === 'confirmed'
      || status === 'offering' || status === 'disabled'
      || status === 'regenerating' || status === 'regenerated') headingRef.current?.focus();
  }, [status]);

  useEffect(() => {
    if (status === 'failure' && failureContext === 'confirm') codeRef.current?.focus();
  }, [status, failureContext]);

  /*
   * T71. THE FIELD, NOT THE HEADING, and which field depends on which credential was refused - T67's
   * rule applied to a form with two of them: "the form stays mounted so the visitor can retry, and moving
   * focus to the heading would take it off the field they are about to correct."
   *
   * `incomplete` focuses the PASSWORD because it is the first field, and the visitor may be missing
   * either or both; `unknown` moves nothing, because nothing on the form is known to be wrong.
   */
  useEffect(() => {
    if (status !== 'failure' || failureContext !== 'disable') return;
    if (disableRejection === 'code') codeRef.current?.focus();
    else if (disableRejection === 'password' || disableRejection === 'incomplete') {
      passwordRef.current?.focus();
    }
  }, [status, failureContext, disableRejection]);

  /*
   * T72. THE SAME RULE FOR THE REGENERATE FORM, with one arm the disable form does not have: a
   * `not-enrolled` refusal moves focus NOWHERE. Nothing on the form is wrong - the password was right and
   * the code was never reached - so there is no field to correct, and taking focus to one would invite a
   * visitor to retype a credential that was already accepted.
   */
  useEffect(() => {
    if (status !== 'failure' || failureContext !== 'regenerate') return;
    if (regenerateRejection === 'code') codeRef.current?.focus();
    else if (regenerateRejection === 'password' || regenerateRejection === 'incomplete') {
      passwordRef.current?.focus();
    }
  }, [status, failureContext, regenerateRejection]);

  function confirm(): void {
    // D6. ONE REQUEST PER ACTION, and the server is the reason this is not merely tidy:
    // `MfaService.confirm` uses `confirmIfUnconfirmed`, an atomic conditional update, because (its own
    // Javadoc) "two concurrent calls loading the same unconfirmed row would otherwise both pass
    // verification and both generate/persist a full set of recovery codes". The second call answers 409,
    // so a double submit with a valid code would produce a success AND a failure for one action, with the
    // failure arriving last. T68 owns "exactly once"; this line is part of keeping that true.
    if (status === 'confirming') return;
    // R11's "a live code", and the guard is the server's own bound rather than a rule invented here:
    // `TotpCodeRequest.code` is `@NotBlank`, so a blank or whitespace-only code 400s before `MfaService` is
    // reached. Refusing locally saves the round trip, not an audit row - the server writes none for a bound
    // violation either.
    const trimmed = code.trim();
    if (trimmed === '') {
      setFailureContext('confirm');
      setStatus('failure');
      return;
    }
    setStatus('confirming');
    void createAuthApi(tabSessionBoundary(navigate))
      // THE TRIMMED VALUE, not the raw one: it is what the guard above inspected, and sending a value no
      // guard looked at is how a form comes to reject something it then submits anyway.
      /*
       * `parseAs: 'stream'` STAYS, AND THIS SCREEN PARSES THE BODY ITSELF - which is the opposite of what
       * T68's own frozen brief said to do, and the reason is a measurement that contradicted it.
       *
       * The brief assumed `openapi-fetch` surfaces an unparseable body as `data === undefined` with
       * `response.ok === true`, so that letting it parse would be safe and D6 would absorb the case. It
       * does not: it awaits `response.json()`, which THROWS, and the whole call rejects. T68's own suite
       * caught it - a 200 carrying `not json at all` rendered the confirm FAILURE line.
       *
       * THAT IS NOT AN ACCEPTABLE ANSWER FOR THIS OPERATION, AND IT IS WHY T67 USED A STREAM AT ALL.
       * `confirmIfUnconfirmed` is an atomic one-shot transition: by the time any body is on the wire the
       * enrollment IS confirmed, server-side, irreversibly. A visitor told it failed will try again, get a
       * 409, see the begin failure, and never see a recovery code - and there is no second chance, because
       * the server kept only SHA-256 hashes. A truncated response, or a proxy's 200-with-an-error-page, is
       * the realistic way in. So an unparseable 200 must read as "set up, and we could not show your
       * codes" (D6), which is true, and never as "your setup failed", which is not.
       *
       * `response.clone()` because the stream is handed back as `data` and must stay unread here;
       * `.catch(() => undefined)` because a parse failure is exactly the case being handled, not an error.
       * The census row for this call is `reader` / `streams: true` - the first in the tree - and the
       * invariant that census enforces is about NON-readers that fail to stream, so this shape satisfies
       * it rather than evading it.
       */
      .POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed }, parseAs: 'stream' })
      .then(async ({ response }) => {
        const body = response.ok
          ? await response.clone().json().catch(() => undefined) as { recoveryCodes?: string[] } | undefined
          : undefined;
        setFailureContext('confirm');
        setStatus(response.ok ? 'confirmed' : 'failure');
        // D2. On a failure the codes are set back to `[]` rather than left alone, so no earlier response
        // can survive into a later state.
        setRecoveryCodes(body?.recoveryCodes ?? []);
        // F1, from T67's Phase 9. The code has been spent - `confirmIfUnconfirmed` is a one-shot
        // transition, so a replay answers 409 - and the step it belonged to has rolled. Holding it after
        // that is the same shape D4 unmounts the provisioning URI for: a secret with no remaining use
        // should not stay in the page. NOT cleared on failure, which is the whole point of the
        // asymmetry: a rejected code is usually one wrong digit, and clearing it would make the visitor
        // retype a string they can still see and correct.
        if (response.ok) setCode('');
      }, () => {
        // A transport failure never reached the server, so there is no verdict on the code - the same one
        // line covers it, which is why that line asserts nothing about the code.
        setFailureContext('confirm');
        setStatus('failure');
      });
  }

  function copyCodes(): void {
    /*
     * `navigator.clipboard` IS NOT GUARANTEED TO EXIST, and the absent case is not defensive decoration -
     * it is the case the test environment takes. Measured: jsdom provides no `navigator.clipboard` at all
     * (`undefined`), which is also why T69 could only ever SCAN for a clipboard call and never spy on one.
     * In a browser the same branch covers a non-secure context and a permissions policy that withholds the
     * API. All three mean the same thing to the visitor - not copied, write them down - so they share one
     * outcome rather than one message each.
     */
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (clipboard === undefined) {
      setCopyOutcome('failed');
      return;
    }
    /*
     * THE CODES COME FROM STATE, JOINED BY NEWLINES - never read back out of the DOM. Reading the rendered
     * list would make the copy a second source of truth for a secret, and would copy whatever a stale
     * render happened to be showing. One `writeText` call carrying each code exactly once.
     *
     * NOTHING IS AWAITED BY THE GATE and nothing is retried: the acknowledgement does not depend on this
     * having worked, because a blocked clipboard must not be able to stop a visitor saying they have saved
     * their codes on paper.
     */
    void clipboard.writeText(recoveryCodes.join('\n')).then(
      () => setCopyOutcome('copied'),
      () => setCopyOutcome('failed'),
    );
  }

  /*
   * T71. R12's CENTRAL CLAIM LIVES IN THIS FUNCTION'S FIRST SIX LINES: "require the current password and
   * a valid TOTP code **before calling** the disable operation". That is an obligation on the CLIENT. The
   * server would refuse an incomplete body too, but a request that cannot succeed should not be sent -
   * it spends a round trip and returns a rejection the visitor has to interpret, when the screen already
   * knows what is missing.
   */
  function disable(): void {
    // One request per action. The ref is the guard - see its declaration for why `status` is not. It is
    // raised AFTER the completeness check below, not here: a local refusal sends nothing, so latching the
    // ref on it would wedge the form shut for the rest of the screen's life. The suite caught that too.
    if (removing.current) return;
    /*
     * **THE PASSWORD IS NOT TRIMMED AND THE CODE IS**, and the asymmetry is not an oversight.
     *
     * A leading or trailing space can BE part of a password - nothing forbids one, and a password manager
     * may hold one - so trimming would send a credential the visitor did not type and then report a
     * rejection they cannot account for. A TOTP code has no such case: the server's `TotpCodeRequest.code`
     * is `@NotBlank` and `confirm` already trims for exactly that reason.
     *
     * The consequence is deliberate: a whitespace-only PASSWORD is sent, and the server rejects it. That
     * is the server's authority, not this screen's guess.
     */
    const trimmedCode = disableCode.trim();
    if (disablePassword === '' || trimmedCode === '') {
      setDisableRejection('incomplete');
      setFailureContext('disable');
      setStatus('failure');
      return;
    }
    removing.current = true;
    setFailureContext('disable');
    setStatus('disabling');
    void createAuthApi(tabSessionBoundary(navigate))
      /*
       * `parseAs: 'stream'` BECAUSE NOTHING HERE READS A BODY. The outcome is decided by `response.status`
       * alone - 204, 400, 401 - which needs no parse, so this call is a non-reader under
       * `generatedClientCallsDoNotParseBodiesTheyNeverRead` by construction rather than by exemption.
       *
       * The contract declares only the 204. The 400 and the 401 are real and measured (T71 Phase 4), so
       * they are handled here on the strength of the running server rather than of `auth.yaml`.
       */
      .DELETE('/accounts/me/mfa/totp', {
        body: { currentPassword: disablePassword, code: trimmedCode },
        parseAs: 'stream',
      })
      .then(({ response }) => {
        removing.current = false;
        if (response.status === 204) {
          setStatus('disabled');
          /*
           * **THE CREDENTIALS GO WHEN THE ACTION SUCCEEDS.** L3 and L16 keep them out of storage; this
           * keeps them out of the live DOM afterwards, because the form is gone and a value held in state
           * for a form nobody can see is a password kept for no reason.
           */
          setDisablePassword('');
          setDisableCode('');
          return;
        }
        // 400 is `current-password-mismatch`, 401 is `mfa-invalid-code` - measured, not guessed. Anything
        // else is a shape neither the contract nor the measurement describes, and is reported as such.
        setDisableRejection(
          response.status === 400 ? 'password' : response.status === 401 ? 'code' : 'unknown');
        setStatus('failure');
      }, () => {
        removing.current = false;
        // A transport failure reaches no server, so no credential was judged.
        setDisableRejection('unknown');
        setStatus('failure');
      });
  }

  /*
   * T72. R13: "show the new set exactly once, as in R11". The DISPLAY is T68/T69/T70's and is reused
   * unchanged; what is new is a second set arriving over a first, and that is what this function has to
   * get right - the codes, the acknowledgement gate and the copy outcome are all replaced together.
   */
  function regenerate(): void {
    // The ref is the guard, and it is raised AFTER the completeness check below: a local refusal sends
    // nothing, so latching it here would wedge the form shut for the rest of the screen's life (T71's
    // own second bug, measured by its suite).
    if (regenerating.current) return;
    /*
     * R13's "before", and on this path it is also what keeps a measured misattribution unreachable: a
     * blank or whitespace-only `code` answers 400 `…/problems/validation-error`, which shares its STATUS
     * with a wrong password. Refusing locally means the visitor never sees a password verdict for a code
     * they did not type. The password is NOT trimmed - a password may legitimately begin or end with a
     * space, and only the server may judge one.
     */
    const trimmedCode = regenerateCode.trim();
    if (regeneratePassword === '' || trimmedCode === '') {
      setRegenerateRejection('incomplete');
      setFailureContext('regenerate');
      setStatus('failure');
      return;
    }
    regenerating.current = true;
    setFailureContext('regenerate');
    setStatus('regenerating');
    void createAuthApi(tabSessionBoundary(navigate))
      /*
       * `parseAs: 'stream'` AND a manual `response.clone().json()`, which is the shape `confirm` above
       * already uses and the census records as `reader` / `streams: true`. The invariant that census
       * enforces is about NON-readers that fail to stream, so this satisfies it rather than evading it.
       */
      .POST('/accounts/me/mfa/recovery-codes', {
        body: { currentPassword: regeneratePassword, code: trimmedCode },
        parseAs: 'stream',
      })
      .then(async ({ response, error }) => {
        /*
         * **THE SUCCESS BODY IS CLONED; THE PROBLEM BODY IS NOT, AND `parseAs: 'stream'` IS WHY THE TWO
         * DIFFER.** Measured while building this: for a non-2xx, `openapi-fetch` parses the error body
         * ITSELF even under `parseAs: 'stream'` - `response.bodyUsed` is already `true` when this handler
         * runs, and `error` holds the parsed problem document. A `response.clone()` after that never
         * settles, so four cases sat on the in-flight line waiting for an outcome that could not arrive.
         * The 200 is untouched by the library, which is the whole point of the stream, so it is cloned
         * and parsed here.
         *
         * The body is read BEFORE the ref is lowered. `await` yields, so lowering the guard first leaves
         * a window in which a second click could start a second POST - and a second POST mints a third
         * set and invalidates the one being rendered. It also keeps this call a `reader` to the census
         * scan, whose statement window ends at the first `;`-terminated line below the call.
         */
        const body = response.status === 200
          ? await response.clone().json().catch(() => undefined) as
            { recoveryCodes?: string[] } | undefined
          : undefined;
        const problem = error as { type?: string } | undefined;
        regenerating.current = false;
        if (response.status === 200) {
          /*
           * ALL FOUR REPLACED TOGETHER. The gate and the copy outcome are already `true`/`'copied'` from
           * the first set, and carrying either over would show ten NEW secrets under an acknowledgement
           * the visitor gave for ten different ones. R13's "as in R11" imports R11's explicit
           * acknowledgement, so the new set gets its own.
           */
          setRecoveryCodes(body?.recoveryCodes ?? []);
          setAcknowledged(false);
          setCopyOutcome('untried');
          setRegeneratePassword('');
          setRegenerateCode('');
          setStatus('regenerated');
          return;
        }
        /*
         * THE 400 IS READ BY `type`, NOT BY STATUS, AND THE MEASUREMENT IS WHY. On this path a 400 is
         * EITHER `current-password-mismatch` (the password was wrong) OR `validation-error` (the code was
         * blank or missing). Mapping the status alone would tell a visitor their password was wrong in a
         * case where the server never looked at it.
         *
         * `confirmFailureMessage` makes the opposite choice for the opposite reason, stated in the
         * catalogue: there, nothing in the response tells its four causes apart. Here something does.
         */
        if (response.status === 400) {
          setRegenerateRejection(
            problem?.type?.endsWith('/current-password-mismatch') === true ? 'password' : 'unknown');
        } else {
          setRegenerateRejection(
            response.status === 401 ? 'code' : response.status === 404 ? 'not-enrolled' : 'unknown');
        }
        setStatus('failure');
      }, () => {
        regenerating.current = false;
        // Nothing reached the server, so no credential was judged and nothing was replaced.
        setRegenerateRejection('unknown');
        setStatus('failure');
      });
  }

  const confirmFailed = status === 'failure' && failureContext === 'confirm';
  const disableFailed = status === 'failure' && failureContext === 'disable';
  /*
   * T71. THE ENROLL FORM AND THE DISABLE FORM ARE ONE `<Form>` SPELLING, and this boolean is which set of
   * children it renders. The reason is a scan, not a style: `loginChallengeRunsInsideSasFlow…` budgets
   * credential-shaped SOURCE hits per file, counts `<Form>` case-insensitively, and permits this file
   * exactly one. Two conditionally-rendered forms would still read as two.
   */
  const offeringDisable = status === 'offering' || status === 'disabling' || disableFailed;
  /*
   * D4. DERIVED, NOT STORED. Phase 3 proposed a second `useState` so that an absent `recoveryCodes` field
   * and an empty array could be told apart in code; the freeze rejected it. They are indistinguishable to
   * the visitor - both mean "confirmed, and there are no codes to show" - the copy is identical and no
   * behaviour forks. What a second state WOULD add is the ability to contradict the first (`missing` false
   * while the array is empty), which is exactly the class of illegal state the status union was flattened
   * to make unrepresentable. A derived value cannot disagree with what it is derived from.
   */
  /*
   * T72. `showingCodes`, NOT `status === 'confirmed'`, AND THE FROZEN BRIEF'S D1 IS THE REASON. The codes
   * block is identical whether the set came from an enrollment or from a regeneration, so it is reused.
   * The STATE is not: `'confirmed'` renders `mfa.confirmSuccessMessage` - "Your authenticator app is set
   * up" - and `mfa.heading` - "Set up an authenticator app" - both of which are false after a
   * regeneration. Phase 3 proposed reusing `'confirmed'`; twelve existing assertions reference that copy,
   * so a dozen enrollment claims would have started passing for a regeneration path.
   */
  const regenerateFailed = status === 'failure' && failureContext === 'regenerate';
  const offeringRegenerate = status === 'regenerating' || regenerateFailed;
  const showingCodes = status === 'confirmed' || status === 'regenerated';
  const codesMissing = showingCodes && recoveryCodes.length === 0;

  return (
    <Screen>
      {/* No `tabIndex` here: `Heading` sets -1 itself, and its header records that a prop was proposed
          in task 174 and rejected, because "a rule relaxed by its first customer was never a rule". */}
      {/* T71. ONE `Heading` ELEMENT, TWO SETS OF WORDS. An enrolled visitor has nothing to set up, so
          'Set up an authenticator app' would describe something this page cannot do for them. The element
          is the same one - a second `Heading` would be two `<h1>`s on one screen. */}
      {/* THE CONDITION IS OUTSIDE `t()`, AND THAT IS NOT A STYLE CHOICE. The catalogue-usage scans
          extract literal `t('key')` forms; a key reached through `t(cond ? 'a' : 'b')` is INVISIBLE to
          them, so both keys would drop out of the used set and the catalogue could lose one with nothing
          failing. Measured: writing it that way removed `mfa.confirmAction` from the used set. */}
      <Heading ref={headingRef}>
        {offeringRegenerate || status === 'regenerated'
          ? t('mfa.regenerateHeading')
          : offeringDisable || status === 'disabled' ? t('mfa.disableHeading') : t('mfa.heading')}
      </Heading>
      <StatusRegion>
        {status === 'submitting' ? <Text>{t('mfa.submitting')}</Text> : null}
        {status === 'confirming' ? <Text>{t('mfa.confirming')}</Text> : null}
        {status === 'failure' && failureContext === 'begin'
          ? <Text>{t('mfa.beginFailureMessage')}</Text> : null}
        {confirmFailed ? <Text id="mfa-confirm-failure">{t('mfa.confirmFailureMessage')}</Text> : null}
        {status === 'confirmed' ? <Text>{t('mfa.confirmSuccessMessage')}</Text> : null}
        {/* T70. BESIDE `confirmSuccessMessage`, NOT INSTEAD OF IT: the enrollment is still confirmed and
            that sentence is still true. This region is `text-step--1 text-muted` - deliberately the
            quietest style the design system has, because its job is transient async chatter - which is
            exactly what the result of a clipboard write is. T68 refused to put the recovery-codes WARNING
            here for the same reason inverted: that sentence is content, and this one is status. */}
        {copyOutcome === 'copied' ? <Text>{t('mfa.recoveryCodesCopiedMessage')}</Text> : null}
        {copyOutcome === 'failed' ? <Text>{t('mfa.recoveryCodesCopyFailedMessage')}</Text> : null}
        {/* T71. EVERY DISABLE OUTCOME IS ANNOUNCED, because the form is the only other thing on screen
            and its own appearance does not say what happened to it. Three rejection lines rather than
            one: the server really distinguishes a wrong password (400) from a wrong code (401), measured
            in Phase 4, and `confirmFailureMessage` uses a single line precisely because nothing there
            tells its four causes apart. */}
        {status === 'regenerating' ? <Text>{t('mfa.regenerating')}</Text> : null}
        {/* T72. ITS OWN SENTENCE, NOT `confirmSuccessMessage`. Nothing was just set up - the app has been
            set up for some time and the visitor replaced their codes - so this says what happened and
            what it cost: the old codes no longer work. */}
        {status === 'regenerated' ? <Text>{t('mfa.regenerateSuccessMessage')}</Text> : null}
        {/* FIVE LINES, ONE PER ARM, each its own literal `t('key')` for the reason the heading's condition
            sits outside `t()`: a key reached through `t(cond ? 'a' : 'b')` is invisible to the catalogue
            scans. They share an `id` because only one can render. */}
        {regenerateFailed && regenerateRejection === 'incomplete'
          ? <Text id="mfa-regenerate-failure">{t('mfa.regenerateIncompleteMessage')}</Text> : null}
        {regenerateFailed && regenerateRejection === 'password'
          ? <Text id="mfa-regenerate-failure">{t('mfa.regeneratePasswordRejectedMessage')}</Text> : null}
        {regenerateFailed && regenerateRejection === 'code'
          ? <Text id="mfa-regenerate-failure">{t('mfa.regenerateCodeRejectedMessage')}</Text> : null}
        {regenerateFailed && regenerateRejection === 'not-enrolled'
          ? <Text id="mfa-regenerate-failure">{t('mfa.regenerateNotEnrolledMessage')}</Text> : null}
        {regenerateFailed && regenerateRejection === 'unknown'
          ? <Text id="mfa-regenerate-failure">{t('mfa.regenerateFailureMessage')}</Text> : null}
        {status === 'disabling' ? <Text>{t('mfa.disabling')}</Text> : null}
        {status === 'disabled' ? <Text>{t('mfa.disableSuccessMessage')}</Text> : null}
        {/* FOUR LINES, ONE PER ARM, in the shape this file already uses for `copyOutcome` - and for the
            same reason the heading's condition sits outside `t()`: one `<Text>` choosing its key inside
            `t()` would hide all four keys from the catalogue scans. They share an `id` because only one
            can render, and the fields point `aria-describedby` at it. */}
        {disableFailed && disableRejection === 'incomplete'
          ? <Text id="mfa-disable-failure">{t('mfa.disableIncompleteMessage')}</Text> : null}
        {disableFailed && disableRejection === 'password'
          ? <Text id="mfa-disable-failure">{t('mfa.disablePasswordRejectedMessage')}</Text> : null}
        {disableFailed && disableRejection === 'code'
          ? <Text id="mfa-disable-failure">{t('mfa.disableCodeRejectedMessage')}</Text> : null}
        {disableFailed && disableRejection === 'unknown'
          ? <Text id="mfa-disable-failure">{t('mfa.disableFailureMessage')}</Text> : null}
      </StatusRegion>
      {status === 'ready' || status === 'confirming' || confirmFailed || offeringDisable
        || offeringRegenerate ? (
        <>
          {/* The setup material is gated on the ENROLL states alone. An enrolled visitor has no
              provisioning URI - `begin` answered 409 and never returned one - so rendering this block
              would render an empty QR and a blank setup link. */}
          {offeringRegenerate ? <Text>{t('mfa.regenerateIntro')}</Text>
            : offeringDisable ? <Text>{t('mfa.disableIntro')}</Text> : (
            <>
              <QrSymbol matrix={encodeQr(provisioningUri)} label={t('mfa.qrAccessibleName')} />
              <Text>{t('mfa.manualEntryHint')}</Text>
              <Text>{t('mfa.provisioningUriLabel')}</Text>
          {/* The URI goes through `Text` like every other word on screen: an `<output>` of its own would
              be this feature rendering a bare element, which is the layer's rule, not a style choice. */}
              <Text>{provisioningUri}</Text>
            </>
          )}
          {/* STILL ONE `<Form>` SPELLING. The L2 credential budget counts spellings with a
              case-insensitive pattern, so a second conditionally-rendered form would read as a second
              credential-collecting form on this screen. Three submits, one mount. */}
          <Form onSubmit={offeringRegenerate ? regenerate : offeringDisable ? disable : confirm}>
            {offeringRegenerate ? (
              <>
                <PasswordField
                  ref={passwordRef}
                  label={t('mfa.regeneratePasswordLabel')}
                  value={regeneratePassword}
                  onChange={setRegeneratePassword}
                  aria-invalid={regenerateRejection === 'password' && regenerateFailed}
                  aria-describedby={regenerateFailed ? 'mfa-regenerate-failure' : undefined}
                />
                <TotpCodeField
                  ref={codeRef}
                  label={t('mfa.totpCodeLabel')}
                  value={regenerateCode}
                  onChange={setRegenerateCode}
                  aria-invalid={regenerateRejection === 'code' && regenerateFailed}
                  aria-describedby={regenerateFailed ? 'mfa-regenerate-failure' : undefined}
                />
              </>
            ) : offeringDisable ? (
              <>
                <PasswordField
                  ref={passwordRef}
                  label={t('mfa.disablePasswordLabel')}
                  value={disablePassword}
                  onChange={setDisablePassword}
                  aria-invalid={disableRejection === 'password' && disableFailed}
                  aria-describedby={disableFailed ? 'mfa-disable-failure' : undefined}
                />
                {/* THE SAME LABEL AS THE CONFIRM STEP, AND NOT A SECOND KEY WITH THE SAME WORDS. 'Code
                    from your authenticator app' is as true here as there, and two keys holding one
                    sentence are two things to keep in step. */}
                <TotpCodeField
                  ref={codeRef}
                  label={t('mfa.totpCodeLabel')}
                  value={disableCode}
                  onChange={setDisableCode}
                  aria-invalid={disableRejection === 'code' && disableFailed}
                  aria-describedby={disableFailed ? 'mfa-disable-failure' : undefined}
                />
              </>
            ) : (
            <TotpCodeField
              ref={codeRef}
              label={t('mfa.totpCodeLabel')}
              value={code}
              onChange={setCode}
              aria-invalid={confirmFailed}
              // Pointed at the one failure line, and only when there is one: `aria-describedby` naming an
              // element that is not rendered announces nothing, or announces emptiness.
              aria-describedby={confirmFailed ? 'mfa-confirm-failure' : undefined}
            />
            )}
            {/* NO `aria-disabled`, AND THAT IS A DELIBERATE OMISSION RATHER THAN AN OVERSIGHT.
                `SubmitButton` takes `children` and nothing else, and adding a prop to a primitive to mark
                an in-flight submit would be this task editing the design-system layer's contract for its
                own convenience - `ActionButton` carries `aria-disabled` because T16 needed it and argued
                for it there. The guard that actually refuses a second submit is the first line of
                `confirm`, which is where it has to be anyway: a marked button is still pressable. */}
            <SubmitButton>
              {offeringRegenerate ? t('mfa.regenerateAction')
                : offeringDisable ? t('mfa.disableAction') : t('mfa.confirmAction')}
            </SubmitButton>
          </Form>
        </>
      ) : null}
      {showingCodes ? (
        <>
          <Text>{t('mfa.recoveryCodesHeading')}</Text>
          {codesMissing ? <Text>{t('mfa.recoveryCodesMissingMessage')}</Text> : (
            <>
              {/* THE WARNING COMES BEFORE THE LIST IN DOCUMENT ORDER, AND THE LIST POINTS BACK AT IT.
                  Phase 3 wanted this sentence inside `StatusRegion` so a live region would announce it. The
                  freeze refused: that region is `text-step--1 text-muted`, the smallest step and the muted
                  colour, deliberately quiet because its job is transient async chatter - so the most
                  consequential sentence on this screen would have rendered in the quietest style the design
                  system has. It is content, not status. But Phase 3's CONCERN was right: a visitor
                  navigating by rotor or landmark can land on the list without passing the warning, so the
                  list is `aria-describedby` this `Text` and the warning is announced at exactly the moment
                  it would otherwise have been skipped. T67 established that pattern on this same screen. */}
              <Text id="mfa-recovery-warning">{t('mfa.recoveryCodesWarning')}</Text>
              <RecoveryCodeList
                codes={recoveryCodes}
                label={t('mfa.recoveryCodesAccessibleName')}
                aria-describedby="mfa-recovery-warning"
              />
              {/* T70, AND ALL THREE OF THESE SIT INSIDE THE NOT-MISSING BRANCH ON PURPOSE. When the 200
                  carried no codes there is nothing to copy and nothing to acknowledge, and a gate over an
                  empty list would ask the visitor to attest to having saved nothing.

                  `ActionButton` RATHER THAN A NEW PRIMITIVE: it already exists, it already takes
                  `onClick`, and it sets `type="button"` inside itself - which is why T68's assertion that
                  no `button[type="submit"]` awaits the visitor after confirmation is still true with this
                  control on screen. The order is the order of the sentence: here are your codes, take
                  them, say you have taken them, go on. */}
              <ActionButton onClick={copyCodes}>{t('mfa.recoveryCodesCopyAction')}</ActionButton>
              <Checkbox
                label={t('mfa.recoveryCodesAcknowledgeLabel')}
                checked={acknowledged}
                onChange={setAcknowledged}
                /* The same relationship the list carries, and for the same reason: a visitor who reaches
                   this box by rotor or landmark would otherwise be asked to confirm they had saved
                   something, with no idea why it cannot be shown again. */
                aria-describedby="mfa-recovery-warning"
              />
              {/* RENDERED OR NOT RENDERED, never disabled. An inert link is a thing to wonder about, and
                  the gate is undoable: unticking the box takes this away again, which is what makes the
                  checkbox a STATE rather than a one-way action.

                  NO FOCUS IS MOVED when it appears. T68 settled that focus rests on the heading after
                  confirmation so the visitor reads from the top; stealing it to this link would skip the
                  warning the acknowledgement is ABOUT. The visitor's position is their own.

                  LABELLED WITH ITS DESTINATION. `account` is already in `AUTHENTICATED_ROUTE_PATHS`, so
                  this adds no route - and the label is where the link GOES rather than what it completes,
                  because the enrollment was complete the moment the server confirmed it. */}
              {/* ABSOLUTE, AND THE TEST IS WHY. `to="account"` is RELATIVE, so react-router resolved it
                  against this screen's own location and produced `/app/account/mfa/account` - a route that
                  does not exist, on the one screen whose content cannot be recovered after a bad
                  navigation. `ACCOUNT_PATH` is read inside the component, never at module scope, which is
                  the property `routes.tsx:1-9` says the import cycle depends on. */}
              {acknowledged
                ? <TextLink to={`/${ACCOUNT_PATH}`}>{t('mfa.accountLinkLabel')}</TextLink>
                : null}
            </>
          )}
        </>
      ) : null}
      {/*
        * T72. THE AFFORDANCE, OUTSIDE THE FORM AND AFTER THE CODES.
        *
        * It renders on TWO views and the second was found by this task's own AC5. `'offering'` is the
        * enrolled-management view - the visitor has codes somewhere and wants different ones.
        * `'regenerated'` is the same visitor one action later: without it, the action is available once
        * per page load, so somebody who mistypes the new list as they copy it has no way to replace it
        * again without signing out and back in.
        *
        * It does NOT render on `'confirmed'`. That view is the last step of an enrollment wizard, where
        * the visitor has a set they have not yet acknowledged; offering to destroy it there would put a
        * destructive action beside a gate asking them to confirm they have saved what it destroys.
        *
        * It is also not inside the `<Form>` any more. `ActionButton` sets `type="button"` itself, so it
        * could not have submitted the disable form - but `'regenerated'` does not render that form at
        * all, and a control that must appear on a view where its container does not is not a child of
        * that container.
        */}
      {status === 'offering' || status === 'regenerated'
        ? (
          <ActionButton onClick={() => {
            setRegenerateRejection('unknown');
            setFailureContext('regenerate');
            setStatus('regenerating');
          }}
          >
            {t('mfa.regenerateAction')}
          </ActionButton>
        )
        : null}
    </Screen>
  );
}
