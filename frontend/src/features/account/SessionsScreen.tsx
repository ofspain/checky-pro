import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ActionButton, Heading, Screen, StatusRegion, Text } from '../../app/ui';
import { endSession } from '../../auth/endSession';
import { tabSessionBoundary } from '../../auth/tabSession';

/**
 * "Sign out everywhere" (2026-12-24, owner). `DELETE /accounts/me/sessions` ends every browser sign-in session of
 * the account and revokes its refresh-token families (D-032). This browser's session is among them, so after a
 * 204 the tab signs itself out the normal way (`endSession`) instead of carrying on with a token whose session is
 * gone.
 *
 * The explanation says what is true, not more: a device that already holds an access token keeps it until it
 * expires (600 s, measured on the local stack), so other devices are told to be signed out "within ten minutes".
 */
export function SessionsScreen(): ReactElement {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');
  // Synchronous, where a state-based guard is not: two clicks in one task would both pass it.
  const inFlight = useRef(false);

  function signOutEverywhere(): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus('working');
    void createAuthApi(tabSessionBoundary(navigate))
      .DELETE('/accounts/me/sessions', { parseAs: 'stream' })
      .then(({ response }) => {
        if (response.ok) {
          // The document is about to be replaced; nothing is reset.
          endSession();
          return;
        }
        inFlight.current = false;
        setStatus('failed');
      }, () => {
        inFlight.current = false;
        setStatus('failed');
      });
  }

  return (
    <Screen>
      <Heading>{t('sessions.heading')}</Heading>
      <Text id="sessions-explanation">{t('sessions.explanation')}</Text>
      <ActionButton
        aria-describedby="sessions-explanation"
        aria-disabled={status === 'working'}
        aria-busy={status === 'working'}
        onClick={signOutEverywhere}
      >
        {t('sessions.action')}
      </ActionButton>
      <StatusRegion>
        {status === 'working' ? t('sessions.working') : null}
        {status === 'failed' ? t('sessions.failed') : null}
      </StatusRegion>
    </Screen>
  );
}
