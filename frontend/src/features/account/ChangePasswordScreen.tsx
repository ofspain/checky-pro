import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { classifyRejection, type Rejection } from '../../api/problemDetail';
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
 * THAT IS NO LONGER TRUE, AND TASK 56 IS WHY. The paragraph this replaces ended "do not add a reason here
 * while the contract is silent, and do not read the body to find one" - and it named its own successor:
 * "Tasks 56 and 57 own that copy once the contract declares it." The contract now declares it. T56 amended
 * `contracts/api/auth.yaml`, which until then declared NO error response on any of its 26 paths, so there
 * was nothing typed to read a reason out of.
 *
 * What the old paragraph got right is the part that still governs: **the status alone will not do.** Both
 * failures are `400`, so telling "wrong current password" from "new password rejected" needs the problem
 * document's `type` - and that is exactly what `classifyRejection` reads. The reason this screen may show
 * a reason at all is `AccountExceptionHandler`'s own note, quoted above: a mismatch is not
 * enumeration-sensitive, because the caller is already authenticated as this account.
 *
 * R16's other half - "a new password that meets policy" - is the SERVER's: `ChangePasswordRequest` is two
 * bare strings with no bounds, and task 45 settled that a client-side length is advisory at best.
 */
/**
 * WHICH LINE A FAILURE SHOWS. Three arms, and the middle one is the task:
 *
 * - `policy`  - the server's own sentence, VERBATIM. R17 clause 1.
 * - `mismatch`- our copy, because that problem carries a title and NO detail (OQ-T56-5).
 * - `unknown` - the generic line, for an unrecognised `type`, an absent body, and the local guard.
 *
 * It is a plain function rather than a hook so a test can exhaust it without mounting anything, and so
 * the screen holds no branching logic of its own.
 */
function failureCopy(
  rejection: Rejection,
  // NAMED KEYS, NOT `string`. The catalogue is key-typed, so `t` refuses an arbitrary string and a typo
  // here is a compile error - the same protection the problem-type union gives the branch itself. A
  // `(key: string) => string` signature compiled away that guarantee and tsc said so.
  t: (key: 'account.mismatchMessage' | 'account.failureMessage') => string,
): string {
  if (rejection.kind === 'policy') return rejection.message;
  if (rejection.kind === 'mismatch') return t('account.mismatchMessage');
  return t('account.failureMessage');
}

export function ChangePasswordScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
  /*
   * HELD SEPARATELY FROM `status`, on purpose. Folding the reason into the status would make 'failure'
   * three states and every existing case that checks `status === 'failure'` would need to know which -
   * including T55's focus rule, which must behave identically for all three. A failure is one state with
   * one piece of extra information.
   */
  const [rejection, setRejection] = useState<Rejection>({ kind: 'unknown' });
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
      // No request leaves, so there is no server copy to show: the generic line is the only honest one.
      setRejection({ kind: 'unknown' });
      setStatus('failure');
      return;
    }
    setStatus('submitting');
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/accounts/me/password', { body: { currentPassword, newPassword }, parseAs: 'stream' })
      .then(({ response, error }) => {
        // `parseAs: 'stream'` STAYS. It is T175's fix and it only governs the SUCCESS path, so the library
        // still parses nothing here on a 204 while handing over a parsed problem document on a 400. Nothing
        // is read by hand; see `api/problemDetail.ts` for the three measured shapes of `error`.
        setRejection(response.ok ? { kind: 'unknown' } : classifyRejection(error));
        setStatus(response.ok ? 'success' : 'failure');
      }, () => {
        // A transport failure carries no problem document at all - a dropped connection has no `type`.
        setRejection({ kind: 'unknown' });
        setStatus('failure');
      });
  }

  return (
    <Screen>
      <Heading ref={headingRef}>{t('account.heading')}</Heading>
      {status === 'success' ? (
        <Text>{t('account.success')}</Text>
      ) : (
        <>
          {status === 'failure' ? <Text>{failureCopy(rejection, t)}</Text> : null}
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
