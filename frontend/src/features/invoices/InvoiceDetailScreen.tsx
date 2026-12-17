import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import {
  FieldList, FieldListItem, Heading, Screen, StatusRegion, Text, Timestamp,
} from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { isValidUuid } from '../admin/accountUuid';
import { baseUnitDifference, scaleBaseUnits } from './amount';
import { isState, STATE_KEYS, type InvoiceState } from './InvoicesScreen';

type Invoice = {
  reference: string | null;
  state: InvoiceState;
  amount: string;
  tokenDecimals: number;
  tokenContractAddress: string;
  chain: string;
  payToAddress: string;
  createdAt: string;
  expiresAt: string;
};
type Payment = { amount: string | null; tokenDecimals: number; amountDiscrepancy: 'UNDERPAID' | 'OVERPAID' | null };
type InvoiceRead = { kind: 'loading' } | { kind: 'loaded'; invoice: Invoice } | { kind: 'notFound' } | { kind: 'failed' };
type PaymentsRead = { kind: 'loading' } | { kind: 'loaded'; payments: Payment[] } | { kind: 'failed' };

const DIGITS = /^[0-9]+$/;
const isDecimals = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 255;

/** T100 D5. Every field shown, checked; anything else fails the read. `reference` may be absent, and reads as null. */
function readInvoice(data: unknown): Invoice | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const {
    reference, state, amount, tokenDecimals, tokenContractAddress, chain, payToAddress, createdAt, expiresAt,
  } = data as Record<string, unknown>;
  if (typeof chain !== 'string' || typeof tokenContractAddress !== 'string' || typeof payToAddress !== 'string') return null;
  if (typeof createdAt !== 'string' || typeof expiresAt !== 'string' || !isState(state)) return null;
  if (typeof amount !== 'string' || !DIGITS.test(amount) || !isDecimals(tokenDecimals)) return null;
  if (reference !== undefined && reference !== null && typeof reference !== 'string') return null;
  return {
    reference: reference ?? null, state, amount, tokenDecimals, tokenContractAddress, chain, payToAddress, createdAt, expiresAt,
  };
}

/** T100 D5. Only what the shortfall reads is checked; the payments list itself is T105's. */
function readPayments(data: unknown): Payment[] | null {
  if (!Array.isArray(data)) return null;
  const payments: Payment[] = [];
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { amount, tokenDecimals, amountDiscrepancy } = item as Record<string, unknown>;
    if (amount !== null && (typeof amount !== 'string' || !DIGITS.test(amount))) return null;
    if (!isDecimals(tokenDecimals)) return null;
    if (amountDiscrepancy !== null && amountDiscrepancy !== 'UNDERPAID' && amountDiscrepancy !== 'OVERPAID') return null;
    payments.push({ amount, tokenDecimals, amountDiscrepancy });
  }
  return payments;
}

type Discrepancy = { kind: 'short' | 'over'; paid: string; difference: string };

/** T100 D3, T101 D1. What was paid and the difference, in base units, or null when the payments do not say so exactly:
 * an UNDERPAID or OVERPAID invoice; one payment, marked the same way, with an amount, in the invoice's decimals; and a
 * difference that is positive in the marked direction (short: invoice - payment; over: payment - invoice). */
function discrepancyOf(invoice: Invoice, payments: Payment[]): Discrepancy | null {
  if (invoice.state !== 'UNDERPAID' && invoice.state !== 'OVERPAID') return null;
  if (payments.length !== 1) return null;
  const [payment] = payments;
  if (payment.amountDiscrepancy !== invoice.state || payment.amount === null) return null;
  if (payment.tokenDecimals !== invoice.tokenDecimals) return null;
  const kind = invoice.state === 'UNDERPAID' ? 'short' : 'over';
  const difference = kind === 'short'
    ? baseUnitDifference(invoice.amount, payment.amount)
    : baseUnitDifference(payment.amount, invoice.amount);
  if (difference === null || difference === '0') return null;
  return { kind, paid: payment.amount, difference };
}

/**
 * T100 - R31: one invoice, at `/app/invoices/:id` (the `invoice.created` email's target, `design.md:146`). An
 * UNDERPAID invoice shows what was paid and exactly how much is short (L7); an OVERPAID one, how much over (T101).
 * The invoice read decides the screen; the payments read decides only its own part.
 */
