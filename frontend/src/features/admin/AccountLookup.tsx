import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { components } from '@themistra/api-client';
import { createAuthApi } from '../../api/client';
import { Form, FieldList, FieldListItem, StatusRegion, SubmitButton, Text, TextField, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';

type AccountResponse = components['schemas']['AccountResponse'];

type LookupStatus = 'idle' | 'loading' | 'result' | 'outcome';

type Outcome = {
  kind: 'invalid' | 'notFound' | 'forbidden' | 'failed';
  accountUuid: string;
};

/**
 * RFC 4122 UUID: 8-4-4-4-12 hex, version nibble 1-8, variant 8/9/a/b. Case-insensitive.
 * Trimming happens before the test, but the regex itself does not accept whitespace.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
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
    </>
  );
}
