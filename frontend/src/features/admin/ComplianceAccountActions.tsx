import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ActionButton, FocusHolder, Form, StatusRegion, Text, TextField } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isValidUuid } from './accountUuid';

/** T86 D2, T87 D2. COMPLIANCE's actions, in display order. */
type ActionName = 'suspend' | 'reinstate' | 'unlock';
const ACTION_ORDER: readonly ActionName[] = ['suspend', 'reinstate', 'unlock'];

type Kind = 'succeeded' | 'notFound' | 'forbidden' | 'conflict' | 'failed';

/** What a confirmed action came to, or a refused entry. Every line names only the ID (T85 D6). */
type Outcome = { action: ActionName; kind: Kind; accountUuid: string } | { kind: 'invalid' };

/**
 * T86 D2, D5. Each action's words: ADMIN's keys, except the 409, which here names no state - COMPLIANCE is told only
 * that the account "could not be … in its current state", never which state that is.
 */
const KEYS = {
  suspend: {
    action: 'admin.suspendAction', confirmMessage: 'admin.suspendConfirmMessage',
    cancel: 'admin.suspendCancelAction', confirm: 'admin.suspendConfirmAction',
    submitting: 'admin.suspendSubmitting', succeeded: 'admin.suspendSucceededMessage',
    notFound: 'admin.suspendNotFoundMessage', forbidden: 'admin.suspendForbiddenMessage',
    conflict: 'admin.suspendConflictMessage', failed: 'admin.suspendFailedMessage',
  },
  reinstate: {
    action: 'admin.reinstateAction', confirmMessage: 'admin.reinstateConfirmMessage',
    cancel: 'admin.reinstateCancelAction', confirm: 'admin.reinstateConfirmAction',
    submitting: 'admin.reinstateSubmitting', succeeded: 'admin.reinstateSucceededMessage',
    notFound: 'admin.reinstateNotFoundMessage', forbidden: 'admin.reinstateForbiddenMessage',
    conflict: 'admin.reinstateConflictMessage', failed: 'admin.reinstateFailedMessage',
  },
  // T87 D3: ADMIN's keys exactly - every line names the OPERATION, true whatever the account's state.
  unlock: {
    action: 'admin.unlockAction', confirmMessage: 'admin.unlockConfirmMessage',
    cancel: 'admin.unlockCancelAction', confirm: 'admin.unlockConfirmAction',
    submitting: 'admin.unlockSubmitting', succeeded: 'admin.unlockSucceededMessage',
    notFound: 'admin.unlockNotFoundMessage', forbidden: 'admin.unlockForbiddenMessage',
    conflict: 'admin.unlockConflictMessage', failed: 'admin.unlockFailedMessage',
  },
} as const satisfies Record<ActionName, Record<string, string>>;

const MESSAGE_ID = 'compliance-action-message';

/**
 * T85-T87 - the COMPLIANCE surface for R27's shared account operations (owner's decision on OQ-T84-4, 2026-12-13).
 *
 * COMPLIANCE may suspend, reinstate and unlock but may not SEE an account: D-033's status view is ADMIN's
 * alone, and the server answers COMPLIANCE's `GET` with 403 (measured). So this form takes an ID; each action asks
 * first, sends, and reports a line naming that ID and nothing else. A 200's body carries the email and the new status
 * (measured); it is NEVER READ here, which is what keeps both off the screen (T85 D6).
 *
 * The form has no submit button (T86 D3): with more than one action, Enter cannot know which was meant. Enter only
 * validates.
 */