export function InvoiceDetailScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // D6: a malformed `:id` is refused here, and nothing is sent.
  const valid = id === id.trim() && isValidUuid(id);
  const [invoiceRead, setInvoiceRead] = useState<InvoiceRead>(valid ? { kind: 'loading' } : { kind: 'notFound' });
  const [paymentsRead, setPaymentsRead] = useState<PaymentsRead>({ kind: 'loading' });

  useEffect(() => {
    headingRef.current?.focus();
    if (!valid) return undefined;
    let current = true;
    const api = createPaymentsApi(tabSessionBoundary(navigate));
    const params = { params: { path: { invoiceUuid: id } } };
    void api.GET('/api/v1/invoices/{invoiceUuid}', params).then(({ data, response }) => {
      if (!current || response.status === 401) return;
      if (response.status === 404) {
        setInvoiceRead({ kind: 'notFound' });
        return;
      }
      const invoice = response.status === 200 ? readInvoice(data) : null;
      setInvoiceRead(invoice ? { kind: 'loaded', invoice } : { kind: 'failed' });
    }, () => {
      if (current) setInvoiceRead({ kind: 'failed' });
    });
    void api.GET('/api/v1/invoices/{invoiceUuid}/payments', params).then(({ data, response }) => {
      if (!current || response.status === 401) return;
      const payments = response.status === 200 ? readPayments(data) : null;
      setPaymentsRead(payments ? { kind: 'loaded', payments } : { kind: 'failed' });
    }, () => {
      if (current) setPaymentsRead({ kind: 'failed' });
    });
    return () => {
      current = false;
    };
    // Once, on arrival.
  }, []);

  const invoice = invoiceRead.kind === 'loaded' ? invoiceRead.invoice : null;
  const discrepancy = invoice && paymentsRead.kind === 'loaded' ? discrepancyOf(invoice, paymentsRead.payments) : null;

  return (
    <Screen>
      <Heading ref={headingRef}>{t('invoice.heading')}</Heading>
      <StatusRegion>
        {invoiceRead.kind === 'loading' ? <Text>{t('invoice.loading')}</Text> : null}
        {invoiceRead.kind === 'notFound' ? <Text>{t('invoice.notFound')}</Text> : null}
        {invoiceRead.kind === 'failed' ? <Text>{t('invoice.failed')}</Text> : null}
        {invoice && paymentsRead.kind === 'failed' ? <Text>{t('invoice.paymentsFailed')}</Text> : null}
      </StatusRegion>
      {invoice ? (
        <FieldList>
          <FieldListItem label={t('invoices.referenceLabel')}>
            {invoice.reference !== null && invoice.reference.trim() !== '' ? invoice.reference : t('invoices.referenceNone')}
          </FieldListItem>
          <FieldListItem label={t('invoices.stateLabel')}>{t(STATE_KEYS[invoice.state])}</FieldListItem>
          <FieldListItem label={t('invoices.amountLabel')}>
            {scaleBaseUnits(invoice.amount, invoice.tokenDecimals)}
          </FieldListItem>
          {discrepancy ? (
            <>
              <FieldListItem label={t('invoice.paidLabel')}>
                {scaleBaseUnits(discrepancy.paid, invoice.tokenDecimals)}
              </FieldListItem>
              <FieldListItem label={t(discrepancy.kind === 'short' ? 'invoice.shortByLabel' : 'invoice.overByLabel')}>
                {scaleBaseUnits(discrepancy.difference, invoice.tokenDecimals)}
              </FieldListItem>
            </>
          ) : null}
          <FieldListItem label={t('invoices.tokenLabel')}>{invoice.tokenContractAddress}</FieldListItem>
          <FieldListItem label={t('invoices.chainLabel')}>{invoice.chain}</FieldListItem>
          {/* An EXPIRED invoice's address is no longer watched (payment-service design.md:27): showing it would
              invite a payment nothing records. Every other state keeps it, for paying or reconciling (T102 D2). */}
          {invoice.state !== 'EXPIRED' ? (
            <FieldListItem label={t('invoice.payToLabel')}>{invoice.payToAddress}</FieldListItem>
          ) : null}
          <FieldListItem label={t('invoices.createdLabel')}>
            <Timestamp value={invoice.createdAt} locale={i18n.language} />
          </FieldListItem>
          <FieldListItem label={t('invoice.expiresLabel')}>
            <Timestamp value={invoice.expiresAt} locale={i18n.language} />
          </FieldListItem>
        </FieldList>
      ) : null}
    </Screen>
  );
}
