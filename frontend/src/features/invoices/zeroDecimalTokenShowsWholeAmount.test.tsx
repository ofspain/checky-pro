/**
 * T133 - R37: **a token with zero decimals shows a whole amount, and takes one.** (`tasks.md:243`)
 *
 * Zero-decimal amounts are already shown in T98-T101, T104 and T131; here each screen is pinned once more under this name.
 * Measured in Phase 0: had `toBaseUnits` accepted a fraction of zeros past the token's decimals, a typed `5.0` at 0
 * decimals would become an invoice for 50, and no case failed. Tests only. Frozen D1, D2 (`04-frozen-task-brief.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH, INVOICES_PATH, RECEIPT_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { toBaseUnits } from './amount';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ roles: ['MERCHANT'], ...claims })}.signature`;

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

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [path] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  for (let i = 0; i < 10; i += 1) await settle();
  return container;
}

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = undefined;
}

function pathnameOf(request: Request): string {
  return new URL(request.url, 'http://localhost').pathname;
}

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(async () => {
  await unmount();
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

/** VERBATIM from the local stack (2026-12-20, T114): a receipt, its payment and its invoice. */
const RECEIPT = {"receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","finalizedAt":"2026-12-19T18:38:01.471480Z","signature":"MEYCIQDCJw4BdYRUaGGhyq86Rxqak5IQf7ukrRrVAwOuv/s3QwIhAIdiKaXlEZFb6tQYGKYA0Ke160JfXL7aVrCnzfHwGuVU","kmsKeyId":"arn:aws:kms:us-east-1:000000000000:key/00000000-0000-4000-8000-000000000001","signedAt":"2026-12-19T18:38:02.373836546Z"};
const PAYMENTS_BODY = [{"paymentUuid":"6d85fef6-3dec-45c8-955a-1eca079b8373","invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","chain":"ETHEREUM","txHash":"0xe8eaa21464a79a47275ce448023d65afa2947224529665cb3517213d38692a42","state":"ATTESTED","confirmations":0,"amount":"1000000","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"fromAddress":"0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266","amountDiscrepancy":null,"addressPoisoningFlag":false,"seenAt":"2026-12-19T18:36:20.880293Z","confirmedAt":null,"finalizedAt":"2026-12-19T18:38:01.471480Z","reorgedAt":null,"attestedAt":"2026-12-19T18:38:03.983269Z","receiptUuid":"72816a12-eb59-48fe-99e6-3dbcc4e4b81f"}];
const INVOICE = {"invoiceUuid":"ae7f6a21-a1e1-4c97-a0cd-f034f517357d","merchantAccountUuid":"2c57dbac-aeeb-4ba1-9d23-4cc29fac47c4","chain":"ETHEREUM","tokenContractAddress":"0x5FbDB2315678afecb367f032d93F642f64180aa3","tokenDecimals":6,"amount":"1000000","payToAddress":"0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465","reference":"t105","state":"PAID","expiresAt":"2026-12-19T19:35:02.834370Z","createdAt":"2026-12-19T18:35:03.875919Z","updatedAt":"2026-12-19T18:38:01.487553Z"};
const ID = INVOICE.invoiceUuid;
const MERCHANT = INVOICE.merchantAccountUuid;

/** Answers each path given; a POST gets `created`. Anything else is a test failure. */
function serve(answers: Record<string, unknown>, created?: unknown): Array<{ method: string; body: unknown }> {
  const sent: Array<{ method: string; body: unknown }> = [];
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const text = request.method === 'POST' ? await request.clone().text() : '';
    sent.push({ method: request.method, body: text === '' ? undefined : JSON.parse(text) });
    const reply = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (request.method === 'POST' && created !== undefined) return reply(201, created);
    const body = answers[pathnameOf(request)];
    if (request.method !== 'GET' || body === undefined) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return reply(200, body);
  });
  retainAccessToken(jwt({ sub: MERCHANT, roles: ['MERCHANT'] }));
  return sent;
}

const fields = (container: HTMLElement) => {
  const lists = container.querySelectorAll('main > dl');
  expect(lists, 'REACHED: the screen shows one field list').toHaveLength(1);
  return Object.fromEntries([...lists[0]!.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]));
};

/** T104's drivers: the input a label names; a typed value; focus, then activate. */
function field(container: HTMLElement, label: string): HTMLInputElement {
  const matches = [...container.querySelectorAll('label')].filter((element) => element.textContent === label);
  expect(matches, `exactly one label reads "${label}"`).toHaveLength(1);
  return container.querySelector<HTMLInputElement>(`#${CSS.escape(matches[0]!.htmlFor)}`)!;
}
async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const markedInvalid = (container: HTMLElement) => [...container.querySelectorAll('form [aria-invalid="true"]')];

