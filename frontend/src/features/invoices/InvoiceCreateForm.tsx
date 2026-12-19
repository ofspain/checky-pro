import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import { INVOICE_DETAIL_PATH } from '../../app/routes';
import { ChoiceGroup, ChoiceOption, Form, SubmitButton, Text, TextField } from '../../app/ui';
import { tabSessionBoundary } from '../../auth/tabSession';
import { toBaseUnits } from './amount';
import { isInvoiceId } from './invoiceId';

const CHAINS = ['ETHEREUM', 'TRON'] as const;
type Chain = (typeof CHAINS)[number];
const CHAIN_KEYS = { ETHEREUM: 'invoiceCreate.chainEthereum', TRON: 'invoiceCreate.chainTron' } as const;

/** The fields, in the order they are shown and the order a refusal moves focus through. */
type Field = 'chain' | 'token' | 'decimals' | 'amount' | 'payTo' | 'reference';
const FIELDS: readonly Field[] = ['chain', 'token', 'decimals', 'amount', 'payTo', 'reference'];
const REFUSAL_KEYS = {
  chain: 'invoiceCreate.chainRequired',
  token: 'invoiceCreate.tokenRequired',
  decimals: 'invoiceCreate.decimalsInvalid',
  amount: 'invoiceCreate.amountInvalid',
  payTo: 'invoiceCreate.payToRequired',
  reference: 'invoiceCreate.referenceTooLong',
} as const;
/** D6: the contract's field names, mapped to the form's. Anything else the server names marks nothing. */
const VIOLATION_FIELDS: Readonly<Record<string, Field>> = {
  chain: 'chain',
  tokenContractAddress: 'token',
  tokenDecimals: 'decimals',
  amount: 'amount',
  payToAddress: 'payTo',
  reference: 'reference',
};
const refusalId = (field: Field) => `invoice-create-${field}-refused`;

/** What the form needs announced. The list screen owns the one live region and renders the line (D7). */
export type CreateStatus = 'creating' | 'notCreated' | null;

/** D3: a whole number 0-255, no sign, no leading zero, no spaces. Three digits at most, so `Number` is exact. */
function readDecimals(text: string): number | null {
  if (!/^(0|[1-9][0-9]{0,2})$/.test(text)) return null;
  const decimals = Number(text);
  return decimals <= 255 ? decimals : null;
}

/** The field names a 400 body's `violations` carry, read defensively: anything malformed names nothing. */
function violatedFields(data: unknown): Field[] {
  if (typeof data !== 'object' || data === null) return [];
  const { violations } = data as { violations?: unknown };
  if (!Array.isArray(violations)) return [];
  const fields: Field[] = [];
  for (const violation of violations as unknown[]) {
    if (typeof violation !== 'object' || violation === null) continue;
    const { field } = violation as { field?: unknown };
    const mapped = typeof field === 'string' && Object.hasOwn(VIOLATION_FIELDS, field) ? VIOLATION_FIELDS[field] : undefined;
    if (mapped && !fields.includes(mapped)) fields.push(mapped);
  }
  return fields;
}

/** The new invoice's id from a 201 body, or null. */
function createdId(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const { invoiceUuid } = data as { invoiceUuid?: unknown };
  return typeof invoiceUuid === 'string' && isInvoiceId(invoiceUuid) ? invoiceUuid : null;
}

/**
 * T104 - R31, L6: a merchant creates an invoice, and every byte goes through the generated client. The amount is
 * typed as a decimal and sent as the base-unit string (`toBaseUnits`, string shifting, L7). Refusals are the form's own
 * words, never the server's. One submission at a time. Frozen D1-D11 (`04-human-approval.md`), except D9: L14 lists the
 * route set verbatim and `invoices/new` is not in it, so the form sits on the list screen (05 §2).
 *
 * It renders no live region of its own: the list screen has one, and a second would split what is announced. The
 * screen passes `onStatus` and renders the line.
 */
