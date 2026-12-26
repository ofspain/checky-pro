import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { components } from '@themistra/api-client';
import { createAuthApi } from '../../api/client';
import { ActionButton, StatusRegion, Text } from '../../app/ui';
import { useCanSeeInvoices } from '../../auth/roles';
import { tabSessionBoundary } from '../../auth/tabSession';

type MerchantRequest = components['schemas']['MerchantRequestResponse'];
type Shown =
  | { kind: 'loading' }
  | { kind: 'loadFailed' }
  | { kind: 'none' }
  | { kind: 'request'; status: MerchantRequest['status'] }
  | { kind: 'alreadyMerchant' };

/**
 * "Request merchant access" on the home screen (2026-12-24, owner). A user without MERCHANT sees whether they have
 * asked and what was decided, and can ask (again, after a decline). An admin decides in the admin area; approval
 * needs two-step sign-in (D-031). The role reaches this tab only with a new token, so an approved request says to
 * sign in again. A merchant is told they hold it, and nothing is read.
 */
export function MerchantAccess(): ReactElement {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isMerchant = useCanSeeInvoices();
  const [shown, setShown] = useState<Shown>({ kind: 'loading' });
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (isMerchant) return;
    let current = true;
    void createAuthApi(tabSessionBoundary(navigate)).GET('/accounts/me/merchant-request').then(({ data, response }) => {
      if (!current) return;
      if (response.status === 200 && data) setShown({ kind: 'request', status: data.status });
      else if (response.status === 404) setShown({ kind: 'none' });
      else if (response.status !== 401) setShown({ kind: 'loadFailed' });
    }, () => {
      if (current) setShown({ kind: 'loadFailed' });
    });
    return () => {
      current = false;
    };
  }, [isMerchant, navigate]);

  if (isMerchant) return <Text>{t('merchantAccess.held')}</Text>;

  function ask(): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setSendFailed(false);
    void createAuthApi(tabSessionBoundary(navigate)).POST('/accounts/me/merchant-request').then(({ data, response }) => {
      inFlight.current = false;
      setSending(false);
      if (response.status === 200 && data) setShown({ kind: 'request', status: data.status });
      else if (response.status === 409) setShown({ kind: 'alreadyMerchant' });
      else if (response.status !== 401) setSendFailed(true);
    }, () => {
      inFlight.current = false;
      setSending(false);
      setSendFailed(true);
    });
  }

  const canAsk = shown.kind === 'none' || (shown.kind === 'request' && shown.status === 'DECLINED');
  const line = shown.kind === 'request'
    ? t(shown.status === 'PENDING' ? 'merchantAccess.pending'
      : shown.status === 'APPROVED' ? 'merchantAccess.approved' : 'merchantAccess.declined')
    : shown.kind === 'alreadyMerchant' ? t('merchantAccess.alreadyMerchant')
      : shown.kind === 'loadFailed' ? t('merchantAccess.loadFailed') : null;

  return (
    <>
      <Text id="merchant-access-intro">{t('merchantAccess.intro')}</Text>
      {canAsk ? <Text>{t('merchantAccess.requirement')}</Text> : null}
      {canAsk ? (
        <ActionButton
          aria-describedby="merchant-access-intro"
          aria-disabled={sending}
          aria-busy={sending}
          onClick={ask}
        >
          {t('merchantAccess.action')}
        </ActionButton>
      ) : null}
      <StatusRegion>
        {sending ? t('merchantAccess.sending') : null}
        {!sending && sendFailed ? t('merchantAccess.failed') : null}
        {!sending && !sendFailed && line !== null ? line : null}
      </StatusRegion>
    </>
  );
}
