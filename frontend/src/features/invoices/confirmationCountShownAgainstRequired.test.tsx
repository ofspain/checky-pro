/**
 * T120 - R39, as restated (`tasks.md:182`): **the confirmation count, shown WITHOUT a "required" number.** (`tasks.md:224`)
 *
 * Finality is the chain's finalized marker, set by a per-chain policy (crypto-service R6, R7, `agents.md:90`), and the
 * contract carries no threshold. So the count is a bare number: no "of N", no target, nowhere. Test only. Frozen D1-D4.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { REFRESH_INTERVAL_MS } from './paymentState';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const MERCHANT_TOKEN = `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles: ['MERCHANT'] })}.signature`;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let mockFetch: ReturnType<typeof vi.fn<FetchHandler>>;
let mounted: { root: Root; container: HTMLElement } | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(async () => {
  if (mounted) {
    const { root, container } = mounted;
    await act(async () => {
      root.unmount();
    });
    container.remove();
    mounted = undefined;
  }
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

/** VERBATIM from the local stack, T105 Phase 6 (2026-12-19): SEEN, FINALIZED, ATTESTED; the invoice read after (PAID). */
const ID_A = '0c105011-f30c-44dd-ba4a-d167aaf4565f';
const INVOICE = {
  invoiceUuid: ID_A,
  merchantAccountUuid: '55acfd03-eef5-4433-985f-35957cc77d64',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0x0351D859962956c0539C86BEB6cB94720a187b89',
  reference: 't105',
  state: 'PAID',
  expiresAt: '2026-12-19T19:51:41.944635Z',
  createdAt: '2026-12-19T18:51:42.648527Z',
  updatedAt: '2026-12-19T18:51:56.868266Z',
};
const SEEN = {
  paymentUuid: 'f86aec0f-c092-43d4-9ad7-1eb41d00a3c7',
  invoiceUuid: ID_A,
  chain: 'ETHEREUM',
  txHash: '0x61700a087c3664a44e9206f7a8e31b18b388162d50f6f1f8304391ca589a5b32',
  state: 'SEEN',
  confirmations: 2,
  amount: '0',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: null,
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T18:51:48.828850Z',
  confirmedAt: null,
  finalizedAt: null,
  reorgedAt: null,
  attestedAt: null,
  receiptUuid: null,
};
const FINALIZED = {
  ...SEEN,
  state: 'FINALIZED',
  confirmations: 0,
  amount: '1000000',
  fromAddress: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
  finalizedAt: '2026-12-19T18:51:56.856690Z',
};
const ATTESTED = {
  ...FINALIZED,
  state: 'ATTESTED',
  attestedAt: '2026-12-19T18:51:57.095461Z',
  receiptUuid: '101fd719-7004-47df-8346-becb74f5fad1',
};

const ID_B = '8340d632-5a0b-49ed-8f56-1e3cfb6ad363';
const INVOICE_B = {
  invoiceUuid: ID_B,
  merchantAccountUuid: 'd830be92-9979-496d-8863-d4ae1a419b44',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xD66F32A7C2F14b7624de9Eef594081628d3c67F7',
  reference: 't105',
  state: 'OPEN',
  expiresAt: '2026-12-19T20:15:32.037763Z',
  createdAt: '2026-12-19T19:15:32.845947Z',
  updatedAt: '2026-12-19T19:16:00.910303Z',
};
const REORGED_TO_WATCHING = {
  paymentUuid: '48d5d68e-cd58-4934-84f9-0a8f1b3ade63',
  invoiceUuid: ID_B,
  chain: 'ETHEREUM',
  txHash: '0x18d90cbdb7f468cd1dd99050a7d3d3233fcb0071a1a6124aadbe7c6859039e71',
  state: 'WATCHING',
  confirmations: 1,
  amount: '0',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: null,
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T19:15:44.662809Z',
  confirmedAt: null,
  finalizedAt: null,
  reorgedAt: '2026-12-19T19:16:00.794276Z',
  attestedAt: null,
  receiptUuid: null,
};
const ID_C = '08df896c-58c2-4b6c-adde-93ff4fe871ce';
const INVOICE_C = {
  invoiceUuid: ID_C,
  merchantAccountUuid: '6f514eab-7a14-422e-a4cb-f5e62eecfa7a',
  chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  amount: '1000000',
  payToAddress: '0xaee5D57d44Cca4226ABA60Bcae0554D163e1274d',
  reference: 't105',
  state: 'HELD',
  expiresAt: '2026-12-19T21:05:02.004662Z',
  createdAt: '2026-12-19T20:05:03.273577Z',
  updatedAt: '2026-12-19T20:05:23.330688Z',
};
const HELD_AFTER_FINALIZED = {
  paymentUuid: '60af2938-4832-41d4-b0b1-7e9806a5dcaf',
  invoiceUuid: ID_C,
  chain: 'ETHEREUM',
  txHash: '0xd11e0aa63ad16dbb424f78d5c0d83ab65ce834cce083415c0324e60d6ae2af53',
  state: 'HELD',
  confirmations: 0,
  amount: '1000000',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
  tokenDecimals: 6,
  fromAddress: '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc',
  amountDiscrepancy: null,
  addressPoisoningFlag: false,
  seenAt: '2026-12-19T20:05:13.208328Z',
  confirmedAt: null,
  finalizedAt: '2026-12-19T20:05:23.168938Z',
  reorgedAt: null,
  attestedAt: null,
  receiptUuid: null,
};
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
type Answer = () => Promise<Response>;
const ok = (body: unknown): Answer => async () => json(200, body);
const status = (code: number): Answer => async () => json(code, { type: 'about:blank', title: 'x', status: code });
const reject: Answer = async () => {
  throw new TypeError('Failed to fetch');
};
/** One read cycle's two answers. A script's last step repeats. */
type Step = { invoice: Answer; payments: Answer };
const step = (invoice: unknown, payments: unknown): Step => ({ invoice: ok(invoice), payments: ok(payments) });

