import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { createPublicAuthApi } from '../../api/client';
import {
  Form, Heading, PasswordField, Screen, StatusRegion, SubmitButton, Text, TextLink,
} from '../../app/ui';
import { PASSWORD_RESET_REQUEST_PATH, SIGN_IN_PATH } from '../../app/routes';

/**
 * T53 - the password-reset CONFIRMATION screen, `/app/reset?token=...` (R15).
 *
 * THIS IS THE FIRST SCREEN THAT IS BOTH OF ITS PARENTS AT ONCE: it reads a one-time token from the query
 * like `VerifyScreen`, and submits a form like `PasswordResetRequestScreen`. Everything before it was one or
 * the other, and the two parents disagree in ways that only matter here - see the focus effect below.
 *
 * WHAT THE SUCCESS MESSAGE MAY SAY IS A QUESTION OF FACT. R15 requires telling the visitor to sign in again
 * on THIS DEVICE and forbids claiming other devices are signed out - not for tone, but because the claim
 * would be false: backend R14 revokes refresh-token families only, and for a `checky-spa` login no family is
 * ever created at all, so there is nothing to revoke. `auth-decisions.md:386` (D-032) records the decision to
 * make it true as DECIDED AND NOT BUILT, which phase 0 confirmed by measurement - Spring Session is not a
 * dependency of `services/auth`. The named suite holds the prohibition with a forbidden-word VOCABULARY
 * rather than by looking for one sentence, because the claim has a hundred phrasings.
 *
 * `SIGN_IN_PATH` IS READ INSIDE THE COMPONENT, never at module scope: `routes.tsx` imports this file, so a
 * module-scope read gets `undefined` and renders `href="/app/undefined"` without throwing - measured, and
 * only a test catches it (FU-T37-2). `SignedOutScreen` does the same for the same reason.
 */
export function PasswordResetScreen() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'form' | 'submitting' | 'success' | 'failure'>('form');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const token = params.get('token');
  const missingToken = token === null || token === '';

  /**
   * A LINK WITH NO TOKEN SHOWS THE UNIFORM FAILURE, which is T49's pinned claim carried over: a tokenless
   * arrival and a rejected token must render the SAME thing, so a visitor learns nothing by deleting the
   * query. There is deliberately NO `handled` ref here (D-T53-1). Phase 3 proposed one and latched it on
   * arrival, which would make a token arriving LATER inert - the mistake `VerifyScreen`'s own header
   * documents. And nothing needs guarding: this screen's request leaves from a CLICK, and StrictMode
   * double-invokes effects, not click handlers. The dependency is the token STRING, not `params`, so this
   * does not re-run on an unrelated query change.
   */
  useEffect(() => {
    setStatus(missingToken ? 'failure' : 'form');
  }, [missingToken]);

  /**
   * FOCUS IS WHERE THE TWO PARENTS DISAGREE, and this is the first screen where it matters (D-T53-2).
   * `VerifyScreen` focuses on mount (`[]`), deliberately not depending on whether a token arrived.
   * `PasswordResetRequestScreen` focuses on the state change (`[status]`). Neither parent has a form that is
   * REPLACED after a mount focus - here the submit button unmounts on success, so focus would fall to
   * `<body>`, an L11 failure neither parent can have.
   *
   * `submitting` IS EXCLUDED ON PURPOSE: the form is still mounted while the request is in flight, so
   * focusing the heading then would yank focus out from under the visitor. That clause has its own case,
   * because an unconditional effect would pass every other focus assertion in the suite.
   */
  useEffect(() => {
    if (status !== 'submitting') headingRef.current?.focus();
  }, [status]);

  function submit(): void {
    if (token === null || token === '') {
      setStatus('failure');
      return;
    }
    // `setStatus('submitting')` also clears a previous failure, so a stale line cannot sit under a live
    // attempt. `response.ok` is consulted - and ONLY `ok` - because R15 requires distinguishing success from
    // failure, which is exactly the opposite of T52's screen, where uniformity forbade reading it at all.
    // The body is never read, so T175's scan classifies this as a non-reader and `parseAs: 'stream'` is
    // required: without it an edge answering 200 with an HTML error page would REJECT, and a reset that
    // actually succeeded would be reported as a failure.
    setStatus('submitting');
    void createPublicAuthApi()
      .POST('/accounts/password-reset', { body: { token, newPassword: password }, parseAs: 'stream' })
      .then(({ response }) => setStatus(response.ok ? 'success' : 'failure'), () => setStatus('failure'));
  }

  return (
    <Screen>
      <Heading ref={headingRef}>{t('passwordReset.heading')}</Heading>
      {status === 'success' ? (
        <>
          <Text>{t('passwordReset.success')}</Text>
          <TextLink to={`/${SIGN_IN_PATH}`}>{t('passwordReset.successAction')}</TextLink>
        </>
      ) : status === 'failure' ? (
        <>
          <Text>{t('passwordReset.failureMessage')}</Text>
          <TextLink to={`/${PASSWORD_RESET_REQUEST_PATH}`}>{t('passwordReset.failureAction')}</TextLink>
        </>
      ) : (
        <Form onSubmit={submit}>
          <PasswordField label={t('passwordReset.passwordLabel')} value={password} onChange={setPassword} />
          <SubmitButton>{t('passwordReset.submit')}</SubmitButton>
        </Form>
      )}
      <StatusRegion>
        {status === 'submitting' ? t('passwordReset.submitting') : null}
      </StatusRegion>
    </Screen>
  );
}
