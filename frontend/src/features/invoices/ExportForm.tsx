import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { createPaymentsApi } from '../../api/client';
import { Form, SubmitButton, Text, TextField } from '../../app/ui';
import { accessToken } from '../../auth/accessToken';
import { tabSessionBoundary } from '../../auth/tabSession';

/** What the form needs announced. The list screen owns the one live region and renders the line (D5). */
export type ExportStatus = 'preparing' | 'saved' | 'failed' | null;

type Field = 'from' | 'to';
const REFUSAL_KEYS = { day: 'export.dayInvalid', order: 'export.orderInvalid' } as const;
type Refusals = Partial<Record<Field, keyof typeof REFUSAL_KEYS>>;
const refusalId = (field: Field) => `export-${field}-refused`;

/** A real calendar day, `YYYY-MM-DD`. A day that is not (30 February) does not survive the round trip. */
function isDay(text: string): boolean {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** Saves the bytes as they are. The bearer rules out a plain link: a token never goes in a URL. */
function save(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * T129 - R36: a merchant saves the server's CSV of their attested transactions for a range of UTC days. The request
 * names no merchant: the server scopes it by the bearer. The file is the server's, unchanged, so its amounts are base
 * units beside their `tokenDecimals`, and the form says so. Frozen D1-D8 (`04-frozen-task-brief.md`).
 */
export function ExportForm({ onStatus }: { onStatus: (status: ExportStatus) => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [refused, setRefused] = useState<Refusals>({});
  const [preparing, setPreparing] = useState(false);
  const inFlight = useRef(false);
  const left = useRef(false);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const announce = (status: ExportStatus) => {
    setPreparing(status === 'preparing');
    onStatus(status);
  };

  const submit = () => {
    if (inFlight.current) return;
    const from = fromText.trim();
    const to = toText.trim();
    const refusals: Refusals = {};
    if (!isDay(from)) refusals.from = 'day';
    if (!isDay(to)) refusals.to = 'day';
    // Both are `YYYY-MM-DD` here, so text order is date order.
    if (!refusals.from && !refusals.to && from > to) refusals.to = 'order';
    setRefused(refusals);
    if (refusals.from || refusals.to) {
      announce(null);
      (refusals.from ? fromRef : toRef).current?.focus();
      return;
    }
    inFlight.current = true;
    announce('preparing');
    const asked = accessToken.current();
    void createPaymentsApi(tabSessionBoundary(navigate))
      .GET('/api/v1/exports/transactions', {
        // Both ends are inclusive, and the server keeps microseconds (D2).
        params: { query: { from: `${from}T00:00:00Z`, to: `${to}T23:59:59.999999Z`, format: 'csv' } },
        parseAs: 'blob',
      })
      .then(({ data, response }) => {
        inFlight.current = false;
        if (left.current || response.status === 401) return;
        const csv = response.status === 200 && /^text\/csv\s*(;|$)/i.test(response.headers.get('content-type') ?? '');
        // D6: the file belongs to whoever asked. Another token in the tab means that may no longer be who is here.
        if (!csv || accessToken.current() !== asked) {
          announce('failed');
          return;
        }
        save(data as unknown as Blob, `transactions_${from}_${to}.csv`);
        announce('saved');
      })
      .catch(() => {
        inFlight.current = false;
        if (!left.current) announce('failed');
      });
  };

  const markedBy = (field: Field) => (refused[field]
    ? { 'aria-invalid': true, 'aria-describedby': refusalId(field) } as const
    : {});
  const refusalLine = (field: Field) => {
    const refusal = refused[field];
    return refusal ? <Text id={refusalId(field)}>{t(REFUSAL_KEYS[refusal])}</Text> : null;
  };

  return (
    <Form onSubmit={submit}>
      <Text>{t('export.note')}</Text>
      <TextField ref={fromRef} label={t('export.fromLabel')} value={fromText} onChange={setFromText} {...markedBy('from')} />
      {refusalLine('from')}
      <TextField ref={toRef} label={t('export.toLabel')} value={toText} onChange={setToText} {...markedBy('to')} />
      {refusalLine('to')}
      <SubmitButton aria-busy={preparing ? true : undefined}>{t('export.submit')}</SubmitButton>
    </Form>
  );
}
