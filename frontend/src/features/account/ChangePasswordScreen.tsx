import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import {
  Form, Heading, PasswordField, Screen, StatusRegion, SubmitButton, Text,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

/**
 * T55 - change the signed-in user's password (R16). **The first AUTHENTICATED screen, and the first
 * authenticated HTTP call this SPA has ever made**: `createAuthApi` had no production caller before this
 * file, and nothing constructed the tab's renewal boundary (OQ-T33-2, which this partly closes).
 *
 * **WHY THE FAILURE COPY IS GENERIC, AND WHY THAT IS NOT L4.** Every screen since task 47 has had a uniform
 * failure because naming a cause would tell an anonymous visitor whether an account exists. **That reasoning
 * does not apply here**: this caller already holds the account's token, and
 * `AccountExceptionHandler`'s own comment says `CURRENT_PASSWORD_MISMATCH` is "not enumeration-sensitive
 * (R11) - the caller is already authenticated as this account." A specific message would be CORRECT.
 *
 * It is generic for an unrelated reason, decided at the owner gate: `contracts/api/auth.yaml` declares only
 * `204` for this operation, so the generated client has no typed `400` and the screen cannot see
 * `CURRENT_PASSWORD_MISMATCH`. Nor would the status alone do - `PasswordPolicyViolationException` is also a
 * `400`, so telling "wrong current password" from "new password rejected" needs the problem document's
 * `type`. Tasks 56 and 57 own that copy once the contract declares it. **So do not add a reason here while
 * the contract is silent, and do not read the body to find one.**
 *
 * R16's other half - "a new password that meets policy" - is the SERVER's: `ChangePasswordRequest` is two
 * bare strings with no bounds, and task 45 settled that a client-side length is advisory at best.
 */
export function ChangePasswordScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Focus on arrival, and again on success because the form unmounts there and focus would otherwise fall to
  // `<body>`. NOT on failure - the form stays mounted so the visitor can retry, and moving focus would take
  // it off the field they are about to correct. NOT while submitting either: T53's D-T53-2, whose mutant
  // killed exactly one case.
  useEffect(() => {
    if (status !== 'submitting' && status !== 'failure') headingRef.current?.focus();
  }, [status]);

  function submit(): void {
    // R16's "require the current password", and it is a GUARD rather than a validation message: the request
    // must not leave at all. An empty string would otherwise be sent and rejected by the server, which is a
    // round trip to learn something the form already knows.
    if (currentPassword === '') {
      setStatus('failure');
      return;
    }
    setStatus('submitting');
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/accounts/me/password', { body: { currentPassword, newPassword }, parseAs: 'stream' })
      .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'),
        () => setStatus('failure'));
  }

  return (
    <Screen>
      <Heading ref={headingRef}>{t('account.heading')}</Heading>
      {status === 'success' ? (
        <Text>{t('account.success')}</Text>
      ) : (
        <>
          {status === 'failure' ? <Text>{t('account.failureMessage')}</Text> : null}
          <Form onSubmit={submit}>
            <PasswordField
              label={t('account.currentPasswordLabel')}
              value={currentPassword}
              onChange={setCurrentPassword}
            />
            <PasswordField
              label={t('account.newPasswordLabel')}
              value={newPassword}
              onChange={setNewPassword}
            />
            <SubmitButton>{t('account.submit')}</SubmitButton>
          </Form>
        </>
      )}
      <StatusRegion>
        {status === 'submitting' ? t('account.submitting') : null}
      </StatusRegion>
    </Screen>
  );
}
