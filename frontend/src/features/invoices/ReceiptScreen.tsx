import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import { FieldList, FieldListItem, Heading, Screen, StatusRegion, Text, Timestamp } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { scaleBaseUnits } from './amount';
import { isInvoiceId } from './invoiceId';

/** The signed receipt (`ReceiptResponse`, `payments.yaml:305`): the fifteen required fields, in the signed order. */
type Receipt = {
  receiptUuid: string; invoiceUuid: string; paymentUuid: string; merchantAccountUuid: string; chain: string;
  txHash: string; tokenContractAddress: string; tokenDecimals: number; amount: string; payToAddress: string;
  fromAddress: string; finalizedAt: string; signature: string; kmsKeyId: string; signedAt: string;
};
type ReceiptRead = { kind: 'loading' } | { kind: 'loaded'; receipt: Receipt } | { kind: 'notFound' } | { kind: 'failed' };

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

  useEffect(() => {
    headingRef.current?.focus();
    if (!valid) return undefined;
    let current = true;
    const api = createPaymentsApi(tabSessionBoundary(navigate));
    void api.GET('/api/v1/receipts/{receiptUuid}', { params: { path: { receiptUuid: id } } }).then(({ data, response }) => {
      if (!current || response.status === 401) return;
      // D3: another merchant's receipt is the same 404 as an unknown one (`payments.yaml:106-108`).
      if (response.status === 404) {
        setRead({ kind: 'notFound' });
        return;
      }
      const receipt = response.status === 200 ? readReceipt(data) : null;
      setRead(receipt ? { kind: 'loaded', receipt } : { kind: 'failed' });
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
