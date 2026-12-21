import { Fragment, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import {
  EntryList, FieldList, FieldListItem, Heading, Screen, StatusRegion, StepList, Text, TextLink, Timestamp,
} from '../../app/ui';
import { RECEIPT_PATH } from '../../app/routes';
import { tabSessionBoundary } from '../../auth/tabSession';
import { baseUnitDifference, scaleBaseUnits } from './amount';
import { isState, STATE_KEYS, type InvoiceState } from './InvoicesScreen';
import { isInvoiceId } from './invoiceId';
import { FORWARD_PATH, isPaymentState, REFRESH_INTERVAL_MS, statusKey, STEP_KEYS, type PaymentState } from './paymentState';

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
export type Payment = {
  paymentUuid: string;
  state: PaymentState;
  amount: string | null;
  tokenDecimals: number;
  amountDiscrepancy: 'UNDERPAID' | 'OVERPAID' | null;
  reorgedAt: string | null;
  receiptUuid: string | null;
  confirmations: number;
  addressPoisoningFlag: boolean;
};
type InvoiceRead = { kind: 'loading' } | { kind: 'loaded'; invoice: Invoice } | { kind: 'notFound' } | { kind: 'failed' };
type PaymentsRead = { kind: 'loading' } | { kind: 'loaded'; payments: Payment[] } | { kind: 'failed' };

const DIGITS = /^[0-9]+$/;
/** T119 D2: the states whose confirmation count is shown. */
const COUNTING: readonly PaymentState[] = ['WATCHING', 'SEEN', 'CONFIRMING'];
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

/** T100 D5: what the shortfall reads. T105 D1: and each payment's id and verification state. Anything else fails the
 * whole read, which shows `invoice.paymentsFailed` - a payment the screen cannot read is never quietly left out. */
export function readPayments(data: unknown): Payment[] | null {
  if (!Array.isArray(data)) return null;
  const payments: Payment[] = [];
  for (const item of data as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const {
      paymentUuid, state, amount, tokenDecimals, amountDiscrepancy, reorgedAt, receiptUuid, confirmations,
      addressPoisoningFlag,
    } = item as Record<string, unknown>;
    if (typeof paymentUuid !== 'string' || !isPaymentState(state)) return null;
    if (amount !== null && (typeof amount !== 'string' || !DIGITS.test(amount))) return null;
    if (!isDecimals(tokenDecimals)) return null;
    if (amountDiscrepancy !== null && amountDiscrepancy !== 'UNDERPAID' && amountDiscrepancy !== 'OVERPAID') return null;
    // T106 D2: `reorgedAt` is not in the contract's `required` (`payments.yaml:359-360`), so absent means not reorged.
    if (reorgedAt !== undefined && reorgedAt !== null && typeof reorgedAt !== 'string') return null;
    // T111 D2: `receiptUuid` is not in `required` either; absent means none issued.
    if (receiptUuid !== undefined && receiptUuid !== null && typeof receiptUuid !== 'string') return null;
    // T119 D1: required by the contract (`payments.yaml:359`); a whole number, never negative.
    if (typeof confirmations !== 'number' || !Number.isInteger(confirmations) || confirmations < 0) return null;
    // T121 D1: required by the contract (`payments.yaml:360`).
    if (typeof addressPoisoningFlag !== 'boolean') return null;
    payments.push({
      paymentUuid, state, amount, tokenDecimals, amountDiscrepancy, reorgedAt: reorgedAt ?? null, receiptUuid: receiptUuid ?? null,
      confirmations,
      addressPoisoningFlag,
    });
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
  const valid = isInvoiceId(id);
  const [invoiceRead, setInvoiceRead] = useState<InvoiceRead>(valid ? { kind: 'loading' } : { kind: 'notFound' });
  const [paymentsRead, setPaymentsRead] = useState<PaymentsRead>({ kind: 'loading' });
  // T110 D4: one line per payment whose status changed on a refresh; kept until the next change.
  const [changed, setChanged] = useState<string[]>([]);

  useEffect(() => {
    headingRef.current?.focus();
    if (!valid) return undefined;
    let current = true;
    // T110 D2: each read cycle is numbered; only the latest started may apply.
    let cycle = 0;
    let shown: Payment[] | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const api = createPaymentsApi(tabSessionBoundary(navigate));
    const params = { params: { path: { invoiceUuid: id } } };
    const read = () => {
      cycle += 1;
      const mine = cycle;
      // T110 D3: a refresh (anything after the first read) that fails keeps the last good view, with no message.
      const refresh = mine > 1;
      const live = () => current && mine === cycle;
      void api.GET('/api/v1/invoices/{invoiceUuid}', params).then(({ data, response }) => {
        if (!live() || response.status === 401) return;
        const invoice = response.status === 200 ? readInvoice(data) : null;
        if (refresh) {
          if (invoice) setInvoiceRead({ kind: 'loaded', invoice });
          return;
        }
        if (response.status === 404) {
          setInvoiceRead({ kind: 'notFound' });
          return;
        }
        setInvoiceRead(invoice ? { kind: 'loaded', invoice } : { kind: 'failed' });
      }, () => {
        if (live() && !refresh) setInvoiceRead({ kind: 'failed' });
      });
      void api.GET('/api/v1/invoices/{invoiceUuid}/payments', params).then(({ data, response }) => {
        if (!live() || response.status === 401) return;
        const payments = response.status === 200 ? readPayments(data) : null;
        if (refresh && !payments) return;
        if (payments && shown) {
          const before = new Map(shown.map((payment) => [payment.paymentUuid, payment.state]));
          const lines = payments
            .filter((payment) => before.get(payment.paymentUuid) !== payment.state)
            .map((payment) => t('invoice.paymentStatusChanged', { status: t(statusKey(payment.state, payment.receiptUuid)) }));
          if (lines.length > 0) setChanged(lines);
        }
        if (payments) shown = payments;
        setPaymentsRead(payments ? { kind: 'loaded', payments } : { kind: 'failed' });
      }, () => {
        if (live() && !refresh) setPaymentsRead({ kind: 'failed' });
      });
    };
    // T110 D1: re-read while the document is visible; a hidden tab makes no request, and becoming visible re-reads.
    const start = () => {
      if (timer === undefined) timer = setInterval(read, REFRESH_INTERVAL_MS);
    };
    const stop = () => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        read();
        start();
      } else {
        stop();
      }
    };
    read();
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      current = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // Once, on arrival; the refreshes run inside it (T110 D1).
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
        {changed.map((line, k) => <Text key={k}>{line}</Text>)}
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
      {/* T105 D4: each payment, in the server's order, with its state and - on the forward path - where it stands.
          Only the current step is marked (D2): the server skips steps, so nothing before it is claimed. */}
      {invoice && paymentsRead.kind === 'loaded' && paymentsRead.payments.length > 0 ? (
        <EntryList label={t('invoice.paymentsLabel')}>
          {paymentsRead.payments.map((payment) => (
            <PaymentEntry
              key={payment.paymentUuid}
              state={payment.state}
              reorgedAt={payment.reorgedAt}
              receiptUuid={payment.receiptUuid}
              confirmations={payment.confirmations}
              addressPoisoningFlag={payment.addressPoisoningFlag}
            />
          ))}
        </EntryList>
      ) : null}
    </Screen>
  );
}

/** T105 D4: one payment's status line and, for a forward state, the six steps with this one current. T106 D1/D3: and,
 * whatever its state now, when it was moved back by a chain reorganisation - without naming the state it left, which
 * the payment does not carry. */
function PaymentEntry({ state, reorgedAt, receiptUuid, confirmations, addressPoisoningFlag }: {
  state: PaymentState;
  reorgedAt: string | null;
  receiptUuid: string | null;
  confirmations: number;
  addressPoisoningFlag: boolean;
}) {
  const { t, i18n } = useTranslation();
  const step = state === 'HELD' ? null : FORWARD_PATH.indexOf(state);
  return (
    <>
      {/* T121 D2/D3 (R55, OQ-T121-1 a): the server's flag alone decides, and its warning is read first. */}
      {addressPoisoningFlag ? <Text>{t('invoice.addressPoisoningWarning')}</Text> : null}
      <FieldList>
        <FieldListItem label={t('invoice.paymentStateLabel')}>{t(statusKey(state, receiptUuid))}</FieldListItem>
        {/* T119 D2 (OQ-T119-1 a): the chain's count, only while it decides nothing yet. From FINALIZED on the chain's
            finalized marker decides, and the server's count there is a reset 0 (FU-T119-1), not a measurement. */}
        {COUNTING.includes(state) ? (
          <FieldListItem label={t('invoice.confirmationsLabel')}>{String(confirmations)}</FieldListItem>
        ) : null}
        {reorgedAt !== null ? (
          <FieldListItem label={t('invoice.movedBackLabel')}>
            <Timestamp value={reorgedAt} locale={i18n.language} />
          </FieldListItem>
        ) : null}
      </FieldList>
      {/* T114 D2: an attested payment links its receipt; nothing before ATTESTED does (T112, R33). T115 D3: nor does a
          hold after attestation lose it - the signed record stands (payment L11), and its view shows the hold. */}
      {(state === 'ATTESTED' || state === 'HELD') && receiptUuid !== null ? (
        <TextLink to={`/${RECEIPT_PATH.replace(':id', receiptUuid)}`}>{t('invoice.viewReceipt')}</TextLink>
      ) : null}
      {step === null ? null : (
        <StepList label={t('invoice.paymentStepsLabel')} current={step}>
          {FORWARD_PATH.map((name) => <Fragment key={name}>{t(STEP_KEYS[name])}</Fragment>)}
        </StepList>
      )}
    </>
  );
}