/** Fills the create form for `amount` at `decimals` and creates it; returns the amounts sent. */
async function create(amount: string, decimals: string): Promise<{ container: HTMLElement; posted: string[] }> {
  const sent = serve({ '/api/v1/invoices': [] }, { ...INVOICE, state: 'OPEN', amount: '1', tokenDecimals: 0 });
  const C = en.invoiceCreate;
  const container = await arrive(`${APP_BASENAME}/${INVOICES_PATH}`);
  expect(container.querySelector('form'), 'REACHED: the create form').not.toBeNull();
  const chain = [...container.querySelectorAll('fieldset label')].find((label) => label.textContent === C.chainEthereum);
  await act(async () => {
    chain!.querySelector('input')!.click();
  });
  await type(field(container, C.tokenLabel), INVOICE.tokenContractAddress);
  await type(field(container, C.decimalsLabel), decimals);
  await type(field(container, C.amountLabel), amount);
  await type(field(container, C.payToLabel), INVOICE.payToAddress);
  const button = container.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
  await act(async () => {
    button.focus();
  });
  await act(async () => {
    button.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
  const posted = sent.filter((request) => request.method === 'POST').map((request) => (request.body as { amount: string }).amount);
  return { container, posted };
}

describe('zeroDecimalTokenShowsWholeAmount', () => {
  describe('AC1 a zero-decimal amount is shown whole, with its zeros, on every screen', () => {
    it('the list', async () => {
      serve({ '/api/v1/invoices': [{ ...INVOICE, amount: '1200', tokenDecimals: 0 }] });
      const container = await arrive(`${APP_BASENAME}/${INVOICES_PATH}`);
      const shown = [...container.querySelectorAll(`ul[aria-label="${en.invoices.listLabel}"] dt`)]
        .filter((dt) => dt.textContent === en.invoices.amountLabel).map((dt) => dt.nextElementSibling?.textContent);
      expect(shown).toEqual(['1200']);
    });

    it('the detail: Amount, Paid and Short by', async () => {
      serve({
        [`/api/v1/invoices/${ID}`]: { ...INVOICE, state: 'UNDERPAID', amount: '1200', tokenDecimals: 0 },
        [`/api/v1/invoices/${ID}/payments`]: [{
          ...PAYMENTS_BODY[0], state: 'FINALIZED', receiptUuid: null, attestedAt: null, amount: '1000', tokenDecimals: 0, amountDiscrepancy: 'UNDERPAID',
        }],
      });
      const shown = fields(await arrive(`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', ID)}`));
      expect([shown[en.invoices.amountLabel], shown[en.invoice.paidLabel], shown[en.invoice.shortByLabel]]).toEqual(['1200', '1000', '200']);
    });

    it('the receipt: its decimals, its Amount, and the signed base units', async () => {
      serve({
        [`/api/v1/receipts/${RECEIPT.receiptUuid}`]: { ...RECEIPT, amount: '1200', tokenDecimals: 0 },
        [`/api/v1/invoices/${ID}/payments`]: PAYMENTS_BODY,
      });
      const shown = fields(await arrive(`${APP_BASENAME}/${RECEIPT_PATH.replace(':id', RECEIPT.receiptUuid)}`));
      expect([shown[en.receipt.tokenDecimalsLabel], shown[en.receipt.amountLabel], shown[en.receipt.amountBaseUnitsLabel]])
        .toEqual(['0', '1200', '1200']);
    });
  });

  describe('AC2 an amount typed for a zero-decimal token is whole, or refused', () => {
    // `.5` at 0 is refused by the place count whatever the pattern; at 1 only the pattern refuses it (Phase 7).
    const REFUSED: ReadonlyArray<[string, number]> = [['5.', 0], ['5.0', 0], ['5.00', 0], ['5.5', 0], ['2.50', 1], ['.5', 1]];
    it.each([['5', 0, '5'], ['1200', 0, '1200'], ['007', 0, '7'], ['2.5', 1, '25']] as ReadonlyArray<[string, number, string]>)(
      'toBaseUnits: %s at %i is %s', (text, decimals, expected) => {
        expect(toBaseUnits(text, decimals)).toBe(expected);
      },
    );
    it.each(REFUSED)('toBaseUnits: %s at %i is refused, never rounded or shifted', (text, decimals) => {
      expect(toBaseUnits(text, decimals)).toBeNull();
    });

    it.each(REFUSED)('the form: %s at %i decimals marks the amount and sends nothing', async (text, decimals) => {
      const { container, posted } = await create(text, String(decimals));
      expect(markedInvalid(container).map((control) => control.id), 'REACHED: one field refused')
        .toEqual([field(container, en.invoiceCreate.amountLabel).id]);
      expect(posted).toEqual([]);
    });

    it.each([['1200', '0', '1200'], ['2.5', '1', '25']] as const)('CONTROL: the form sends %s at %s decimals as %s', async (text, decimals, expected) => {
      const { container, posted } = await create(text, decimals);
      expect(markedInvalid(container)).toEqual([]);
      expect(posted).toEqual([expected]);
    });
  });

  it('AC3 records T133 in tasks.md', async () => {
    const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
    expect(tasks).toMatch(/133\. \*\*Zero-decimal token\.\*\*[^\n]*Verifies `zeroDecimalTokenShowsWholeAmount`/);
  });
});
