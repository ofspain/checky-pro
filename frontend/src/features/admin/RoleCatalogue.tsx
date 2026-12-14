import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import { ActionButton, FocusHolder, Form, StatusRegion, Text, TextField } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isSendableRoleName } from './roleName';

/** T93 D3. The server's limit, counted in UTF-16 units as `.length` counts them (measured: 128 emoji are refused). */
const DESCRIPTION_LIMIT = 255;

type Pending = { roleName: string; description: string };
type Outcome = { kind: 'succeeded' | 'conflict' | 'forbidden' | 'failed'; roleName: string };

/** A function, not a module-scope table: nothing for sign-out to clear or excuse. */
function outcomeKey(kind: Outcome['kind']) {
  if (kind === 'succeeded') return 'admin.createRoleSucceededMessage';
  if (kind === 'conflict') return 'admin.createRoleConflictMessage';
  if (kind === 'forbidden') return 'admin.createRoleForbiddenMessage';
  return 'admin.createRoleFailedMessage';
}

/**
 * T93 - R27: ADMIN creates a role. The catalogue of roles, not the shown account, so its own section with its own
 * guard: it neither blocks nor is blocked by the lookup's actions (frozen D1). A role cannot be undone (no endpoint
 * removes one, measured), so it is confirmed first, and only names T89-T92 can later send are created (D2; the server takes more,
 * FU-T93-1).
 */
export function RoleCatalogue() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [roleName, setRoleName] = useState('');
  const [description, setDescription] = useState('');
  const [nameRefused, setNameRefused] = useState(false);
  const [descriptionRefused, setDescriptionRefused] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const inFlight = useRef(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pending !== null) cancelButton.current?.focus();
  }, [pending]);

  useEffect(() => {
    if (outcome !== null) outcomeRef.current?.focus();
  }, [outcome]);

  /** T93 D2-D4. Trim both, refuse what cannot be sent or kept, snapshot the rest and open the step. */
  function openStep(): void {
    if (inFlight.current) return;
    setOutcome(null);
    const name = roleName.trim();
    const text = description.trim();
    const nameOk = isSendableRoleName(name);
    const descriptionOk = text.length <= DESCRIPTION_LIMIT;
    setNameRefused(!nameOk);
    setDescriptionRefused(!descriptionOk);
    if (!nameOk || !descriptionOk) {
      setPending(null);
      return;
    }
    setPending({ roleName: name, description: text });
  }

  function cancel(): void {
    setPending(null);
    createButton.current?.focus();
  }

  /** T93 D6. One literal streamed call; the 201 body is never read, the snapshot names the role. */
  function confirm(snapshot: Pending): void {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(null);
    setOutcome(null);
    setBusy(true);
    createButton.current?.focus();
    const finish = (kind: Outcome['kind'] | null) => {
      inFlight.current = false;
      setBusy(false);
      if (kind === null) return;
      if (kind === 'succeeded') {
        setRoleName('');
        setDescription('');
      }
      setOutcome({ kind, roleName: snapshot.roleName });
    };
    const body = snapshot.description === ''
      ? { name: snapshot.roleName }
      : { name: snapshot.roleName, description: snapshot.description };
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/admin/roles', { body, parseAs: 'stream' })
      .then(({ response }) => {
        if (response.status === 201) finish('succeeded');
        else if (response.status === 401) finish(null);
        else if (response.status === 409) finish('conflict');
        else if (response.status === 403) finish('forbidden');
        else finish('failed');
      }, () => finish('failed'));
  }

  return (
    <>
      <Text>{t('admin.createRoleIntro')}</Text>
      <Form onSubmit={openStep}>
        <TextField label={t('admin.createRoleNameLabel')} value={roleName} onChange={setRoleName} aria-invalid={nameRefused} />
        <TextField
          label={t('admin.createRoleDescriptionLabel')}
          value={description}
          onChange={setDescription}
          aria-invalid={descriptionRefused}
        />
      </Form>
      <ActionButton ref={createButton} aria-busy={busy} onClick={openStep}>
        {t('admin.createRoleAction')}
      </ActionButton>
      <StatusRegion>
        {nameRefused ? <Text>{t('admin.createRoleNameRefused')}</Text> : null}
        {descriptionRefused ? <Text>{t('admin.createRoleDescriptionRefused')}</Text> : null}
        {busy ? <Text>{t('admin.createRoleSubmitting')}</Text> : null}
        {outcome ? (
          <FocusHolder ref={outcomeRef}>
            <Text>{t(outcomeKey(outcome.kind), { roleName: outcome.roleName })}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
      {pending !== null ? (
        <>
          <Text id="admin-create-role-message">{t('admin.createRoleConfirmMessage', { roleName: pending.roleName })}</Text>
          <ActionButton ref={cancelButton} aria-describedby="admin-create-role-message" onClick={cancel}>
            {t('admin.createRoleCancelAction')}
          </ActionButton>
          <ActionButton aria-describedby="admin-create-role-message" onClick={() => confirm(pending)}>
            {t('admin.createRoleConfirmAction')}
          </ActionButton>
        </>
      ) : null}
    </>
  );
}
