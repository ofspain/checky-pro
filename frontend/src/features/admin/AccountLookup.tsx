import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { components } from '@themistra/api-client';
import { createAuthApi } from '../../api/client';
import {
  ActionButton, FieldList, FieldListItem, FocusHolder, Form, StatusRegion, SubmitButton, Text, TextField, Timestamp,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

type AccountResponse = components['schemas']['AccountResponse'];

type LookupStatus = 'idle' | 'loading' | 'result' | 'outcome';

type Outcome = {
  kind: 'invalid' | 'notFound' | 'forbidden' | 'failed';
  accountUuid: string;
};

/** T83 D6, D8. What a confirmed delete came to. Every kind names the account it was sent for. */
type DeleteOutcome = {
  kind: 'deleted' | 'notFound' | 'forbidden' | 'alreadyDeleted' | 'failed';
  accountUuid: string;
};

const DELETE_MESSAGE_ID = 'admin-delete-message';

/**
 * RFC 4122 UUID: 8-4-4-4-12 hex, version nibble 1-8, variant 8/9/a/b. Case-insensitive.
 * Trimming happens before the test, but the regex itself does not accept whitespace.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/** T83 D5. The delete's 200 body, if it is the account that was deleted; otherwise nothing. */
function sameAccount(body: unknown, target: string): AccountResponse | null {
  if (typeof body !== 'object' || body === null) return null;
  const candidate = body as Partial<AccountResponse>;
  return candidate.accountUuid === target && typeof candidate.status === 'string' ? (body as AccountResponse) : null;
}

/**
 * T82 — adminGetAccount (R27, D-033).
 *
 * An ADMIN looks up any account by UUID. The result is shown as labelled fields; every non-200 outcome is a
 * catalogue line naming the UUID, never a server title/detail. Validation is advisory: the server is the
 * authority, but the screen refuses to send obvious garbage.
 */
export function AccountLookup() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [accountUuid, setAccountUuid] = useState('');
  const [status, setStatus] = useState<LookupStatus>('idle');
  const [account, setAccount] = useState<AccountResponse | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const generation = useRef(0);
  // T83 D3, D9. One confirmation and one delete at a time, for the RENDERED account (D2).
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteOutcome, setDeleteOutcome] = useState<DeleteOutcome | null>(null);
  const deleteInFlight = useRef(false);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const cancelDeleteRef = useRef<HTMLButtonElement>(null);
  const deleteOutcomeRef = useRef<HTMLDivElement>(null);

  // T79 D3. Focus to CANCEL when the step opens, never to Confirm: Enter twice must not delete an account.
  useEffect(() => {
    if (confirmingDelete) cancelDeleteRef.current?.focus();
  }, [confirmingDelete]);

  // T80 D3 (T83 D6). Focus to the outcome line when one is set: after a delete the button that held focus is gone.
  useEffect(() => {
    if (deleteOutcome !== null) deleteOutcomeRef.current?.focus();
  }, [deleteOutcome]);

  const statusWord: Record<string, string> = {
    PENDING_VERIFICATION: t('admin.statusPendingVerification'),
    ACTIVE: t('admin.statusActive'),
    LOCKED: t('admin.statusLocked'),
    SUSPENDED: t('admin.statusSuspended'),
    DELETED: t('admin.statusDeleted'),
  };

  function submit(): void {
    // EVERY submit is a new generation, the invalid one included (T82 phase 4 review, measured): otherwise a
    // lookup still in flight lands after the validation line and renders its result over it.
    generation.current += 1;
    // T83 D4. A lookup supersedes any delete step or outcome; a delete still in flight will find its generation gone.
    setConfirmingDelete(false);
    setDeleteOutcome(null);
    setDeleting(false);
    if (!isValidUuid(accountUuid)) {
      setOutcome({ kind: 'invalid', accountUuid: '' });
      setStatus('outcome');
      setAccount(null);
      return;
    }

    const issued = generation.current;
    const target = accountUuid.trim();
    setStatus('loading');
    setAccount(null);
    setOutcome(null);

    void createAuthApi(tabSessionBoundary(navigate))
      .GET('/admin/accounts/{accountUuid}', { params: { path: { accountUuid: target } } })
      .then(({ data, response }) => {
        if (generation.current !== issued) return;
        if (response.status === 200 && data) {
          setAccount(data as AccountResponse);
          setStatus('result');
        } else if (response.status === 404) {
          setOutcome({ kind: 'notFound', accountUuid: target });
          setStatus('outcome');
        } else if (response.status === 403) {
          setOutcome({ kind: 'forbidden', accountUuid: target });
          setStatus('outcome');
        } else {
          setOutcome({ kind: 'failed', accountUuid: target });
          setStatus('outcome');
        }
      }, () => {
        if (generation.current !== issued) return;
        setOutcome({ kind: 'failed', accountUuid: target });
        setStatus('outcome');
      });
  }

  /** T83 D3. Close, send nothing, and give focus back to the Delete that opened it. */
  function cancelDelete(): void {
    setConfirmingDelete(false);
    deleteButtonRef.current?.focus();
  }

  /**
   * T83 D4, D5. The ONLY place a `DELETE` is sent. Its target is the RENDERED account (D2), never the field.
   *
   * Streamed, and only the 200 is read, with `response.clone().json()` (T75's shape): the 200 is a success whatever
   * its body, because the account WAS deleted. A body that is that same account replaces the shown one; anything
   * else clears the result rather than leave the old status on screen. Every other status clears it too (D8): the
   * shown state may no longer be true. 401 is the session boundary's and renders nothing.
   */
  function confirmDelete(target: string): void {
    if (deleteInFlight.current) return;
    deleteInFlight.current = true;
    generation.current += 1;
    const issued = generation.current;
    setConfirmingDelete(false);
    setDeleteOutcome(null);
    setDeleting(true);
    deleteButtonRef.current?.focus();
    const finish = (kind: DeleteOutcome['kind'] | null, replacement: AccountResponse | null = null) => {
      deleteInFlight.current = false;
      if (generation.current !== issued) return;
      setDeleting(false);
      if (kind === null) return;
      if (replacement) setAccount(replacement);
      else {
        setAccount(null);
        setStatus('idle');
      }
      setDeleteOutcome({ kind, accountUuid: target });
    };
    void createAuthApi(tabSessionBoundary(navigate))
      .DELETE('/admin/accounts/{accountUuid}', { params: { path: { accountUuid: target } }, parseAs: 'stream' })
      .then(async ({ response }) => {
        if (response.status === 200) {
          const body = await response.clone().json().catch(() => undefined) as unknown;
          finish('deleted', sameAccount(body, target));
        } else if (response.status === 401) finish(null);
        else if (response.status === 404) finish('notFound');
        else if (response.status === 403) finish('forbidden');
        else if (response.status === 409) finish('alreadyDeleted');
        else finish('failed');
      }, () => finish('failed'));
  }

  const deleteLine = (outcome: DeleteOutcome): string => {
    const named = { accountUuid: outcome.accountUuid };
    switch (outcome.kind) {
      case 'deleted': return t('admin.deletedMessage', named);
      case 'notFound': return t('admin.deleteNotFoundMessage', named);
      case 'forbidden': return t('admin.deleteForbiddenMessage', named);
      case 'alreadyDeleted': return t('admin.deleteAlreadyDeletedMessage', named);
      default: return t('admin.deleteFailedMessage', named);
    }
  };

  return (
    <>
      <Form onSubmit={submit}>
        <TextField
          label={t('admin.accountUuidLabel')}
          value={accountUuid}
          onChange={setAccountUuid}
          aria-invalid={outcome?.kind === 'invalid'}
        />
        <SubmitButton>{status === 'loading' ? t('admin.lookupSubmitting') : t('admin.lookupAction')}</SubmitButton>
      </Form>
      <StatusRegion>
        {status === 'loading' ? <Text>{t('admin.lookupSubmitting')}</Text> : null}
        {/* L11 (T82 phase 4 review): the result renders outside this region, so without this line a screen
            reader hears "Looking up…" and then nothing. It names the account the fields below describe. */}
        {status === 'result' && account
          ? <Text>{t('admin.accountFoundMessage', { accountUuid: account.accountUuid })}</Text>
          : null}
        {outcome?.kind === 'invalid' ? <Text>{t('admin.enterAccountId')}</Text> : null}
        {outcome?.kind === 'notFound' ? <Text>{t('admin.accountNotFoundMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
        {outcome?.kind === 'forbidden' ? <Text>{t('admin.accountForbiddenMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
        {outcome?.kind === 'failed' ? <Text>{t('admin.accountLookupFailedMessage', { accountUuid: outcome.accountUuid })}</Text> : null}
        {deleting ? <Text>{t('admin.deleteSubmitting')}</Text> : null}
        {/* T83 D6. In the region that exists from first render, so it is announced; in a holder, so focus has somewhere
            to go when the Delete that held it disappears. */}
        {deleteOutcome ? (
          <FocusHolder ref={deleteOutcomeRef}>
            <Text>{deleteLine(deleteOutcome)}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
      {status === 'result' && account ? (
        <FieldList>
          <FieldListItem label={t('admin.accountUuidLabel')}>{account.accountUuid}</FieldListItem>
          <FieldListItem label={t('admin.emailLabel')}>{account.email}</FieldListItem>
          <FieldListItem label={t('admin.emailVerifiedLabel')}>
            {account.emailVerified ? t('admin.emailVerified') : t('admin.emailNotVerified')}
          </FieldListItem>
          <FieldListItem label={t('admin.statusLabel')}>
            {statusWord[account.status] ?? t('admin.statusUnknown')}
          </FieldListItem>
          <FieldListItem label={t('admin.createdAtLabel')}>
            <Timestamp value={account.createdAt} locale={i18n.language} />
          </FieldListItem>
        </FieldList>
      ) : null}
      {/* T83 D1. Only on a shown account that can still be deleted. */}
      {status === 'result' && account && account.status !== 'DELETED' ? (
        <>
          <ActionButton
            ref={deleteButtonRef}
            aria-busy={deleting}
            onClick={() => {
              if (deleteInFlight.current) return;
              setDeleteOutcome(null);
              setConfirmingDelete(true);
            }}
          >
            {t('admin.deleteAction')}
          </ActionButton>
          {confirmingDelete ? (
            <>
              <Text id={DELETE_MESSAGE_ID}>{t('admin.deleteConfirmMessage', { accountUuid: account.accountUuid })}</Text>
              <ActionButton ref={cancelDeleteRef} aria-describedby={DELETE_MESSAGE_ID} onClick={cancelDelete}>
                {t('admin.deleteCancelAction')}
              </ActionButton>
              <ActionButton aria-describedby={DELETE_MESSAGE_ID} onClick={() => confirmDelete(account.accountUuid)}>
                {t('admin.deleteConfirmAction')}
              </ActionButton>
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
