import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { components } from '@themistra/api-client';
import { createAuthApi } from '../../api/client';
import {
  ActionButton, FieldList, FieldListItem, FocusHolder, Form, StatusRegion, SubmitButton, Text, TextField, Timestamp,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isValidUuid } from './accountUuid';
import { isSendableRoleName } from './roleName';

type AccountResponse = components['schemas']['AccountResponse'];

type LookupStatus = 'idle' | 'loading' | 'result' | 'outcome';

type Outcome = {
  kind: 'invalid' | 'notFound' | 'forbidden' | 'failed';
  accountUuid: string;
};

/**
 * T84 D1 (generalising T83). The actions an ADMIN can take on the SHOWN account. Each is offered only where the
 * server would accept it (D2), asks first (T79's step), and reports every outcome as one line (T83 D6, D8).
 */
/** T88 D3. The shown account's effective roles: on their way, read, or not readable. */
type RolesState = { kind: 'loading' } | { kind: 'loaded'; names: string[] } | { kind: 'failed' };

type ActionName =
  | 'activate' | 'reinstate' | 'unlock' | 'suspend' | 'delete'
  | 'assignRole' | 'removeRole' | 'assignRoleTemplate' | 'removeRoleTemplate';

/** T89-T92. The actions on the account's ROLES: a 204, the shown account kept, the Roles row re-read. */
type RoleAction = 'assignRole' | 'removeRole' | 'assignRoleTemplate' | 'removeRoleTemplate';
function isRoleAction(name: ActionName): name is RoleAction {
  return name === 'assignRole' || name === 'removeRole' || name === 'assignRoleTemplate' || name === 'removeRoleTemplate';
}

/** What a confirmed action came to. Every kind names the account it was sent for. */
type ActionOutcome = {
  action: ActionName;
  kind: 'succeeded' | 'notFound' | 'forbidden' | 'conflict' | 'failed';
  accountUuid: string;
  /** T89 D2. The role name snapshotted at Assign; empty for every other action. */
  roleName: string;
};

/** T84 D2. Display order (the routine action before the terminal one) and availability, by the shown status. */
const ACTION_ORDER: readonly ActionName[] = ['activate', 'reinstate', 'unlock', 'suspend', 'delete'];
const OFFERED: Record<ActionName, (account: AccountResponse) => boolean> = {
  activate: (shown) => shown.status === 'PENDING_VERIFICATION',
  // T86 D1: `Account.reinstate()` requires SUSPENDED (every other state 409s, measured).
  reinstate: (shown) => shown.status === 'SUSPENDED',
  // T87 D1: the only state unlock changes. The server answers 200 in EVERY state (measured), changing nothing else.
  unlock: (shown) => shown.status === 'LOCKED',
  // T85 D2: the server's own rule (`Account.suspend()` refuses these two), written so T28's gate scan sees it.
  suspend: (shown) => shown.status !== 'SUSPENDED' && shown.status !== 'DELETED',
  delete: (shown) => shown.status !== 'DELETED',
  // T89 D1 (OQ-T89-3). The server accepts a role for a DELETED account (measured); this screen never offers it.
  assignRole: (shown) => shown.status !== 'DELETED',
  // T90 D1. Beside Assign, on the same field, so offered wherever it is.
  removeRole: (shown) => shown.status !== 'DELETED',
  // T91 D1 (OQ-T89-3 widened). The server grants a template to a DELETED account too (measured); not offered here.
  assignRoleTemplate: (shown) => shown.status !== 'DELETED',
  // T92 D1. Its own gate, though it agrees with Assign template's today (T90's Phase 7 lesson).
  removeRoleTemplate: (shown) => shown.status !== 'DELETED',
};

