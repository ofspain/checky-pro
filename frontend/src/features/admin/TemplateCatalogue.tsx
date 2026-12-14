import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import {
  ActionButton, Checkbox, EntryList, FocusHolder, Form, StatusRegion, Text, TextField,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isSendableRoleName } from './roleName';

/** T95 D4. The server's limit, counted in UTF-16 units as `.length` counts them (T93 D3). */
const DESCRIPTION_LIMIT = 255;

type Pending = { templateName: string; description: string; roleNames: string[] };
type Outcome = { kind: 'succeeded' | 'conflict' | 'notFound' | 'forbidden' | 'failed'; templateName: string };

/** A function, not a module-scope table: nothing for sign-out to clear or excuse. */
function outcomeKey(kind: Outcome['kind']) {
  if (kind === 'succeeded') return 'admin.createTemplateSucceededMessage';
  if (kind === 'conflict') return 'admin.createTemplateConflictMessage';
  if (kind === 'notFound') return 'admin.createTemplateNotFoundMessage';
  if (kind === 'forbidden') return 'admin.createTemplateForbiddenMessage';
  return 'admin.createTemplateFailedMessage';
}

/**
 * T95 - R27: ADMIN creates a role template from roles that exist. The roles are chosen, never typed: a typed name
 * 404s on case, padding or a typo (all measured), and every name offered here is one the server just listed (D2).
 * A template cannot be changed or removed (no endpoint does either), so it is confirmed first.
 *
 * `roleNames` is the parent's loaded list in its order, or `null` while it is loading or could not be read (D1, D3).
 */
export function TemplateCatalogue({ roleNames, onRolesStale }: {
  roleNames: string[] | null;
  onRolesStale: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [templateName, setTemplateName] = useState('');
  const [description, setDescription] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const [nameRefused, setNameRefused] = useState(false);
  const [descriptionRefused, setDescriptionRefused] = useState(false);
  const [rolesRefused, setRolesRefused] = useState(false);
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

  function toggle(name: string, on: boolean): void {
    setChecked((current) => (on ? [...current, name] : current.filter((each) => each !== name)));
  }

  /** D4, D5. Trim, refuse what cannot be sent, and snapshot the checked roles the list still holds, sorted. */
  function openStep(): void {
    if (inFlight.current) return;
    setOutcome(null);
    const name = templateName.trim();
    const text = description.trim();
    const chosen = (roleNames ?? []).filter((each) => checked.includes(each));
    chosen.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
    const nameOk = isSendableRoleName(name);
    const descriptionOk = text.length <= DESCRIPTION_LIMIT;
    const rolesOk = chosen.length > 0;
    setNameRefused(!nameOk);
    setDescriptionRefused(!descriptionOk);
    setRolesRefused(!rolesOk);
    if (!nameOk || !descriptionOk || !rolesOk) {
      setPending(null);
      return;
    }
    setPending({ templateName: name, description: text, roleNames: chosen });
  }

  function cancel(): void {
    setPending(null);
    createButton.current?.focus();
  }

  /** D6. One literal streamed call; the 201 body is never read, the snapshot names the template. */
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
        setTemplateName('');
        setDescription('');
        setChecked([]);
      }
      setOutcome({ kind, templateName: snapshot.templateName });
      // D6. The list and the server disagree about a role: read it again. A template changes no role otherwise.
      if (kind === 'notFound') onRolesStale();
    };
    const body = snapshot.description === ''
      ? { name: snapshot.templateName, roleNames: snapshot.roleNames }
      : { name: snapshot.templateName, description: snapshot.description, roleNames: snapshot.roleNames };
    void createAuthApi(tabSessionBoundary(navigate))
      .POST('/admin/role-templates', { body, parseAs: 'stream' })
      .then(({ response }) => {
        if (response.status === 201) finish('succeeded');
        else if (response.status === 401) finish(null);
        else if (response.status === 409) finish('conflict');
        else if (response.status === 404) finish('notFound');
        else if (response.status === 403) finish('forbidden');
        else finish('failed');
      }, () => finish('failed'));
  }

  return (
    <>
      <Text>{t('admin.createTemplateIntro')}</Text>
      <Form onSubmit={openStep}>
        <TextField
          label={t('admin.createTemplateNameLabel')}
          value={templateName}
          onChange={setTemplateName}
          aria-invalid={nameRefused}
        />
        <TextField
          label={t('admin.createTemplateDescriptionLabel')}
          value={description}
          onChange={setDescription}
          aria-invalid={descriptionRefused}
        />
      </Form>
      {roleNames === null ? <Text>{t('admin.createTemplateRolesWaiting')}</Text> : null}
      {roleNames !== null && roleNames.length === 0 ? <Text>{t('admin.createTemplateRolesNone')}</Text> : null}
      {roleNames !== null && roleNames.length > 0 ? (
        <>
          <Text>{t('admin.createTemplateRolesIntro')}</Text>
          {roleNames.map((name) => (
            <Checkbox
              key={name}
              label={name === name.trim() ? name : t('admin.roleNamePadded', { roleName: name })}
              checked={checked.includes(name)}
              onChange={(on) => toggle(name, on)}
            />
          ))}
        </>
      ) : null}
      <ActionButton ref={createButton} aria-busy={busy} onClick={openStep}>
        {t('admin.createTemplateAction')}
      </ActionButton>
      <StatusRegion>
        {nameRefused ? <Text>{t('admin.createTemplateNameRefused')}</Text> : null}
        {descriptionRefused ? <Text>{t('admin.createTemplateDescriptionRefused')}</Text> : null}
        {rolesRefused ? <Text>{t('admin.createTemplateRolesRefused')}</Text> : null}
        {busy ? <Text>{t('admin.createTemplateSubmitting')}</Text> : null}
        {outcome ? (
          <FocusHolder ref={outcomeRef}>
            <Text>{t(outcomeKey(outcome.kind), { templateName: outcome.templateName })}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
      {pending !== null ? (
        <>
          <Text id="admin-create-template-message">
            {t('admin.createTemplateConfirmMessage', { templateName: pending.templateName })}
          </Text>
          <EntryList label={t('admin.createTemplateRolesListLabel')}>
            {pending.roleNames.map((name) => (
              <Text key={name}>{name === name.trim() ? name : t('admin.roleNamePadded', { roleName: name })}</Text>
            ))}
          </EntryList>
          <ActionButton ref={cancelButton} aria-describedby="admin-create-template-message" onClick={cancel}>
            {t('admin.createTemplateCancelAction')}
          </ActionButton>
          <ActionButton aria-describedby="admin-create-template-message" onClick={() => confirm(pending)}>
            {t('admin.createTemplateConfirmAction')}
          </ActionButton>
        </>
      ) : null}
    </>
  );
}
