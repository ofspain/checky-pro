import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import { FieldList, FieldListItem, Heading, Screen, StatusRegion, Text, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { scaleBaseUnits } from './amount';
import { readPayments } from './InvoiceDetailScreen';
import { isInvoiceId } from './invoiceId';
import { statusKey } from './paymentState';

/** The signed receipt (`ReceiptResponse`, `payments.yaml:305`): the fifteen required fields, in the signed order. */
type Receipt = {
  receiptUuid: string; invoiceUuid: string; paymentUuid: string; merchantAccountUuid: string; chain: string;
  txHash: string; tokenContractAddress: string; tokenDecimals: number; amount: string; payToAddress: string;
  fromAddress: string; finalizedAt: string; signature: string; kmsKeyId: string; signedAt: string;
};
type ReceiptRead = { kind: 'loading' } | { kind: 'loaded'; receipt: Receipt } | { kind: 'notFound' } | { kind: 'failed' };
/** T115 D2: the payment's status beside the receipt - known, unknown, or not yet read. */
/** T122 D1: `flagged` is the receipt's own payment's `addressPoisoningFlag` - the receipt carries none. */
type StatusRead = { kind: 'loading' } | { kind: 'known'; line: string; flagged: boolean } | { kind: 'failed' };

const STRINGS = [
  'receiptUuid', 'invoiceUuid', 'paymentUuid', 'merchantAccountUuid', 'chain', 'txHash', 'tokenContractAddress',
  'amount', 'payToAddress', 'fromAddress', 'finalizedAt', 'signature', 'kmsKeyId', 'signedAt',
] as const;
const DIGITS = /^[0-9]+$/;

/** T114 D4. Every field is required and typed; any failure fails the whole read, so no partial receipt is shown. */
function readReceipt(data: unknown): Receipt | null {
  // An array has none of the fourteen string fields, so the check below refuses it too (T114 Phase 7: an `isArray`
  // clause here was a mutant nothing could kill).
  if (typeof data !== 'object' || data === null) return null;
  const body = data as Record<string, unknown>;
  if (STRINGS.some((name) => typeof body[name] !== 'string')) return null;
  const { tokenDecimals, amount } = body;
  if (typeof tokenDecimals !== 'number' || !Number.isInteger(tokenDecimals) || tokenDecimals < 0 || tokenDecimals > 255) return null;
  if (!DIGITS.test(amount as string)) return null;
  return body as unknown as Receipt;
}

/**
 * T114 - R34, L8: an attested payment's signed receipt, at `/app/receipts/:id` (the `receipt.issued` email's target,
 * `design.md:147`). Every signed value is shown as signed (D1); the amount is also shown scaled (R37). Read once (D5).
 */
export function ReceiptScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id = '' } = useParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // D3: a malformed `:id` reads as not found, and nothing is sent.
  const valid = isInvoiceId(id);
  const [read, setRead] = useState<ReceiptRead>(valid ? { kind: 'loading' } : { kind: 'notFound' });
  const [status, setStatus] = useState<StatusRead>({ kind: 'loading' });

  useEffect(() => {
    headingRef.current?.focus();
    if (!valid) return undefined;
    let current = true;
    const api = createPaymentsApi(tabSessionBoundary(navigate));
    // T115 D1: the receipt carries no state, so its payment's is read from its own invoice - once, and only for a
    // receipt that loaded. Whatever the server says is shown (L8); a status it cannot give is said to be unknown.
    const readStatus = (receipt: Receipt) => {
      const params = { params: { path: { invoiceUuid: receipt.invoiceUuid } } };
      void api.GET('/api/v1/invoices/{invoiceUuid}/payments', params).then(({ data, response }) => {
        if (!current || response.status === 401) return;
        const payments = response.status === 200 ? readPayments(data) : null;
        const payment = payments?.find((entry) => entry.paymentUuid === receipt.paymentUuid);
        setStatus(payment
          ? {
            kind: 'known',
            line: t('receipt.paymentStatus', { status: t(statusKey(payment.state, payment.receiptUuid)) }),
            flagged: payment.addressPoisoningFlag,
          }
          : { kind: 'failed' });
      }, () => {
        if (current) setStatus({ kind: 'failed' });
      });
    };
    void api.GET('/api/v1/receipts/{receiptUuid}', { params: { path: { receiptUuid: id } } }).then(({ data, response }) => {
      if (!current || response.status === 401) return;
      // D3: another merchant's receipt is the same 404 as an unknown one (`payments.yaml:106-108`).
      if (response.status === 404) {
        setRead({ kind: 'notFound' });
        return;
      }
      const receipt = response.status === 200 ? readReceipt(data) : null;
      setRead(receipt ? { kind: 'loaded', receipt } : { kind: 'failed' });
      if (receipt) readStatus(receipt);
    }, () => {
      if (current) setRead({ kind: 'failed' });
    });
    return () => {
      current = false;
    };
    // Once, on arrival (D5).
  }, []);

  const receipt = read.kind === 'loaded' ? read.receipt : null;
  return (
    <Screen>
      <Heading ref={headingRef}>{t('receipt.heading')}</Heading>
      <StatusRegion>
        {read.kind === 'loading' ? <Text>{t('receipt.loading')}</Text> : null}
        {read.kind === 'notFound' ? <Text>{t('receipt.notFound')}</Text> : null}
        {read.kind === 'failed' ? <Text>{t('receipt.failed')}</Text> : null}
        {read.kind === 'loaded' && status.kind === 'known' ? <Text>{status.line}</Text> : null}
        {/* T122 D2 (R55, OQ-T122-1 a): the T121 warning, announced: it arrives with the later payment read. */}
        {read.kind === 'loaded' && status.kind === 'known' && status.flagged
          ? <Text>{t('invoice.addressPoisoningWarning')}</Text>
          : null}
        {read.kind === 'loaded' && status.kind === 'failed' ? <Text>{t('receipt.statusFailed')}</Text> : null}
      </StatusRegion>
      {receipt ? (
        <FieldList>
          <FieldListItem label={t('receipt.receiptUuidLabel')}>{receipt.receiptUuid}</FieldListItem>
          <FieldListItem label={t('receipt.invoiceUuidLabel')}>{receipt.invoiceUuid}</FieldListItem>
          <FieldListItem label={t('receipt.paymentUuidLabel')}>{receipt.paymentUuid}</FieldListItem>
          <FieldListItem label={t('receipt.merchantAccountUuidLabel')}>{receipt.merchantAccountUuid}</FieldListItem>
          <FieldListItem label={t('receipt.chainLabel')}>{receipt.chain}</FieldListItem>
          <FieldListItem label={t('receipt.txHashLabel')}>{receipt.txHash}</FieldListItem>
          <FieldListItem label={t('receipt.tokenLabel')}>{receipt.tokenContractAddress}</FieldListItem>
          <FieldListItem label={t('receipt.tokenDecimalsLabel')}>{String(receipt.tokenDecimals)}</FieldListItem>
          <FieldListItem label={t('receipt.amountLabel')}>{scaleBaseUnits(receipt.amount, receipt.tokenDecimals)}</FieldListItem>
          <FieldListItem label={t('receipt.amountBaseUnitsLabel')}>{receipt.amount}</FieldListItem>
          <FieldListItem label={t('receipt.payToLabel')}>{receipt.payToAddress}</FieldListItem>
          <FieldListItem label={t('receipt.fromLabel')}>{receipt.fromAddress}</FieldListItem>
          <FieldListItem label={t('receipt.finalizedAtLabel')}>
            <Timestamp value={receipt.finalizedAt} locale={i18n.language} />
          </FieldListItem>
          <FieldListItem label={t('receipt.signatureLabel')}>{receipt.signature}</FieldListItem>
          <FieldListItem label={t('receipt.kmsKeyIdLabel')}>{receipt.kmsKeyId}</FieldListItem>
          <FieldListItem label={t('receipt.signedAtLabel')}>
            <Timestamp value={receipt.signedAt} locale={i18n.language} />
          </FieldListItem>
        </FieldList>
      ) : null}
    </Screen>
  );
}
