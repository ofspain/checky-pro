import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { INVOICE_DETAIL_PATH } from '../../app/routes';
import { createPaymentsApi } from '../../api/client';
import {
  EntryList, FieldList, FieldListItem, Heading, Screen, StatusRegion, Text, TextLink, Timestamp,
} from '../../app/ui';
import { currentSubject } from '../../auth/roles';
import { tabSessionBoundary } from '../../auth/tabSession';
import { scaleBaseUnits } from './amount';
import { ExportForm, type ExportStatus } from './ExportForm';
import { InvoiceCreateForm, type CreateStatus } from './InvoiceCreateForm';
import { isInvoiceId } from './invoiceId';

const STATES = ['OPEN', 'PAID', 'UNDERPAID', 'OVERPAID', 'EXPIRED', 'HELD'] as const;
type InvoiceState = (typeof STATES)[number];
type Invoice = {
  invoiceUuid: string;
  reference: string | null;
  state: InvoiceState;
  amount: string;
  tokenDecimals: number;
  tokenContractAddress: string;
  chain: string;
  createdAt: string;
};
type ListState = { kind: 'loading' } | { kind: 'loaded'; invoices: Invoice[] } | { kind: 'failed' };

const STATE_KEYS = {
  OPEN: 'invoices.stateOpen',
  PAID: 'invoices.statePaid',
  UNDERPAID: 'invoices.stateUnderpaid',
  OVERPAID: 'invoices.stateOverpaid',
  EXPIRED: 'invoices.stateExpired',
  HELD: 'invoices.stateHeld',
} as const satisfies Record<InvoiceState, string>;

const EXPORT_KEYS = {
  preparing: 'export.preparing',
  saved: 'export.saved',
  failed: 'export.failed',
} as const;

const isState = (value: unknown): value is InvoiceState => (STATES as readonly unknown[]).includes(value);

// T100: the detail screen shows the same states with the same words. Exported in one list rather than by `export
// const`, which would hide both tables from sign-out's module-scope scan: it anchors on `^const` (FU-T39-1).
export { isState, STATE_KEYS, type InvoiceState };

/** T98 D6. Every field shown, checked; anything else fails the whole read. `[]` is a valid, empty list. `reference` may
 * be absent (`payments.yaml` does not require it), and reads as null.
 *
 * T128 - R36: only the signed-in merchant's rows. The server scopes the list by the token's `sub`; a row that is
 * someone else's means that failed, so the whole read fails rather than hiding the row. No known owner, no list. */
function readInvoices(data: unknown, owner: string | null): Invoice[] | null {
  if (owner === null || !Array.isArray(data)) return null;
  const invoices: Invoice[] = [];
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const {
      invoiceUuid, reference, state, amount, tokenDecimals, tokenContractAddress, chain, createdAt,
      merchantAccountUuid,
    } = item as Record<string, unknown>;
    if (merchantAccountUuid !== owner) return null;
    if (typeof invoiceUuid !== 'string' || typeof chain !== 'string' || typeof tokenContractAddress !== 'string') return null;
    if (typeof createdAt !== 'string' || !isState(state)) return null;
    if (typeof amount !== 'string' || !/^[0-9]+$/.test(amount)) return null;
    if (typeof tokenDecimals !== 'number' || !Number.isInteger(tokenDecimals) || tokenDecimals < 0 || tokenDecimals > 255) return null;
    // `reference` is not among the contract's required fields: absent reads as null.
    if (reference !== undefined && reference !== null && typeof reference !== 'string') return null;
    invoices.push({ invoiceUuid, reference: reference ?? null, state, amount, tokenDecimals, tokenContractAddress, chain, createdAt });
  }
  return invoices;
}

/**
 * T98 - R31: a merchant's invoices, in the server's order (newest first), each with its state by name and its amount
 * scaled from base units (L7). `HELD` reads "On hold", never "pending" (L8).
 */
