import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import {
  ActionButton, EntryList, FieldList, FieldListItem, FocusHolder, Form, StatusRegion, Text, TextField,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isSendableRoleName } from './roleName';
import { TemplateCatalogue } from './TemplateCatalogue';

/** T93 D3. The server's limit, counted in UTF-16 units as `.length` counts them (measured: 128 emoji are refused). */
const DESCRIPTION_LIMIT = 255;

type Pending = { roleName: string; description: string };
type Outcome = { kind: 'succeeded' | 'conflict' | 'forbidden' | 'failed'; roleName: string };
type Role = { name: string; description: string | null };
type RoleList = { kind: 'loading' } | { kind: 'loaded'; roles: Role[] } | { kind: 'failed' };

/**
 * T94 D2. Valid: an array whose every element has a string name. A description that is not a non-empty string is
 * shown as none (the contract says nullable; measured `null` and `''`).
 */
function readRoles(data: unknown): Role[] | null {
  if (!Array.isArray(data)) return null;
  const roles: Role[] = [];
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { name, description } = item as { name?: unknown; description?: unknown };
    if (typeof name !== 'string') return null;
    roles.push({ name, description: typeof description === 'string' && description !== '' ? description : null });
  }
  // T94 D3. Code-unit order, as T88's Roles row: the server's is creation order, and the contract promises none.
  return roles.sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
}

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
  const [list, setList] = useState<RoleList>({ kind: 'loading' });
  const listGeneration = useRef(0);

  /** T94 D1, D5, D7. Only the newest read lands; a re-read leaves the current list on screen until it does. */
  function loadList(): void {
    listGeneration.current += 1;
    const issued = listGeneration.current;
    void createAuthApi(tabSessionBoundary(navigate))
      .GET('/admin/roles')
      .then(({ data, response }) => {
        if (listGeneration.current !== issued) return;
        const roles = response.status === 200 ? readRoles(data) : null;
        if (roles) setList({ kind: 'loaded', roles });
        else if (response.status !== 401) setList({ kind: 'failed' });
      }, () => {
        if (listGeneration.current === issued) setList({ kind: 'failed' });
      });
  }

  useEffect(() => {
    loadList();
    // Once, on arrival: `loadList` closes over refs and setters only.
  }, []);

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
      // T94 D5. Wherever the role may now exist: after a 201, and after an answer that cannot say.
      if (kind === 'succeeded' || kind === 'failed') loadList();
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
      {list.kind === 'loading' ? <Text>{t('admin.roleListLoading')}</Text> : null}
      {list.kind === 'failed' ? <Text>{t('admin.roleListFailed')}</Text> : null}
      {list.kind === 'loaded' && list.roles.length === 0 ? <Text>{t('admin.roleListEmpty')}</Text> : null}
      {list.kind === 'loaded' && list.roles.length > 0 ? (
        <EntryList label={t('admin.roleListLabel')}>
          {list.roles.map((role) => (
            <FieldList key={role.name}>
              <FieldListItem label={t('admin.roleListNameLabel')}>
                {/* T94 D4. Names are the server's and may carry spaces nothing else would show (FU-T93-1). */}
                {role.name === role.name.trim() ? role.name : t('admin.roleNamePadded', { roleName: role.name })}
              </FieldListItem>
              <FieldListItem label={t('admin.roleListDescriptionLabel')}>
                {role.description ?? t('admin.rolesNone')}
              </FieldListItem>
            </FieldList>
          ))}
        </EntryList>
      ) : null}
      {/* T95 D1. Names only, in the list's order; `null` until there is a list to choose from. */}
      <TemplateCatalogue roleNames={list.kind === 'loaded' ? list.roles.map((role) => role.name) : null} onRolesStale={loadList} />
    </>
  );
}
