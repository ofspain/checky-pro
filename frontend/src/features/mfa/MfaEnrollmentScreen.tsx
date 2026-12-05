import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ACCOUNT_PATH } from '../../app/routes';
import {
  ActionButton, Checkbox, Form, Heading, QrSymbol, RecoveryCodeList, Screen, StatusRegion, SubmitButton,
  Text, TextLink, TotpCodeField,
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
  /*
   * ONE FLAT STATUS, NOT A STATUS PER STEP. Two unions - one for begin, one for confirm - would have made
   * every render branch ask two questions and would have left the illegal combinations expressible
   * ('ready' while 'confirmed'). The step a failure belongs to is held separately because the two failures
   * are the same STATE with different copy, which is the shape `ChangePasswordScreen` settled for its own
   * three rejection reasons: "a failure is one state with one piece of extra information".
   */
  const [status, setStatus] = useState<
    'submitting' | 'ready' | 'confirming' | 'confirmed' | 'failure'>('submitting');
  const [failureContext, setFailureContext] = useState<'begin' | 'confirm'>('begin');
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

  useEffect(() => {
    let live = true;
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/accounts/me/mfa/totp', {})
      .then(({ response, data }) => {
        if (!live) return;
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
    if (status === 'ready' || status === 'confirmed') headingRef.current?.focus();
  }, [status]);

  useEffect(() => {
    if (status === 'failure' && failureContext === 'confirm') codeRef.current?.focus();
  }, [status, failureContext]);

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

  const confirmFailed = status === 'failure' && failureContext === 'confirm';
  /*
   * D4. DERIVED, NOT STORED. Phase 3 proposed a second `useState` so that an absent `recoveryCodes` field
   * and an empty array could be told apart in code; the freeze rejected it. They are indistinguishable to
   * the visitor - both mean "confirmed, and there are no codes to show" - the copy is identical and no
   * behaviour forks. What a second state WOULD add is the ability to contradict the first (`missing` false
   * while the array is empty), which is exactly the class of illegal state the status union was flattened
   * to make unrepresentable. A derived value cannot disagree with what it is derived from.
   */
  const codesMissing = status === 'confirmed' && recoveryCodes.length === 0;

  return (
    <Screen>
      {/* No `tabIndex` here: `Heading` sets -1 itself, and its header records that a prop was proposed
          in task 174 and rejected, because "a rule relaxed by its first customer was never a rule". */}
      <Heading ref={headingRef}>{t('mfa.heading')}</Heading>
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
      </StatusRegion>
      {status === 'ready' || status === 'confirming' || confirmFailed ? (
        <>
          <QrSymbol matrix={encodeQr(provisioningUri)} label={t('mfa.qrAccessibleName')} />
          <Text>{t('mfa.manualEntryHint')}</Text>
          <Text>{t('mfa.provisioningUriLabel')}</Text>
          {/* The URI goes through `Text` like every other word on screen: an `<output>` of its own would
              be this feature rendering a bare element, which is the layer's rule, not a style choice. */}
          <Text>{provisioningUri}</Text>
          <Form onSubmit={confirm}>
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
            {/* NO `aria-disabled`, AND THAT IS A DELIBERATE OMISSION RATHER THAN AN OVERSIGHT.
                `SubmitButton` takes `children` and nothing else, and adding a prop to a primitive to mark
                an in-flight submit would be this task editing the design-system layer's contract for its
                own convenience - `ActionButton` carries `aria-disabled` because T16 needed it and argued
                for it there. The guard that actually refuses a second submit is the first line of
                `confirm`, which is where it has to be anyway: a marked button is still pressable. */}
            <SubmitButton>{t('mfa.confirmAction')}</SubmitButton>
          </Form>
        </>
      ) : null}
      {status === 'confirmed' ? (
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
    </Screen>
  );
}
