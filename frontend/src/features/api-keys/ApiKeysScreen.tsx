import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { MFA_PATH } from '../../app/routes';
import {
  Form, Heading, Screen, StatusRegion, SubmitButton, Text, TextField, TextLink,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

/**
 * TASK 74 - R24's first half: create an API key, and when the server refuses because the account cannot
 * hold one, say what an API key requires and where two-factor authentication is set up.
 *
 * **THE SERVER CANNOT SAY WHY IT REFUSED, SO THIS SCREEN NEVER CLAIMS TO KNOW.** Measured against the
 * running stack on 2026-12-12: a USER with two-factor, a USER without it, and a MERCHANT whose two-factor
 * was turned off all receive the same 403 `api-key-not-authorized`, with the same title. `ApiKeyService`
 * throws one exception for "not a MERCHANT" and "no confirmed TOTP", and the SPA reads no role and has no
 * read of MFA status. So the copy is a statement about API keys, true for every one of them, and the link
 * is R24's "directing the user to enrollment" (frozen D1).
 *
 * **THE 201 IS NOT READ** (frozen D6). It carries `ck_live_…`, a live credential the server never returns
 * again. Showing it once, with a copy action and an acknowledgement, is task 75's
 * (`apiKeyIsShownExactlyOnceWithAcknowledgement`), and the body is streamed rather than parsed so this
 * screen cannot hold it by accident. T67 confirmed enrollment the same way before T68 displayed the codes.
 * **T74 and T75 must ship together**: on its own this screen creates a key nobody can see (`OQ-T74-2`).
 *
 * **NO SERVER STRING ON ANY ARM** (D8). The 409 for a suspended account carries the account UUID in its
 * `detail`, and the 403's title says nothing the copy does not.
 *
 * The name is sent AS TYPED (D4): the server keeps padding, and the length the visitor is told about must be
 * the length the server counts - UTF-16 units, measured with sixty two-unit emoji.
 */

const MAX_NAME_LENGTH = 100;

type Status = 'idle' | 'invalid' | 'submitting' | 'rejected' | 'failed' | 'created';

export function ApiKeysScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [invalidReason, setInvalidReason] = useState<'blank' | 'long'>('blank');
  /*
   * A REF, NOT `status`. Two submits dispatched before React commits `'submitting'` both read the previous
   * status, and a second `POST /api-keys` is a second live credential (D7).
   */
  const creating = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === 'idle' || status === 'created') headingRef.current?.focus();
  }, [status]);

  function submit(): void {
    if (creating.current) return;
    if (name.trim() === '' || name.length > MAX_NAME_LENGTH) {
      setInvalidReason(name.trim() === '' ? 'blank' : 'long');
      setStatus('invalid');
      return;
    }
    creating.current = true;
    setStatus('submitting');
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/api-keys', { body: { name }, parseAs: 'stream' })
      .then(({ response }) => {
        creating.current = false;
        if (response.status === 201) setStatus('created');
        else setStatus(response.status === 403 ? 'rejected' : 'failed');
      }, () => {
        creating.current = false;
        setStatus('failed');
      });
  }

  const invalid = status === 'invalid';

  return (
    <Screen>
      <Heading ref={headingRef}>{t('apiKeys.heading')}</Heading>
      {status === 'created' ? null : (
        <Form onSubmit={submit}>
          <TextField
            label={t('apiKeys.nameLabel')}
            value={name}
            onChange={setName}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? 'api-keys-name-invalid' : undefined}
          />
          <SubmitButton>{t('apiKeys.submit')}</SubmitButton>
        </Form>
      )}
      <StatusRegion>
        {status === 'submitting' ? <Text>{t('apiKeys.submitting')}</Text> : null}
        {invalid && invalidReason === 'blank'
          ? <Text id="api-keys-name-invalid">{t('apiKeys.nameRequired')}</Text> : null}
        {invalid && invalidReason === 'long'
          ? <Text id="api-keys-name-invalid">{t('apiKeys.nameTooLong')}</Text> : null}
        {status === 'rejected' ? <Text>{t('apiKeys.requirementMessage')}</Text> : null}
        {status === 'failed' ? <Text>{t('apiKeys.failureMessage')}</Text> : null}
      </StatusRegion>
      {status === 'rejected'
        ? <TextLink to={`/${MFA_PATH}`}>{t('apiKeys.requirementAction')}</TextLink>
        : null}
    </Screen>
  );
}
