/**
 * T113 - R33: **FINALIZED shows "finalized, receipt pending".** (`tasks.md:214`)
 *
 * Six cases already pin FINALIZED's words (T113 00 §1), but T105's pin was typed by hand from the spec. Here the phrase
 * is READ from R33 and `agents.md:75` at test time, so neither the spec nor the catalogue can drift alone. The
 * extraction isolates R33's own bullet and agents.md's own sentence first: a whole-file quote match pairs quotes across
 * paragraphs (measured, T113 04 §1). Frozen D1-D3.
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

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

/**
 * VERBATIM from the local stack (2026-12-19, Phase 6): one invoice paid with 1.0 of the local token, its payments read
 * polled every 250 ms through SEEN, FINALIZED and ATTESTED; the invoice read after. `amount` is "0" at SEEN, against the
 * contract's "null until finality" (FU-T105-1), and `confirmations` is 0 from FINALIZED on.
 */
const ID = '0c105011-f30c-44dd-ba4a-d167aaf4565f';
const INVOICE = {
  invoiceUuid: ID,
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
  invoiceUuid: ID,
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
const PAYMENTS = `/api/v1/invoices/${ID}/payments`;
const pathnameOf = (request: Request) => new URL(request.url, 'http://localhost').pathname;

async function detail(payments: unknown): Promise<HTMLElement> {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = pathnameOf(request);
    if (request.method === 'GET' && path === `/api/v1/invoices/${ID}`) return ok(INVOICE);
    if (request.method === 'GET' && path === PAYMENTS) return ok(payments);
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
  retainAccessToken(MERCHANT_TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', ID)}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  for (let i = 0; i < 10; i += 1) await settle();
  // REACHED: the invoice itself rendered, so every absence below is about the payments, not a blank screen.
  expect(container.querySelector('main > dl'), 'the invoice rendered').not.toBeNull();
  return container;
}

const specDir = join(srcDir, '..', '..', 'spec', 'frontend');
const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();
/** Exactly one match of `pattern` in `text`, else the case fails here and says what it found. */
function only(text: string, pattern: RegExp, what: string): string {
  const found = [...text.matchAll(pattern)].map((m) => m[1]!);
  expect(found, `${what}: exactly one`).toHaveLength(1);
  return found[0]!;
}
async function phrases(): Promise<{ r33: string; agents: string }> {
  const requirements = await readFile(join(specDir, 'requirements.md'), 'utf8');
  const agents = await readFile(join(specDir, 'agents.md'), 'utf8');
  const bullet = only(requirements, /^- (R33\.[\s\S]*?)(?=\n- R)/gm, "R33's bullet");
  const sentence = only(collapse(agents), /(`FINALIZED` is shown as "[^"]*")/g, "agents.md's FINALIZED sentence");
  return {
    r33: collapse(only(bullet, /"([^"]*)"/g, "R33's quoted phrase")),
    agents: collapse(only(sentence, /"([^"]*)"/g, "agents.md's quoted phrase")),
  };
}
const sentenceCase = (phrase: string) => phrase.charAt(0).toUpperCase() + phrase.slice(1);

describe('finalizedShowsReceiptPendingCopy', () => {
  describe('AC1 the words are the spec\'s', () => {
    it('R33 and agents.md quote one phrase, the same one, and it says the receipt is pending', async () => {
      const { r33, agents } = await phrases();
      expect(r33).toBe(agents);
      expect(r33).toContain('receipt pending');
    });

    it('the catalogue is that phrase in sentence case, nothing else changed', async () => {
      const { r33 } = await phrases();
      expect(en.paymentState.finalizedStatus).toBe(sentenceCase(r33));
    });
  });

  describe('AC2 the live FINALIZED payment renders them', () => {
    it('one Status field, reading exactly the spec\'s phrase in sentence case', async () => {
      const { r33 } = await phrases();
      const container = await detail([FINALIZED]);
      const entry = container.querySelector(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`);
      const statusTerms = [...entry!.querySelectorAll('dt')].filter((dt) => dt.textContent === en.invoice.paymentStateLabel);
      expect(statusTerms).toHaveLength(1);
      expect(statusTerms[0]!.nextElementSibling?.textContent).toBe(sentenceCase(r33));
    });
  });

  describe('AC3 record', () => {
    it('records T113 in tasks.md', async () => {
      const tasks = await readFile(join(specDir, 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/113\. \*\*Finalized copy\.\*\* FINALIZED shows "finalized, receipt pending"\. Verifies `finalizedShowsReceiptPendingCopy`/);
    });
  });
});