export function InvoiceCreateForm({ onStatus, onCreated }: {
  onStatus: (status: CreateStatus) => void;
  /** D8's fallback: created, but the body named no id the detail screen would accept, so the list reads again. */
  onCreated: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const chainRef = useRef<HTMLInputElement>(null);
  const tokenRef = useRef<HTMLInputElement>(null);
  const decimalsRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const payToRef = useRef<HTMLInputElement>(null);
  const referenceRef = useRef<HTMLInputElement>(null);
  const refs = { chain: chainRef, token: tokenRef, decimals: decimalsRef, amount: amountRef, payTo: payToRef, reference: referenceRef };

  const [chain, setChain] = useState<Chain | null>(null);
  const [token, setToken] = useState('');
  const [decimalsText, setDecimalsText] = useState('');
  const [amountText, setAmountText] = useState('');
  const [payTo, setPayTo] = useState('');
  const [reference, setReference] = useState('');
  const [refused, setRefused] = useState<readonly Field[]>([]);
  const [creating, setCreating] = useState(false);
  const inFlight = useRef(false);
  const announce = (status: CreateStatus) => {
    setCreating(status === 'creating');
    onStatus(status);
  };

  const refuse = (fields: readonly Field[]) => {
    setRefused(fields);
    const first = FIELDS.find((field) => fields.includes(field));
    if (first) refs[first].current?.focus();
  };

  const submit = () => {
    if (inFlight.current) return;
    const decimals = readDecimals(decimalsText.trim());
    const baseUnits = decimals === null ? null : toBaseUnits(amountText.trim(), decimals);
    const trimmedReference = reference.trim();
    const local: Field[] = [];
    if (chain === null) local.push('chain');
    if (token.trim() === '') local.push('token');
    if (decimals === null) local.push('decimals');
    if (baseUnits === null) local.push('amount');
    if (payTo.trim() === '') local.push('payTo');
    if (trimmedReference.length > 140) local.push('reference');
    if (local.length > 0 || chain === null || decimals === null || baseUnits === null) {
      announce(null);
      refuse(local);
      return;
    }
    setRefused([]);
    inFlight.current = true;
    announce('creating');
    const body = {
      chain,
      tokenContractAddress: token.trim(),
      tokenDecimals: decimals,
      amount: baseUnits,
      payToAddress: payTo.trim(),
      ...(trimmedReference === '' ? {} : { reference: trimmedReference }),
    };
    void createPaymentsApi(tabSessionBoundary(navigate))
      .POST('/api/v1/invoices', { body })
      .then(({ data, error, response }) => {
        inFlight.current = false;
        if (response.status === 401) return;
        if (response.status === 201) {
          const id = createdId(data);
          if (id) {
            navigate(`/${INVOICE_DETAIL_PATH.replace(':id', id)}`);
            return;
          }
          // D8: created, but with no id to land on. The form sits on the list, so the list reads again.
          announce(null);
          onCreated();
          return;
        }
        announce('notCreated');
        if (response.status === 400) refuse(violatedFields(error));
      }, () => {
        inFlight.current = false;
        announce('notCreated');
      });
  };

  const markedBy = (field: Field) => (refused.includes(field)
    ? { 'aria-invalid': true, 'aria-describedby': refusalId(field) } as const
    : {});
  const refusalLine = (field: Field) => (refused.includes(field)
    ? <Text id={refusalId(field)}>{t(REFUSAL_KEYS[field])}</Text> : null);

  return (
    <Form onSubmit={submit}>
      <ChoiceGroup legend={t('invoiceCreate.chainLegend')} {...markedBy('chain')}>
        {CHAINS.map((value, k) => (
          <ChoiceOption
            key={value}
            ref={k === 0 ? chainRef : undefined}
            name="invoice-create-chain"
            value={value}
            label={t(CHAIN_KEYS[value])}
            checked={chain === value}
            onChange={() => setChain(value)}
          />
        ))}
      </ChoiceGroup>
      {refusalLine('chain')}
      <TextField ref={tokenRef} label={t('invoiceCreate.tokenLabel')} value={token} onChange={setToken} {...markedBy('token')} />
      {refusalLine('token')}
      <TextField ref={decimalsRef} label={t('invoiceCreate.decimalsLabel')} value={decimalsText} onChange={setDecimalsText} {...markedBy('decimals')} />
      {refusalLine('decimals')}
      <TextField ref={amountRef} label={t('invoiceCreate.amountLabel')} value={amountText} onChange={setAmountText} {...markedBy('amount')} />
      {refusalLine('amount')}
      <TextField ref={payToRef} label={t('invoiceCreate.payToLabel')} value={payTo} onChange={setPayTo} {...markedBy('payTo')} />
      {refusalLine('payTo')}
      <TextField ref={referenceRef} label={t('invoiceCreate.referenceLabel')} value={reference} onChange={setReference} {...markedBy('reference')} />
      {refusalLine('reference')}
      <SubmitButton aria-busy={creating ? true : undefined}>{t('invoiceCreate.submit')}</SubmitButton>
    </Form>
  );
}