/** T84 D4. Each action's words. Delete's are exactly T83's ten keys. */
const KEYS = {
  activate: {
    action: 'admin.activateAction', confirmMessage: 'admin.activateConfirmMessage',
    cancel: 'admin.activateCancelAction', confirm: 'admin.activateConfirmAction',
    submitting: 'admin.activateSubmitting', succeeded: 'admin.activatedMessage',
    notFound: 'admin.activateNotFoundMessage', forbidden: 'admin.activateForbiddenMessage',
    conflict: 'admin.activateNoLongerPendingMessage', failed: 'admin.activateFailedMessage',
  },
  // T86 D6: shared with the COMPLIANCE form except the 409, which there names no state (`reinstateConflictMessage`).
  reinstate: {
    action: 'admin.reinstateAction', confirmMessage: 'admin.reinstateConfirmMessage',
    cancel: 'admin.reinstateCancelAction', confirm: 'admin.reinstateConfirmAction',
    submitting: 'admin.reinstateSubmitting', succeeded: 'admin.reinstateSucceededMessage',
    notFound: 'admin.reinstateNotFoundMessage', forbidden: 'admin.reinstateForbiddenMessage',
    conflict: 'admin.reinstateAlreadyLiftedMessage', failed: 'admin.reinstateFailedMessage',
  },
  // T87 D3: shared with the COMPLIANCE form. Every line names the OPERATION, true whatever the account's state.
  unlock: {
    action: 'admin.unlockAction', confirmMessage: 'admin.unlockConfirmMessage',
    cancel: 'admin.unlockCancelAction', confirm: 'admin.unlockConfirmAction',
    submitting: 'admin.unlockSubmitting', succeeded: 'admin.unlockSucceededMessage',
    notFound: 'admin.unlockNotFoundMessage', forbidden: 'admin.unlockForbiddenMessage',
    conflict: 'admin.unlockConflictMessage', failed: 'admin.unlockFailedMessage',
  },
  // T85 D4: shared with the COMPLIANCE form; no key NAME carries a state word (T28's source scan).
  suspend: {
    action: 'admin.suspendAction', confirmMessage: 'admin.suspendConfirmMessage',
    cancel: 'admin.suspendCancelAction', confirm: 'admin.suspendConfirmAction',
    submitting: 'admin.suspendSubmitting', succeeded: 'admin.suspendSucceededMessage',
    notFound: 'admin.suspendNotFoundMessage', forbidden: 'admin.suspendForbiddenMessage',
    conflict: 'admin.suspendConflictMessage', failed: 'admin.suspendFailedMessage',
  },
  delete: {
    action: 'admin.deleteAction', confirmMessage: 'admin.deleteConfirmMessage',
    cancel: 'admin.deleteCancelAction', confirm: 'admin.deleteConfirmAction',
    submitting: 'admin.deleteSubmitting', succeeded: 'admin.deletedMessage',
    notFound: 'admin.deleteNotFoundMessage', forbidden: 'admin.deleteForbiddenMessage',
    conflict: 'admin.deleteAlreadyDeletedMessage', failed: 'admin.deleteFailedMessage',
  },
  // T89 D5. True under idempotence: a 204 does not say whether the role was already held (measured).
  assignRole: {
    action: 'admin.assignRoleAction', confirmMessage: 'admin.assignRoleConfirmMessage',
    cancel: 'admin.assignRoleCancelAction', confirm: 'admin.assignRoleConfirmAction',
    submitting: 'admin.assignRoleSubmitting', succeeded: 'admin.assignRoleSucceededMessage',
    notFound: 'admin.assignRoleNotFoundMessage', forbidden: 'admin.assignRoleForbiddenMessage',
    conflict: 'admin.assignRoleConflictMessage', failed: 'admin.assignRoleFailedMessage',
  },
  // T90 D4. Only a DIRECT role is removed: a template-held one stays after the same 204 (measured), so every line
  // says "directly". No 409 was ever measured; it reads as the failed line.
  removeRole: {
    action: 'admin.removeRoleAction', confirmMessage: 'admin.removeRoleConfirmMessage',
    cancel: 'admin.removeRoleCancelAction', confirm: 'admin.removeRoleConfirmAction',
    submitting: 'admin.removeRoleSubmitting', succeeded: 'admin.removeRoleSucceededMessage',
    notFound: 'admin.removeRoleNotFoundMessage', forbidden: 'admin.removeRoleForbiddenMessage',
    conflict: 'admin.removeRoleFailedMessage', failed: 'admin.removeRoleFailedMessage',
  },
  // T91 D4. Idempotent 204 (measured); the 409 is ATOMIC (measured: none of the template's roles granted).
  assignRoleTemplate: {
    action: 'admin.assignTemplateAction', confirmMessage: 'admin.assignTemplateConfirmMessage',
    cancel: 'admin.assignTemplateCancelAction', confirm: 'admin.assignTemplateConfirmAction',
    submitting: 'admin.assignTemplateSubmitting', succeeded: 'admin.assignTemplateSucceededMessage',
    notFound: 'admin.assignTemplateNotFoundMessage', forbidden: 'admin.assignTemplateForbiddenMessage',
    conflict: 'admin.assignTemplateConflictMessage', failed: 'admin.assignTemplateFailedMessage',
  },
  // T92 D4. A role also held directly or through another template survives the 204 (measured); no 409 was ever
  // measured, so it reads as the failed line.
  removeRoleTemplate: {
    action: 'admin.removeTemplateAction', confirmMessage: 'admin.removeTemplateConfirmMessage',
    cancel: 'admin.removeTemplateCancelAction', confirm: 'admin.removeTemplateConfirmAction',
    submitting: 'admin.removeTemplateSubmitting', succeeded: 'admin.removeTemplateSucceededMessage',
    notFound: 'admin.removeTemplateNotFoundMessage', forbidden: 'admin.removeTemplateForbiddenMessage',
    conflict: 'admin.removeTemplateFailedMessage', failed: 'admin.removeTemplateFailedMessage',
  },
} as const satisfies Record<ActionName, Record<string, string>>;

