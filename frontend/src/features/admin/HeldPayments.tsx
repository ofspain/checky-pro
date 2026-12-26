import { Fragment, useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { paymentsComponents } from '@themistra/api-client';
import { createPaymentsApi } from '../../api/client';
import { ActionButton, EntryList, Form, StatusRegion, SubmitButton, Text, TextField, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

type Hold = paymentsComponents['schemas']['HeldPaymentResponse'];
type Decision = paymentsComponents['schemas']['HoldDecisionResponse'];
type List = { kind: 'loading' } | { kind: 'failed' } | { kind: 'loaded'; holds: Hold[] };
type Outcome =
  | { kind: 'released' | 'closed' | 'gone' | 'wrongAction' | 'unavailable' | 'failed' | 'needsReason'; txHash: string }
  | { kind: 'stillHeld'; txHash: string; key: StillHeldKey | null };

/** Why a chain check left a reorg hold in place. A re-screen has one answer only, so it is keyed by the decision
 * (RESCREENED) instead: its server value would read, to the account-state scans, as an account-state word. */
const STILL_HELD_KEYS = {
  NOT_FOUND: 'heldPayments.becauseNotFound',
  FACTS_HELD: 'heldPayments.becauseFactsHeld',
  NOT_FINAL: 'heldPayments.becauseNotFinal',
  FACTS_DIFFER: 'heldPayments.becauseFactsDiffer',
  UNKNOWN_TOKEN: 'heldPayments.becauseUnknownToken',
} as const;

type StillHeldKey = (typeof STILL_HELD_KEYS)[keyof typeof STILL_HELD_KEYS] | 'heldPayments.becauseScreening';

function stillHeldKey(data: Decision): StillHeldKey | null {
  if (data.decision === 'RESCREENED') return 'heldPayments.becauseScreening';
  const because = data.stillHeldBecause;
  return because !== null && because !== undefined && because in STILL_HELD_KEYS
    ? STILL_HELD_KEYS[because as keyof typeof STILL_HELD_KEYS] : null;
}

/**
 * Held payments (2026-12-26, owner). COMPLIANCE decides; ADMIN sees the queue and no controls. A screening hold is
 * re-screened (crypto attests again: signed releases it with its receipt, blocked keeps it) or closed for good with a
 * reason. A reorg hold is checked on the chain again (final and matching releases it) or closed for good. There is
 * no override: the server makes every release decision, this screen only asks for one.
 */
export function HeldPayments({ canDecide }: { canDecide: boolean }): ReactElement {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [list, setList] = useState<List>({ kind: 'loading' });
  const [busy, setBusy] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [closing, setClosing] = useState<Hold | null>(null);
  const [reason, setReason] = useState('');
  const inFlight = useRef(false);

  const load = useCallback(() => {
    void createPaymentsApi(tabSessionBoundary(navigate)).GET('/api/v1/holds').then(({ data, response }) => {
      if (response.status === 200 && data) setList({ kind: 'loaded', holds: data });
      else if (response.status !== 401) setList({ kind: 'failed' });
    }, () => setList({ kind: 'failed' }));
  }, [navigate]);

  useEffect(() => {
    load();
  }, [load]);

  function begin(hold: Hold): boolean {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(hold.paymentUuid);
    setOutcome(null);
    return true;
  }

  function settle(hold: Hold, status: number, data: Decision | undefined): void {
    inFlight.current = false;
    setBusy(null);
    if (status === 401) return;
    const txHash = hold.txHash;
    if (status === 200 && data) {
      if (data.result === 'STILL_HELD') {
        setOutcome({ kind: 'stillHeld', txHash, key: stillHeldKey(data) });
      } else {
        setOutcome({ kind: data.result === 'CLOSED' ? 'closed' : 'released', txHash });
        setClosing(null);
        setReason('');
        load();
      }
      return;
    }
    const kind = status === 404 ? 'gone' : status === 409 ? 'wrongAction' : status === 503 ? 'unavailable' : 'failed';
    setOutcome({ kind, txHash });
    if (kind === 'gone') load();
  }

  function failed(hold: Hold): void {
    inFlight.current = false;
    setBusy(null);
    setOutcome({ kind: 'failed', txHash: hold.txHash });
  }

  function recheck(hold: Hold): void {
    if (!begin(hold)) return;
    const params = { path: { paymentUuid: hold.paymentUuid } };
    const client = createPaymentsApi(tabSessionBoundary(navigate));
    if (hold.cause === 'SCREENING') {
      void client.POST('/api/v1/holds/{paymentUuid}/rescreen', { params }).then(({ data, response }) =>
        settle(hold, response.status, data), () => failed(hold));
    } else {
      void client.POST('/api/v1/holds/{paymentUuid}/reverify', { params }).then(({ data, response }) =>
        settle(hold, response.status, data), () => failed(hold));
    }
  }

  function close(): void {
    const hold = closing;
    if (hold === null) return;
    if (reason.trim() === '') {
      setOutcome({ kind: 'needsReason', txHash: hold.txHash });
      return;
    }
    if (!begin(hold)) return;
    void createPaymentsApi(tabSessionBoundary(navigate)).POST('/api/v1/holds/{paymentUuid}/confirm', {
      params: { path: { paymentUuid: hold.paymentUuid } },
      body: { reason: reason.trim() },
    }).then(({ data, response }) => settle(hold, response.status, data), () => failed(hold));
  }

  const line = (shown: Outcome): string => shown.kind === 'stillHeld'
    ? [t('heldPayments.stillHeld', { txHash: shown.txHash }), shown.key === null ? '' : t(shown.key)].join(' ').trim()
    : t(`heldPayments.${shown.kind}`, { txHash: shown.txHash });

  return (
    <>
      <Text>{t(canDecide ? 'heldPayments.intro' : 'heldPayments.introReadOnly')}</Text>
      {list.kind === 'loading' ? <Text>{t('heldPayments.loading')}</Text> : null}
      {list.kind === 'failed' ? <Text>{t('heldPayments.loadFailed')}</Text> : null}
      {list.kind === 'loaded' && list.holds.length === 0 ? <Text>{t('heldPayments.empty')}</Text> : null}
      {list.kind === 'loaded' && list.holds.length > 0 ? (
        <EntryList label={t('heldPayments.listLabel')}>
          {list.holds.map((hold) => (
            <Fragment key={hold.paymentUuid}>
              <Text>
                {t(hold.cause === 'SCREENING' ? 'heldPayments.screeningEntry' : 'heldPayments.reorgEntry', {
                  txHash: hold.txHash, chain: hold.chain, amount: hold.amount,
                })}{' '}
                <Timestamp value={hold.heldAt} locale={i18n.language} />
              </Text>
              {hold.reason ? <Text>{t('heldPayments.reason', { reason: hold.reason })}</Text> : null}
              {canDecide ? (
                <>
                  <ActionButton aria-busy={busy === hold.paymentUuid} onClick={() => recheck(hold)}>
                    {t(hold.cause === 'SCREENING' ? 'heldPayments.rescreenAction' : 'heldPayments.reverifyAction',
                      { txHash: hold.txHash })}
                  </ActionButton>
                  <ActionButton aria-busy={busy === hold.paymentUuid} onClick={() => { setClosing(hold); setReason(''); }}>
                    {t('heldPayments.closeAction', { txHash: hold.txHash })}
                  </ActionButton>
                </>
              ) : null}
            </Fragment>
          ))}
        </EntryList>
      ) : null}
      {canDecide && closing !== null ? (
        <Form onSubmit={close}>
          <TextField
            label={t('heldPayments.reasonLabel', { txHash: closing.txHash })}
            value={reason}
            onChange={setReason}
            aria-invalid={outcome?.kind === 'needsReason'}
          />
          <SubmitButton aria-busy={busy === closing.paymentUuid}>{t('heldPayments.closeSubmit')}</SubmitButton>
          <ActionButton onClick={() => { setClosing(null); setReason(''); }}>{t('heldPayments.closeCancel')}</ActionButton>
        </Form>
      ) : null}
      <StatusRegion>
        {busy !== null ? t('heldPayments.working') : null}
        {busy === null && outcome !== null ? line(outcome) : null}
      </StatusRegion>
    </>
  );
}
