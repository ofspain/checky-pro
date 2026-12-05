import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import {
  Form, Heading, QrSymbol, Screen, StatusRegion, SubmitButton, Text, TotpCodeField,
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
 * **THE RECOVERY CODES IN THE 200 ARE NOT READ.** `RecoveryCodesResponse` carries ten of them, "Returned
 * exactly once and never retrievable again" - and showing them exactly once is **T68**, not persisting them
 * **T69**, acknowledging them **T70**. So `data` is not destructured, not inspected and not passed
 * anywhere on the confirm path: success is `response.ok`. Reading it here would be the first step toward
 * spending the one showing `agents.md:58` grants T68.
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
  const [code, setCode] = useState('');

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
      // `parseAs: 'stream'` IS NOT OPTIONAL HERE, and a house scan is what said so rather than this task
      // noticing. T175's invariant - `api/generatedClientCallsDoNotParseBodiesTheyNeverRead` - is that a
      // call which never reads the body must not let `openapi-fetch` parse it, because a 200 whose body is
      // not valid JSON would then reach the FAILURE arm and the visitor would be told the request failed
      // when it succeeded. This call never reads the body by design (see the header), so it is exactly the
      // shape that invariant watches for. It also makes D11 stronger than intended: the ten recovery codes
      // are not merely unread, they are never parsed.
      .POST('/accounts/me/mfa/totp/confirm', { body: { code: trimmed }, parseAs: 'stream' })
      // `data` IS NOT IN THIS DESTRUCTURE, and its absence is the assertion. See the header: the ten
      // recovery codes it would carry are T68's to show, once.
      .then(({ response }) => {
        setFailureContext('confirm');
        setStatus(response.ok ? 'confirmed' : 'failure');
        // F1, accepted in Phase 9. The code has been spent - `confirmIfUnconfirmed` is a one-shot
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

  const confirmFailed = status === 'failure' && failureContext === 'confirm';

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
    </Screen>
  );
}
