import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { Heading, QrSymbol, Screen, StatusRegion, Text } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { encodeQr } from './qr/encodeQr';

/**
 * T66 - begin voluntary TOTP enrollment and show the provisioning URI and a QR code of it (R11, clause 1).
 *
 * **THIS IS THE THIRD AUTHENTICATED ELEMENT AND THE SECOND TO CALL THE BACKEND**, after T55's
 * `ChangePasswordScreen`. `'account/mfa'` has sat in `AUTHENTICATED_ROUTE_PATHS` since task 40 with no
 * element attached; T66 is the task that makes it real.
 *
 * **IT MATTERS MORE THAN ITS OWN REQUIREMENT.** L5 settles that there is no separate privileged-bootstrap
 * UI - "the normal USER-level enrollment flow is the bootstrap path" - and `RoleService.assignRole` refuses
 * to grant MERCHANT or ADMIN without a confirmed enrollment (`RoleRequiresConfirmedMfaException`, 409). So a
 * broken begin-step blocks every future merchant, not just a convenience.
 *
 * **THE RESPONSE IS READ WITH `response.ok` AND NOTHING ELSE.** The contract declares exactly one response
 * for this operation, a 201 - no error, no `ProblemDetail` - so there is no typed `error` to consult, and
 * reaching for one would invent a field the contract does not define. T59 pinned this same mechanism on
 * `VerifyScreen` and `PasswordResetScreen`; this is the third surface to use it, and `parseAs` is therefore
 * absent on purpose: the 201 carries a body that must be parsed.
 *
 * **THE URI IS SECRET MATERIAL.** `BeginEnrollResponse` returns no separate secret field because the secret
 * is already inside the URI ("Never includes the raw secret separately"). Nothing here writes it to
 * `localStorage`, `sessionStorage`, IndexedDB, a cookie or the clipboard, and the QR is encoded locally
 * rather than by an image service, which L9 forbids and which would hand the secret to a third party.
 */
export function MfaEnrollmentScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [status, setStatus] = useState<'submitting' | 'ready' | 'failure'>('submitting');
  const [provisioningUri, setProvisioningUri] = useState('');

  useEffect(() => {
    let live = true;
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/accounts/me/mfa/totp', {})
      .then(({ response, data }) => {
        if (!live) return;
        const uri = response.ok ? (data?.provisioningUri ?? '') : '';
        setProvisioningUri(uri);
        setStatus(uri === '' ? 'failure' : 'ready');
      }, () => {
        if (live) setStatus('failure');
      });
    return () => { live = false; };
  }, [navigate]);

  // L11's managed focus across MFA steps: when the code arrives, move focus to the heading so a screen
  // reader announces the step rather than leaving the user on a stale position.
  useEffect(() => {
    if (status === 'ready') headingRef.current?.focus();
  }, [status]);

  return (
    <Screen>
      {/* No `tabIndex` here: `Heading` sets -1 itself, and its header records that a prop was proposed
          in task 174 and rejected, because "a rule relaxed by its first customer was never a rule". */}
      <Heading ref={headingRef}>{t('mfa.heading')}</Heading>
      <StatusRegion>
        {status === 'submitting' ? <Text>{t('mfa.submitting')}</Text> : null}
        {status === 'failure' ? <Text>{t('mfa.beginFailureMessage')}</Text> : null}
      </StatusRegion>
      {status === 'ready' ? (
        <>
          <QrSymbol matrix={encodeQr(provisioningUri)} label={t('mfa.qrAccessibleName')} />
          <Text>{t('mfa.manualEntryHint')}</Text>
          <Text>{t('mfa.provisioningUriLabel')}</Text>
          {/* The URI goes through `Text` like every other word on screen: an `<output>` of its own would
              be this feature rendering a bare element, which is the layer's rule, not a style choice. */}
          <Text>{provisioningUri}</Text>
        </>
      ) : null}
    </Screen>
  );
}