export function InvoicesScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [list, setList] = useState<ListState>({ kind: 'loading' });
  // T104 D8: a 201 whose body names no usable id leaves the merchant here, so the list reads again to show it.
  const [reads, setReads] = useState(0);
  const [createStatus, setCreateStatus] = useState<CreateStatus>(null);
  const [exportStatus, setExportStatus] = useState<ExportStatus>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  useEffect(() => {
    let current = true;
    void createPaymentsApi(tabSessionBoundary(navigate))
      .GET('/api/v1/invoices')
      .then(({ data, response }) => {
        if (!current || response.status === 401) return;
        const invoices = response.status === 200 ? readInvoices(data, currentSubject()) : null;
        setList(invoices ? { kind: 'loaded', invoices } : { kind: 'failed' });
      }, () => {
        if (current) setList({ kind: 'failed' });
      });
    return () => {
      current = false;
    };
    // On arrival, and again after a create that could not navigate.
  }, [reads]);

  return (
    <Screen>
      <Heading ref={headingRef}>{t('invoices.heading')}</Heading>
      <StatusRegion>
        {list.kind === 'loading' ? <Text>{t('invoices.loading')}</Text> : null}
        {list.kind === 'failed' ? <Text>{t('invoices.failed')}</Text> : null}
        {list.kind === 'loaded' && list.invoices.length === 0 ? <Text>{t('invoices.empty')}</Text> : null}
        {/* T104 D6/D7: the form's lines share this one region, so nothing is announced from two places. */}
        {createStatus === 'creating' ? <Text>{t('invoiceCreate.creating')}</Text> : null}
        {createStatus === 'notCreated' ? <Text>{t('invoiceCreate.notCreated')}</Text> : null}
        {/* T129 D5: and the export's. */}
        {exportStatus !== null ? <Text>{t(EXPORT_KEYS[exportStatus])}</Text> : null}
      </StatusRegion>
      {/* T104 D9, deviated: the form is here, in every list state, because L14 lists the route set verbatim and has
          no create path (05 §2). */}
      <InvoiceCreateForm onStatus={setCreateStatus} onCreated={() => setReads((n) => n + 1)} />
      {/* T129 D1: here for the same reason: L14 has no export path. */}
      <ExportForm onStatus={setExportStatus} />
      {list.kind === 'loaded' && list.invoices.length > 0 ? (
        <EntryList label={t('invoices.listLabel')}>
          {list.invoices.map((invoice) => (
            <Fragment key={invoice.invoiceUuid}>
              <FieldList>
                <FieldListItem label={t('invoices.referenceLabel')}>
                  {invoice.reference !== null && invoice.reference.trim() !== '' ? invoice.reference : t('invoices.referenceNone')}
                </FieldListItem>
                <FieldListItem label={t('invoices.stateLabel')}>{t(STATE_KEYS[invoice.state])}</FieldListItem>
                <FieldListItem label={t('invoices.amountLabel')}>
                  {scaleBaseUnits(invoice.amount, invoice.tokenDecimals)}
                </FieldListItem>
                <FieldListItem label={t('invoices.tokenLabel')}>{invoice.tokenContractAddress}</FieldListItem>
                <FieldListItem label={t('invoices.chainLabel')}>{invoice.chain}</FieldListItem>
                <FieldListItem label={t('invoices.createdLabel')}>
                  <Timestamp value={invoice.createdAt} locale={i18n.language} />
                </FieldListItem>
              </FieldList>
              {/* T103 D1: only an id the detail screen would accept becomes a path (D2); read at render, never at
                  module scope, because routes.tsx imports this file (FU-T37-2). */}
              {isInvoiceId(invoice.invoiceUuid) ? (
                <TextLink to={`/${INVOICE_DETAIL_PATH.replace(':id', invoice.invoiceUuid)}`}>{t('invoices.viewLabel')}</TextLink>
              ) : null}
            </Fragment>
          ))}
        </EntryList>
      ) : null}
    </Screen>
  );
}