let visibility: DocumentVisibilityState = 'visible';
const setVisibility = async (value: DocumentVisibilityState) => {
  visibility = value;
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (let i = 0; i < 10; i += 1) await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});
afterEach(() => {
  vi.useRealTimers();
});

const invoiceGets = (id: string) => mockFetch.mock.calls
  .filter(([input]) => new URL((input as Request).url).pathname === `/api/v1/invoices/${id}`).length;

async function open(id: string, script: Step[]): Promise<HTMLElement> {
  let cycle = -1;
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === `/api/v1/invoices/${id}`) {
      cycle += 1;
      return script[Math.min(cycle, script.length - 1)]!.invoice();
    }
    if (request.method === 'GET' && path === `/api/v1/invoices/${id}/payments`) {
      return script[Math.min(cycle, script.length - 1)]!.payments();
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
  retainAccessToken(MERCHANT_TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', id)}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  for (let i = 0; i < 10; i += 1) await settle();
  expect(container.querySelector('main > dl'), 'REACHED: the invoice rendered').not.toBeNull();
  return container;
}

const tick = async () => {
  await act(async () => {
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
  });
  for (let i = 0; i < 10; i += 1) await settle();
};

/** BUILT: the T105 invoice as it read before payment, OPEN. */
const INVOICE_A_OPEN = { ...INVOICE, state: 'OPEN', updatedAt: INVOICE.createdAt };
/** BUILT: CREATED is never entered live (FU-T105-1). */
const BUILT_CREATED = { ...SEEN, state: 'CREATED', confirmations: 0, seenAt: null };
/** BUILT: CONFIRMING is never entered live (FU-T105-1). */
const BUILT_CONFIRMING = { ...SEEN, state: 'CONFIRMING', confirmations: 3, confirmedAt: '2026-12-19T18:51:52.000000Z' };
const VIOLATING_RECEIPT = '0f0f0f0f-1111-4222-8333-444444444444';
/** CONTRACT-VIOLATING: a receiptUuid before ATTESTED. The SPA must not trust it. */
const withReceipt = <T extends object>(body: T) => ({ ...body, receiptUuid: VIOLATING_RECEIPT });

const exposed = (root: Element) =>
  [root.textContent ?? '', ...[root, ...root.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.value))]
    .join(' ');
const receiptRequests = () => mockFetch.mock.calls
  .filter(([input]) => new URL((input as Request).url).pathname.startsWith('/api/v1/receipts/')).length;
const statusText = (container: HTMLElement) =>
  [...container.querySelectorAll('dt')].find((dt) => dt.textContent === en.invoice.paymentStateLabel)?.nextElementSibling?.textContent;

const P = en.paymentState;
// The words are T105's (FINALIZED) and T111's (HELD) - cited, not restated.
const counts = (container: HTMLElement) => [...container.querySelectorAll('dt')]
  .filter((dt) => dt.textContent === en.invoice.confirmationsLabel)
  .map((dt) => dt.nextElementSibling?.textContent);
const regionLines = (container: HTMLElement) => [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);
const shown = (payment: unknown) => open(ID_A, [step(INVOICE_A_OPEN, [payment])]);

/** BUILT: Tron is the chain whose policy (about 19 confirmations, crypto R7) would tempt an "of 19". The live data
 * holds no Tron payment. */