export function ComplianceAccountActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [accountUuid, setAccountUuid] = useState('');
  // T85 D5 / T86 D4. The action and ID the step was opened for. Confirm acts on THESE, never on the field.
  const [pending, setPending] = useState<{ action: ActionName; accountUuid: string } | null>(null);
  const [busy, setBusy] = useState<ActionName | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inFlight = useRef(false);
  const actionButtons = useRef<Partial<Record<ActionName, HTMLButtonElement | null>>>({});
  const cancelRef = useRef<HTMLButtonElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  // T79 D3. Focus to CANCEL when a step opens (or is replaced), never to Confirm.
  useEffect(() => {
    if (pending !== null) cancelRef.current?.focus();
  }, [pending]);

  // T80 D3 (T83 D6). Focus to the outcome line whenever one is set.
  useEffect(() => {
    if (outcome !== null) outcomeRef.current?.focus();
  }, [outcome]);

  /**
   * T86 D3. Enter in the field: in flight, nothing; invalid, the line. Valid: an open step and any outcome stay, but a
   * refusal of the entry is withdrawn - it no longer describes what the field holds (Phase 6 deviation from D3).
   */
  function submit(): void {
    if (inFlight.current) return;
    if (!isValidUuid(accountUuid)) {
      setPending(null);
      setOutcome({ kind: 'invalid' });
    } else if (outcome?.kind === 'invalid') {
      setOutcome(null);
    }
  }

  /** T86 D4. While a request is in flight, nothing; otherwise the step for THIS action replaces any open one. */
  function open(action: ActionName): void {
    if (inFlight.current) return;
    setOutcome(null);
    if (!isValidUuid(accountUuid)) {
      setPending(null);
      setOutcome({ kind: 'invalid' });
      return;
    }
    setPending({ action, accountUuid: accountUuid.trim() });
  }

  function cancel(action: ActionName): void {
    setPending(null);
    actionButtons.current[action]?.focus();
  }

  /** T85 D6. Settled on the STATUS alone: the body is never read, so nothing in it can reach the screen. */
  function confirm(action: ActionName, target: string): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(null);
    setOutcome(null);
    setBusy(action);
    actionButtons.current[action]?.focus();
    const finish = (kind: Kind | null) => {
      inFlight.current = false;
      setBusy(null);
      if (kind !== null) setOutcome({ action, kind, accountUuid: target });
    };
    const settle = ({ response }: { response: Response }) => {
      if (response.status === 200) finish('succeeded');
      else if (response.status === 401) finish(null);
      else if (response.status === 404) finish('notFound');
      else if (response.status === 403) finish('forbidden');
      else if (response.status === 409) finish('conflict');
      else finish('failed');
    };
    const client = createAuthApi(tabSessionBoundary(navigate));
    const params = { path: { accountUuid: target } };
    // One literal call per action (T84 D3): the census and T56's per-module pin each see every endpoint.
    if (action === 'suspend') {
      void client.POST('/admin/accounts/{accountUuid}/suspend', { params, parseAs: 'stream' })
        .then(settle, () => finish('failed'));
    } else if (action === 'reinstate') {
      void client.POST('/admin/accounts/{accountUuid}/reinstate', { params, parseAs: 'stream' })
        .then(settle, () => finish('failed'));
    } else {
      void client.POST('/admin/accounts/{accountUuid}/unlock', { params, parseAs: 'stream' })
        .then(settle, () => finish('failed'));
    }
  }

  const line = (shown: Outcome): string => shown.kind === 'invalid'
    ? t('admin.enterAccountId')
    : t(KEYS[shown.action][shown.kind], { accountUuid: shown.accountUuid });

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
      </Form>
      {ACTION_ORDER.map((action) => (
        <ActionButton
          key={action}
          ref={(button) => { actionButtons.current[action] = button; }}
          aria-busy={busy !== null}
          onClick={() => open(action)}
        >
          {t(KEYS[action].action)}
        </ActionButton>
      ))}
      {pending !== null ? (
        <>
          <Text id={MESSAGE_ID}>{t(KEYS[pending.action].confirmMessage, { accountUuid: pending.accountUuid })}</Text>
          <ActionButton ref={cancelRef} aria-describedby={MESSAGE_ID} onClick={() => cancel(pending.action)}>
            {t(KEYS[pending.action].cancel)}
          </ActionButton>
          <ActionButton aria-describedby={MESSAGE_ID} onClick={() => confirm(pending.action, pending.accountUuid)}>
            {t(KEYS[pending.action].confirm)}
          </ActionButton>
        </>
      ) : null}
      <StatusRegion>
        {busy !== null ? <Text>{t(KEYS[busy].submitting)}</Text> : null}
        {outcome ? (
          <FocusHolder ref={outcomeRef}>
            <Text>{line(outcome)}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
    </>
  );
}
