import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createAuthApi } from '../../api/client';
import {
  ActionButton, EntryList, FieldList, FieldListItem, FocusHolder, Form, StatusRegion, Text, TextField, Timestamp,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isValidUuid } from './accountUuid';

type AuditEvent = {
  id: number;
  occurredAt: string;
  eventType: string;
  outcome: 'SUCCESS' | 'FAILURE';
  accountUuid: string | null;
  actorUuid: string | null;
  name: string | null;
};
type AuditPage = { events: AuditEvent[]; first: boolean; last: boolean; number: number; totalPages: number };
type AuditState = { kind: 'loading' } | { kind: 'loaded'; page: AuditPage } | { kind: 'failed' };

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0;

/**
 * T97 D3. The page's own flags and counts, and for each event the fields it shows. Anything that does not fit fails
 * the whole read: a page drawn from half a body would say "Page 2 of 5" about events it could not show.
 */
function readPage(data: unknown): AuditPage | null {
  if (typeof data !== 'object' || data === null) return null;
  const { content, first, last, number, totalPages } = data as Record<string, unknown>;
  if (!Array.isArray(content) || typeof first !== 'boolean' || typeof last !== 'boolean') return null;
  if (!isCount(number) || !isCount(totalPages)) return null;
  const events: AuditEvent[] = [];
  for (const item of content as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { id, occurredAt, eventType, outcome, accountUuid, actorUuid, details } = item as Record<string, unknown>;
    if (typeof id !== 'number' || typeof occurredAt !== 'string' || typeof eventType !== 'string') return null;
    if (outcome !== 'SUCCESS' && outcome !== 'FAILURE') return null;
    const name = typeof details === 'object' && details !== null ? (details as { name?: unknown }).name : undefined;
    events.push({
      id,
      occurredAt,
      eventType,
      outcome,
      accountUuid: typeof accountUuid === 'string' ? accountUuid : null,
      actorUuid: typeof actorUuid === 'string' ? actorUuid : null,
      name: typeof name === 'string' && name !== '' ? name : null,
    });
  }
  return { events, first, last, number, totalPages };
}

/**
 * T97 - R27: ADMIN and COMPLIANCE read the audit trail (`[ADMIN, COMPLIANCE]`), newest first, a page at a time,
 * optionally for one account (owner, OQ-T97-1: "Full, as contract"). The server's defaults decide the page size and
 * the order, and neither is ever sent: an unknown `sort` is a 500 (measured, FU-T97-1).
 */
export function AuditLog() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [filterText, setFilterText] = useState('');
  const [filterRefused, setFilterRefused] = useState(false);
  const [applied, setApplied] = useState<string | null>(null);
  const [state, setState] = useState<AuditState>({ kind: 'loading' });
  const generation = useRef(0);
  const moveFocus = useRef(false);
  const resultRef = useRef<HTMLDivElement>(null);

  /** D2. Only the newest read lands; the page on screen stays until it does. */
  function load(page: number, accountUuid: string | null, focus: boolean): void {
    generation.current += 1;
    const issued = generation.current;
    const query: { page?: number; accountUuid?: string } = {};
    if (page !== 0) query.page = page;
    if (accountUuid !== null) query.accountUuid = accountUuid;
    void createAuthApi(tabSessionBoundary(navigate))
      .GET('/admin/audit', { params: { query } })
      .then(({ data, response }) => {
        if (generation.current !== issued || response.status === 401) return;
        const read = response.status === 200 ? readPage(data) : null;
        moveFocus.current = focus;
        setState(read ? { kind: 'loaded', page: read } : { kind: 'failed' });
      }, () => {
        if (generation.current !== issued) return;
        moveFocus.current = focus;
        setState({ kind: 'failed' });
      });
  }

  useEffect(() => {
    load(0, null, false);
    // Once, on arrival: `load` closes over refs and setters only.
  }, []);

  useEffect(() => {
    // D7. Only after a read the visitor asked for; arrival moves no focus.
    if (moveFocus.current && state.kind !== 'loading') {
      moveFocus.current = false;
      resultRef.current?.focus();
    }
  }, [state]);

  /** D6. Trim; blank clears the filter; anything else must be a UUID, or nothing is sent. Page 0 either way. */
  function applyFilter(): void {
    const text = filterText.trim();
    if (text !== '' && !isValidUuid(text)) {
      setFilterRefused(true);
      return;
    }
    setFilterRefused(false);
    const next = text === '' ? null : text;
    setApplied(next);
    load(0, next, true);
  }

  const page = state.kind === 'loaded' ? state.page : null;
  const resultLine = state.kind === 'failed'
    ? t('admin.auditFailed')
    : page === null
      ? null
      : page.events.length === 0 || page.totalPages === 0
        ? t('admin.auditEmpty')
        : t('admin.auditPage', { page: page.number + 1, pages: page.totalPages });

  return (
    <>
      <Text>{t('admin.auditIntro')}</Text>
      <Form onSubmit={applyFilter}>
        <TextField label={t('admin.auditFilterLabel')} value={filterText} onChange={setFilterText} aria-invalid={filterRefused} />
      </Form>
      <ActionButton onClick={applyFilter}>{t('admin.auditFilterAction')}</ActionButton>
      {applied !== null ? <Text>{t('admin.auditFilterApplied', { accountUuid: applied })}</Text> : null}
      <StatusRegion>
        {filterRefused ? <Text>{t('admin.auditFilterRefused')}</Text> : null}
        {resultLine !== null ? (
          <FocusHolder ref={resultRef}>
            <Text>{resultLine}</Text>
          </FocusHolder>
        ) : null}
      </StatusRegion>
      {state.kind === 'loading' ? <Text>{t('admin.auditLoading')}</Text> : null}
      {page !== null && page.events.length > 0 ? (
        <EntryList label={t('admin.auditListLabel')}>
          {page.events.map((event) => (
            <FieldList key={event.id}>
              <FieldListItem label={t('admin.auditWhenLabel')}>
                <Timestamp value={event.occurredAt} locale={i18n.language} />
              </FieldListItem>
              <FieldListItem label={t('admin.auditEventLabel')}>{event.eventType}</FieldListItem>
              <FieldListItem label={t('admin.auditOutcomeLabel')}>
                {event.outcome === 'SUCCESS' ? t('admin.auditOutcomeSucceeded') : t('admin.auditOutcomeFailed')}
              </FieldListItem>
              <FieldListItem label={t('admin.auditAccountLabel')}>{event.accountUuid ?? t('admin.rolesNone')}</FieldListItem>
              <FieldListItem label={t('admin.auditActorLabel')}>{event.actorUuid ?? t('admin.rolesNone')}</FieldListItem>
              {event.name !== null ? (
                <FieldListItem label={t('admin.auditNameLabel')}>{event.name}</FieldListItem>
              ) : null}
            </FieldList>
          ))}
        </EntryList>
      ) : null}
      {page !== null && !page.first ? (
        <ActionButton onClick={() => load(page.number - 1, applied, true)}>{t('admin.auditNewerAction')}</ActionButton>
      ) : null}
      {page !== null && !page.last ? (
        <ActionButton onClick={() => load(page.number + 1, applied, true)}>{t('admin.auditOlderAction')}</ActionButton>
      ) : null}
    </>
  );
}
