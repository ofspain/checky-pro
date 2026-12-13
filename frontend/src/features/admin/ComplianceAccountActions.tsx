import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ActionButton, FocusHolder, Form, StatusRegion, SubmitButton, Text, TextField } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isValidUuid } from './accountUuid';

/** What a confirmed action came to, or a refused entry. Every line names only the ID (T85 D6). */
type Outcome = {
  kind: 'invalid' | 'succeeded' | 'notFound' | 'forbidden' | 'conflict' | 'failed';
  accountUuid: string;
};

const MESSAGE_ID = 'compliance-suspend-message';

/**
 * T85 - the COMPLIANCE surface for R27's shared account operations (owner's decision on OQ-T84-4, 2026-12-13).
 *
 * COMPLIANCE may suspend (and, from T86-T87, reinstate and unlock) but may not SEE an account: D-033's status view is
 * ADMIN's alone, and the server answers COMPLIANCE's `GET` with 403 (measured). So this form takes an ID, asks
 * first, sends, and reports a line naming that ID and nothing else. The 200's body carries the email and the new
 * status (measured); it is NEVER READ here, which is what keeps both off the screen (frozen D6).
 */
export function ComplianceAccountActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [accountUuid, setAccountUuid] = useState('');
  // D5. The ID the step was opened for. Confirm acts on THIS, never on whatever the field says by then.
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inFlight = useRef(false);
  const actionRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  // T79 D3. Focus to CANCEL when the step opens, never to Confirm.
  useEffect(() => {
    if (pending !== null) cancelRef.current?.focus();
  }, [pending]);

  // T80 D3 (T83 D6). Focus to the outcome line whenever one is set.
  useEffect(() => {
    if (outcome !== null) outcomeRef.current?.focus();
  }, [outcome]);

  /** D5. While a request is in flight the form does NOTHING: no new step, and no line its late reply could cover. */
  function submit(): void {
    if (inFlight.current) return;
    setOutcome(null);
    if (!isValidUuid(accountUuid)) {
      setPending(null);
      setOutcome({ kind: 'invalid', accountUuid: '' });
      return;
    }
    setPending(accountUuid.trim());
  }

  function cancel(): void {
    setPending(null);
    actionRef.current?.focus();
  }

  /** D6. Settled on the STATUS alone: the body is never read, so nothing in it can reach the screen. */
  function confirm(target: string): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(null);
    setOutcome(null);
    setBusy(true);
    actionRef.current?.focus();
    const finish = (kind: Outcome['kind'] | null) => {
      inFlight.current = false;
      setBusy(false);
      if (kind !== null) setOutcome({ kind, accountUuid: target });
    };
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/admin/accounts/{accountUuid}/suspend', { params: { path: { accountUuid: target } }, parseAs: 'stream' })
      .then(({ response }) => {
        if (response.status === 200) finish('succeeded');
        else if (response.status === 401) finish(null);
        else if (response.status === 404) finish('notFound');
        else if (response.status === 403) finish('forbidden');
        else if (response.status === 409) finish('conflict');
        else finish('failed');
      }, () => finish('failed'));
  }

  const line = (shown: Outcome): string => {
    const named = { accountUuid: shown.accountUuid };
    switch (shown.kind) {
      case 'invalid': return t('admin.enterAccountId');
      case 'succeeded': return t('admin.suspendSucceededMessage', named);
      case 'notFound': return t('admin.suspendNotFoundMessage', named);
      case 'forbidden': return t('admin.suspendForbiddenMessage', named);
      case 'conflict': return t('admin.suspendConflictMessage', named);
      default: return t('admin.suspendFailedMessage', named);
    }
  };

  return (
    <>
      <Text>{t('admin.complianceExplanation')}</Text>
      <Form onSubmit={submit}>
        <TextField
          label={t('admin.complianceIdLabel')}
          value={accountUuid}
          onChange={setAccountUuid}
          aria-invalid={outcome?.kind === 'invalid'}
        />
        <SubmitButton ref={actionRef} aria-busy={busy}>{t('admin.suspendAction')}</SubmitButton>
      </Form>
      {pending !== null ? (
        <>
          <Text id={MESSAGE_ID}>{t('admin.suspendConfirmMessage', { accountUuid: pending })}</Text>
          <ActionButton ref={cancelRef} aria-describedby={MESSAGE_ID} onClick={cancel}>
            {t('admin.suspendCancelAction')}
          </ActionButton>
          <ActionButton aria-describedby={MESSAGE_ID} onClick={() => confirm(pending)}>
            {t('admin.suspendConfirmAction')}
          </ActionButton>
        </>
      ) : null}
      <StatusRegion>
        {busy ? <Text>{t('admin.suspendSubmitting')}</Text> : null}
        {outcome ? (
          <FocusHolder ref={outcomeRef}>
            <Text>{line(outcome)}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
    </>
  );
}