const TRON_SEEN = { ...SEEN, chain: 'TRON', confirmations: 7 };
const entryOf = (container: HTMLElement) => {
  const entry = container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`);
  expect(entry, 'REACHED: a payment entry').not.toBeNull();
  return entry!;
};
/** The entry's words, each text node apart: `textContent` would run "Confirmations" into "2" ("Confirmations2"),
 * leaving no word boundary for a threshold word to be found at (MEASURED in Phase 7: "required1" slipped through). */
const undated = (entry: Element) => {
  const copy = entry.cloneNode(true) as Element;
  copy.querySelectorAll('time').forEach((time) => time.remove());
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  const words: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) words.push(node.textContent ?? '');
  return words.join(' ');
};
const THRESHOLD = /\b(required|target|remaining|needed|threshold)\b/i;
const OF_N = /\bof\s+\d+|\d+\s*\/\s*\d+/i;
const BODIES: ReadonlyArray<[string, Record<string, unknown>]> = [
  ['WATCHING after a reorg (live, Ethereum)', REORGED_TO_WATCHING],
  ['SEEN (live, Ethereum)', SEEN],
  ['CONFIRMING (built, Ethereum)', BUILT_CONFIRMING],
  ['SEEN (built, Tron)', TRON_SEEN],
];

describe('confirmationCountShownAgainstRequired', () => {
  describe('AC1 the field is the count alone (D1)', () => {
    it.each(BODIES)('%s', async (_name, payment) => {
      const container = await shown(payment);
      expect(counts(container)).toEqual([String(payment.confirmations)]);
    });
  });

  describe('AC2 the entry names no threshold (D2)', () => {
    it.each(BODIES)('%s', async (_name, payment) => {
      const container = await shown(payment);
      expect(counts(container), 'REACHED').toEqual([String(payment.confirmations)]);
      const text = undated(entryOf(container));
      expect(text).not.toMatch(THRESHOLD);
      expect(text).not.toMatch(OF_N);
      expect(text.match(/\d+/g), 'the only number is the count').toEqual([String(payment.confirmations)]);
    });
  });

  describe('AC3 the catalogue holds no threshold copy (D3)', () => {
    it('no string names a required, target or remaining count, and none is an "N of M" template', async () => {
      const source = (await readFile(join(srcDir, 'i18n', 'catalogue.ts'), 'utf8'))
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(source, 'REACHED: the label is there').toContain('confirmationsLabel:');
      // Every catalogue entry about confirmations (not the unrelated confirm-dialog copy), by its key or its words.
      const about = Object.entries(en)
        .flatMap(([group, lines]) => Object.entries(lines as Record<string, string>).map(([key, line]) => [`${group}.${key}`, line]))
        .filter(([key, line]) => /confirmation/i.test(key!) || /confirmation/i.test(line!));
      expect(about.map(([key]) => key), 'REACHED: the label is among them').toContain('invoice.confirmationsLabel');
      expect(about.filter(([, line]) => THRESHOLD.test(line!))).toEqual([]);
      // "N of M" templates exist (pagination: "Page {{page}} of {{pages}}"); none is about confirmations.
      expect(about.filter(([, line]) => /\}\}\s*(of|\/)\s*\{\{/i.test(line!))).toEqual([]);
      expect(source).not.toMatch(/(required|target|remaining|needed)Confirmations|confirmations(Required|Target|Remaining|Needed)/i);
    });
  });

  describe('AC4 the contract offers no threshold (D4)', () => {
    it('PaymentResponse\'s confirmation keys are exactly confirmations and confirmedAt', async () => {
      const yaml = await readFile(join(srcDir, '..', '..', 'contracts', 'api', 'payments.yaml'), 'utf8');
      const start = yaml.indexOf('\n    PaymentResponse:\n');
      expect(start, 'REACHED: the schema').toBeGreaterThan(-1);
      const rest = yaml.slice(start + 1);
      const next = rest.slice(1).search(/\n    [A-Za-z]/);
      const block = next === -1 ? rest : rest.slice(0, next + 1);
      const props = block.slice(block.indexOf('\n      properties:\n'));
      const keys = [...props.matchAll(/^ {8}([A-Za-z]+):/gm)].map((m) => m[1]!);
      expect(keys, 'REACHED: the properties').toContain('paymentUuid');
      expect(keys.filter((key) => /confirm/i.test(key))).toEqual(['confirmations', 'confirmedAt']);
      expect(keys.filter((key) => THRESHOLD.test(key.replace(/([A-Z])/g, ' $1')))).toEqual([]);
    });
  });

  describe('AC5 record', () => {
    it('records T120 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/120\. \*\*Confirmation count\.\*\* The confirmation count shows against the required count\. Verifies `confirmationCountShownAgainstRequired`/);
    });
  });
});