const MESSAGE_ID: Record<ActionName, string> = {
  activate: 'admin-activate-message', reinstate: 'admin-reinstate-message', unlock: 'admin-unlock-message',
  suspend: 'admin-suspend-message',
  delete: 'admin-delete-message',
  assignRole: 'admin-assign-role-message',
  removeRole: 'admin-remove-role-message',
  assignRoleTemplate: 'admin-assign-template-message',
  removeRoleTemplate: 'admin-remove-template-message',
};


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
  // T88 D2. The roles of the SHOWN account, and their own counter: bumped by every lookup, never by an action. No
  // action changes roles (measured), so a confirmed action must not orphan a roles reply still on its way.
  const [roles, setRoles] = useState<RolesState | null>(null);
  const rolesGeneration = useRef(0);
  // T83 D3, D9; T84 D1, D5. One confirmation and one action at a time, for the RENDERED account (T83 D2). The REF
  // is the guard (synchronous); `busyAction` only renders it. Only the request that set the ref clears it, and
  // `submit()` never does: clearing it there let a superseded request release the guard of a newer one (T84 §0).
  const [confirmingAction, setConfirmingAction] = useState<ActionName | null>(null);
  const [busyAction, setBusyAction] = useState<ActionName | null>(null);
  const [actionOutcome, setActionOutcome] = useState<ActionOutcome | null>(null);
  const actionInFlight = useRef<ActionName | null>(null);
  const actionButtons = useRef<Partial<Record<ActionName, HTMLButtonElement | null>>>({});
  const cancelActionRef = useRef<HTMLButtonElement>(null);
  const actionOutcomeRef = useRef<HTMLDivElement>(null);
  // T89 D2, D3. The field, the name snapshotted when Assign opened the step, and the local refusal.
  const [roleName, setRoleName] = useState('');
  const [pendingRoleName, setPendingRoleName] = useState('');
  const [roleNameRefused, setRoleNameRefused] = useState(false);
  // T91 D1-D3. The template field: a different namespace, so its own field, flag and line.
  const [templateName, setTemplateName] = useState('');
  const [templateNameRefused, setTemplateNameRefused] = useState(false);

  // T79 D3. Focus to CANCEL when a step opens, never to Confirm: Enter twice must not act on an account.
  useEffect(() => {
    if (confirmingAction !== null) cancelActionRef.current?.focus();
  }, [confirmingAction]);

  // T80 D3 (T83 D6). Focus to the outcome line when one is set: after an action the button that held focus may be gone.
  useEffect(() => {
    if (actionOutcome !== null) actionOutcomeRef.current?.focus();
  }, [actionOutcome]);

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
    rolesGeneration.current += 1;
    setRoles(null);
    // T89 D7. A name typed for one account must not wait beside the next.
    setRoleName('');
    setRoleNameRefused(false);
    setTemplateName('');
    setTemplateNameRefused(false);
    // T83 D4. A lookup supersedes any step or outcome; an action still in flight will find its generation gone.
    setConfirmingAction(null);
    setActionOutcome(null);
    setBusyAction(null);
    // 2026-12-24 (owner): an email finds the account too. An '@' is what tells the two apart; a UUID has none.
    const byEmail = accountUuid.includes('@');
    if (!byEmail && !isValidUuid(accountUuid)) {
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

    const settleLookup = (data: AccountResponse | undefined, response: Response) => {
      if (generation.current !== issued) return;
      if (response.status === 200 && data) {
        setAccount(data);
        setStatus('result');
        // The roles are read by the account's ID, which an email search learns only now.
        loadRoles(data.accountUuid);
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
    };
    const lookupFailed = () => {
      if (generation.current !== issued) return;
      setOutcome({ kind: 'failed', accountUuid: target });
      setStatus('outcome');
    };
    const client = createAuthApi(tabSessionBoundary(navigate));
    if (byEmail) {
      void client.GET('/admin/accounts', { params: { query: { email: target } } })
        .then(({ data, response }) => settleLookup(data, response), lookupFailed);
    } else {
      void client.GET('/admin/accounts/{accountUuid}', { params: { path: { accountUuid: target } } })
        .then(({ data, response }) => settleLookup(data, response), lookupFailed);
    }
  }

  /**
   * T88 D1, D3. Only after the lookup's 200: the server answers an UNKNOWN account with `200 []` (measured), so an
   * empty list means "no roles" only once the account is proven. Sorted, because the contract gives no order.
   */
  function loadRoles(target: string): void {
    // T89 D6 (Kimi 03 §2.1). Each read takes a NEW generation, so a read still on its way from before an assignment
    // cannot land after the re-read and put the old list back.
    rolesGeneration.current += 1;
    const issued = rolesGeneration.current;
    setRoles({ kind: 'loading' });
    void createAuthApi(tabSessionBoundary(navigate))
      .GET('/admin/accounts/{accountUuid}/roles', { params: { path: { accountUuid: target } } })
      .then(({ data, response }) => {
        if (rolesGeneration.current !== issued) return;
        if (response.status === 200 && Array.isArray(data) && data.every((name) => typeof name === 'string')) {
          setRoles({ kind: 'loaded', names: [...data].sort() });
        } else if (response.status !== 401) {
          setRoles({ kind: 'failed' });
        }
      }, () => {
        if (rolesGeneration.current === issued) setRoles({ kind: 'failed' });
      });
  }

  /**
   * T89 D2, D3; T90 D2; T91 D2. Snapshot the trimmed name from the action's OWN field and open its step, or refuse it
   * and send nothing. Template names share the role names' unsendable set exactly (measured, T91 04 §0).
   */
  function openRoleStep(action: RoleAction): void {
    if (actionInFlight.current !== null) return;
    setActionOutcome(null);
    const forTemplate = action === 'assignRoleTemplate' || action === 'removeRoleTemplate';
    const setRefused = forTemplate ? setTemplateNameRefused : setRoleNameRefused;
    const name = (forTemplate ? templateName : roleName).trim();
    if (!isSendableRoleName(name)) {
      setConfirmingAction(null);
      setRefused(true);
      return;
    }
    setRefused(false);
    setPendingRoleName(name);
    setConfirmingAction(action);
  }

  /** T83 D3. Close, send nothing, and give focus back to the button that opened it. */
  function cancelAction(name: ActionName): void {
    setConfirmingAction(null);
    actionButtons.current[name]?.focus();
  }

  /**
   * T83 D4, D5 (shared by T84). Its target is the RENDERED account, never the field.
   *
   * Streamed, and only the 200 is read, with `response.clone().json()` (T75's shape): the 200 is a success whatever
   * its body, because the action WAS taken. A body that is that same account replaces the shown one; anything else
   * clears the result rather than leave the old status on screen. Every other status clears it too (T83 D8): the
   * shown state may no longer be true. 401 is the session boundary's and renders nothing.
   *
   * T84 D3: ONE LITERAL CALL PER ACTION, each reading its own 200 in its own statement. The client census classifies
   * a call by its statement alone, so a shared `send()` returning the call made both read as non-readers (measured).
   */
  function confirmAction(name: ActionName, target: string, role = ''): void {
    if (actionInFlight.current !== null) return;
    actionInFlight.current = name;
    generation.current += 1;
    const issued = generation.current;
    setConfirmingAction(null);
    setActionOutcome(null);
    setBusyAction(name);
    actionButtons.current[name]?.focus();
    const finish = (kind: ActionOutcome['kind'] | null, replacement: AccountResponse | null = null) => {
      actionInFlight.current = null;
      if (generation.current !== issued) return;
      setBusyAction(null);
      if (kind === null) return;
      if (isRoleAction(name)) {
        // T89 D6. Roles are not the account's status, so the shown account stays. The row is re-read wherever the
        // role may now be held: after a 204, and after an answer that cannot say.
        if (kind === 'succeeded' || kind === 'failed') loadRoles(target);
      } else if (replacement) setAccount(replacement);
      else {
        setAccount(null);
        setStatus('idle');
      }
      setActionOutcome({ action: name, kind, accountUuid: target, roleName: role });
    };
    const settle = (status: number, body: unknown) => {
      if (status === (isRoleAction(name) ? 204 : 200)) finish('succeeded', sameAccount(body, target));
      else if (status === 401) finish(null);
      else if (status === 404) finish('notFound');
      else if (status === 403) finish('forbidden');
      else if (status === 409) finish('conflict');
      else finish('failed');
    };
    const client = createAuthApi(tabSessionBoundary(navigate));
    const params = { path: { accountUuid: target } };
    if (name === 'activate') {
      void client.POST('/admin/accounts/{accountUuid}/activate', { params, parseAs: 'stream' })
        .then(async ({ response }) => settle(response.status, response.status === 200
          ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
    } else if (name === 'reinstate') {
      void client.POST('/admin/accounts/{accountUuid}/reinstate', { params, parseAs: 'stream' })
        .then(async ({ response }) => settle(response.status, response.status === 200
          ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
    } else if (name === 'unlock') {
      void client.POST('/admin/accounts/{accountUuid}/unlock', { params, parseAs: 'stream' })
        .then(async ({ response }) => settle(response.status, response.status === 200
          ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
    } else if (name === 'suspend') {
      void client.POST('/admin/accounts/{accountUuid}/suspend', { params, parseAs: 'stream' })
        .then(async ({ response }) => settle(response.status, response.status === 200
          ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
    } else if (name === 'assignRole') {
      // T89 D4. A 204 has nothing to read: streamed, and the body is never touched. The client encodes the name.
      void client.POST('/admin/accounts/{accountUuid}/roles/{roleName}', {
        params: { path: { accountUuid: target, roleName: role } }, parseAs: 'stream',
      }).then(({ response }) => settle(response.status, undefined), () => finish('failed'));
    } else if (name === 'assignRoleTemplate') {
      // T91 D5. As Assign role's, on the template path.
      void client.POST('/admin/accounts/{accountUuid}/role-templates/{templateName}', {
        params: { path: { accountUuid: target, templateName: role } }, parseAs: 'stream',
      }).then(({ response }) => settle(response.status, undefined), () => finish('failed'));
    } else if (name === 'removeRoleTemplate') {
      // T92 D5. As Remove role's, on the template path.
      void client.DELETE('/admin/accounts/{accountUuid}/role-templates/{templateName}', {
        params: { path: { accountUuid: target, templateName: role } }, parseAs: 'stream',
      }).then(({ response }) => settle(response.status, undefined), () => finish('failed'));
    } else if (name === 'removeRole') {
      // T90 D3. As Assign's: a 204, streamed, the body never touched.
      void client.DELETE('/admin/accounts/{accountUuid}/roles/{roleName}', {
        params: { path: { accountUuid: target, roleName: role } }, parseAs: 'stream',
      }).then(({ response }) => settle(response.status, undefined), () => finish('failed'));
    } else {
      void client.DELETE('/admin/accounts/{accountUuid}', { params, parseAs: 'stream' })
        .then(async ({ response }) => settle(response.status, response.status === 200
          ? await response.clone().json().catch(() => undefined) as unknown : undefined), () => finish('failed'));
    }
  }

  const actionLine = (outcome: ActionOutcome): string =>
    t(KEYS[outcome.action][outcome.kind], {
      accountUuid: outcome.accountUuid, roleName: outcome.roleName, templateName: outcome.roleName,
    });

  return (
    <>
      <Form onSubmit={submit}>
        <TextField
          label={t('admin.lookupLabel')}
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
        {roleNameRefused ? <Text>{t('admin.assignRoleNameRefused')}</Text> : null}
        {templateNameRefused ? <Text>{t('admin.assignTemplateNameRefused')}</Text> : null}
        {busyAction ? <Text>{t(KEYS[busyAction].submitting)}</Text> : null}
        {/* T83 D6. In the region that exists from first render, so it is announced; in a holder, so focus has somewhere
            to go when the button that held it disappears. */}
        {actionOutcome ? (
          <FocusHolder ref={actionOutcomeRef}>
            <Text>{actionLine(actionOutcome)}</Text>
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
          {/* T88 D3. Names are the server's, an open set (custom roles, T93): shown as given, as text. */}
          <FieldListItem label={t('admin.rolesLabel')}>
            {roles === null || roles.kind === 'loading' ? t('admin.rolesLoading')
              : roles.kind === 'failed' ? t('admin.rolesFailed')
                : roles.names.length === 0 ? t('admin.rolesNone') : roles.names.join(', ')}
          </FieldListItem>
        </FieldList>
      ) : null}
      {/* T83 D1, T84 D2. Only on a shown account, and only the actions its status allows. */}
      {status === 'result' && account ? (
        <>
          {ACTION_ORDER.filter((name) => OFFERED[name](account)).map((name) => (
            <ActionButton
              key={name}
              ref={(button) => {
                actionButtons.current[name] = button;
              }}
              aria-busy={busyAction !== null}
              onClick={() => {
                if (actionInFlight.current !== null) return;
                setActionOutcome(null);
                setConfirmingAction(name);
              }}
            >
              {t(KEYS[name].action)}
            </ActionButton>
          ))}
          {/* T89 D1. Under the actions: a role name, and Assign. Enter in the field is Assign (one field, no submit). */}
          {/* T90 D1 (Phase 7 audit). The field shows if either role action is offered; each button asks its OWN gate,
              which until the audit Remove did not: it rendered inside Assign's. */}
          {OFFERED.assignRole(account) || OFFERED.removeRole(account) ? (
            <>
              <Form onSubmit={() => openRoleStep('assignRole')}>
                <TextField
                  label={t('admin.assignRoleLabel')}
                  value={roleName}
                  onChange={setRoleName}
                  aria-invalid={roleNameRefused}
                />
              </Form>
              {OFFERED.assignRole(account) ? (
                <ActionButton
                  ref={(button) => {
                    actionButtons.current.assignRole = button;
                  }}
                  aria-busy={busyAction !== null}
                  onClick={() => openRoleStep('assignRole')}
                >
                  {t(KEYS.assignRole.action)}
                </ActionButton>
              ) : null}
              {OFFERED.removeRole(account) ? (
                <ActionButton
                  ref={(button) => {
                    actionButtons.current.removeRole = button;
                  }}
                  aria-busy={busyAction !== null}
                  onClick={() => openRoleStep('removeRole')}
                >
                  {t(KEYS.removeRole.action)}
                </ActionButton>
              ) : null}
            </>
          ) : null}
          {/* T91 D1, T92 D2. Templates are a different namespace from roles, so their own field; it shows if either
              template action is offered, and each button asks its own gate. Enter here is Assign template (T92 D3). */}
          {OFFERED.assignRoleTemplate(account) || OFFERED.removeRoleTemplate(account) ? (
            <>
              <Form onSubmit={() => openRoleStep('assignRoleTemplate')}>
                <TextField
                  label={t('admin.assignTemplateLabel')}
                  value={templateName}
                  onChange={setTemplateName}
                  aria-invalid={templateNameRefused}
                />
              </Form>
              {OFFERED.assignRoleTemplate(account) ? (
                <ActionButton
                  ref={(button) => {
                    actionButtons.current.assignRoleTemplate = button;
                  }}
                  aria-busy={busyAction !== null}
                  onClick={() => openRoleStep('assignRoleTemplate')}
                >
                  {t(KEYS.assignRoleTemplate.action)}
                </ActionButton>
              ) : null}
              {OFFERED.removeRoleTemplate(account) ? (
                <ActionButton
                  ref={(button) => {
                    actionButtons.current.removeRoleTemplate = button;
                  }}
                  aria-busy={busyAction !== null}
                  onClick={() => openRoleStep('removeRoleTemplate')}
                >
                  {t(KEYS.removeRoleTemplate.action)}
                </ActionButton>
              ) : null}
            </>
          ) : null}
          {confirmingAction !== null && OFFERED[confirmingAction](account) ? (
            <>
              <Text id={MESSAGE_ID[confirmingAction]}>
                {t(KEYS[confirmingAction].confirmMessage, {
                  accountUuid: account.accountUuid, roleName: pendingRoleName, templateName: pendingRoleName,
                })}
              </Text>
              <ActionButton
                ref={cancelActionRef}
                aria-describedby={MESSAGE_ID[confirmingAction]}
                onClick={() => cancelAction(confirmingAction)}
              >
                {t(KEYS[confirmingAction].cancel)}
              </ActionButton>
              <ActionButton
                aria-describedby={MESSAGE_ID[confirmingAction]}
                onClick={() => confirmAction(confirmingAction, account.accountUuid, pendingRoleName)}
              >
                {t(KEYS[confirmingAction].confirm)}
              </ActionButton>
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
