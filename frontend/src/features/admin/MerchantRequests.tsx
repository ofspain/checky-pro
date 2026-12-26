import { Fragment, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { components } from '@themistra/api-client';
import { createAuthApi } from '../../api/client';
import { ActionButton, EntryList, StatusRegion, Text, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

type Pending = components['schemas']['PendingMerchantRequestResponse'];
type List = { kind: 'loading' } | { kind: 'failed' } | { kind: 'loaded'; requests: Pending[] };
type Decision = 'approve' | 'decline';
type Outcome = { email: string; kind: 'approved' | 'declined' | 'needsTwoStep' | 'gone' | 'failed' };

/**
 * Pending merchant requests, oldest first, with Approve and Decline (2026-12-24, owner). ADMIN only, like every
 * role grant. Approve is the MERCHANT grant itself, so the server refuses it (409) until the asker has set up
 * two-step sign-in (D-031); that refusal is named, and the request stays in the list.
 */
export function MerchantRequests(): ReactElement {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [list, setList] = useState<List>({ kind: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(() => {
    void createAuthApi(tabSessionBoundary(navigate)).GET('/admin/merchant-requests').then(({ data, response }) => {
      if (response.status === 200 && data) setList({ kind: 'loaded', requests: data });
      else if (response.status !== 401) setList({ kind: 'failed' });
    }, () => setList({ kind: 'failed' }));
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  function decide(request: Pending, decision: Decision): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(request.accountUuid);
    setOutcome(null);
    const params = { path: { accountUuid: request.accountUuid } };
    const client = createAuthApi(tabSessionBoundary(navigate));
    const sent = decision === 'approve'
      ? client.POST('/admin/merchant-requests/{accountUuid}/approve', { params, parseAs: 'stream' })
      : client.POST('/admin/merchant-requests/{accountUuid}/decline', { params, parseAs: 'stream' });
    void sent.then(({ response }) => {
      inFlight.current = false;
      setBusy(null);
      if (response.status === 401) return;
      const kind: Outcome['kind'] = response.status === 200 ? (decision === 'approve' ? 'approved' : 'declined')
        : response.status === 409 ? 'needsTwoStep' : response.status === 404 ? 'gone' : 'failed';
      setOutcome({ email: request.email, kind });
      if (kind !== 'failed' && kind !== 'needsTwoStep') load();
    }, () => {
      inFlight.current = false;
      setBusy(null);
      setOutcome({ email: request.email, kind: 'failed' });
    });
  }

  return (
    <>
      <Text>{t('merchantRequests.intro')}</Text>
      {list.kind === 'loading' ? <Text>{t('merchantRequests.loading')}</Text> : null}
      {list.kind === 'failed' ? <Text>{t('merchantRequests.loadFailed')}</Text> : null}
      {list.kind === 'loaded' && list.requests.length === 0 ? <Text>{t('merchantRequests.empty')}</Text> : null}
      {list.kind === 'loaded' && list.requests.length > 0 ? (
        <EntryList label={t('merchantRequests.listLabel')}>
          {list.requests.map((request) => (
            <Fragment key={request.accountUuid}>
              <Text>
                {t('merchantRequests.entry', { email: request.email })}{' '}
                <Timestamp value={request.requestedAt} locale={i18n.language} />
              </Text>
              <ActionButton aria-busy={busy === request.accountUuid} onClick={() => decide(request, 'approve')}>
                {t('merchantRequests.approveAction', { email: request.email })}
              </ActionButton>
              <ActionButton aria-busy={busy === request.accountUuid} onClick={() => decide(request, 'decline')}>
                {t('merchantRequests.declineAction', { email: request.email })}
              </ActionButton>
            </Fragment>
          ))}
        </EntryList>
      ) : null}
      <StatusRegion>
        {busy !== null ? t('merchantRequests.working') : null}
        {busy === null && outcome !== null ? t(`merchantRequests.${outcome.kind}`, { email: outcome.email }) : null}
      </StatusRegion>
    </>
  );
}
