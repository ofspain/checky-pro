/**
 * T110 - R32: **a state change appears without a page reload.** (`tasks.md:208`)
 *
 * The open, visible detail screen re-reads its invoice and payments every REFRESH_INTERVAL_MS (OQ-T110-1 a; the
 * notification stream carries only payment.seen and payment.finalized, so it could not reach ATTESTED, HELD or a reorg).
 * A stale cycle never overwrites a newer one; a failed refresh keeps the last good view; a hidden tab makes no request
 * and becoming visible re-reads at once; nothing runs after unmount; each changed payment status is announced
 * (OQ-T110-2 a), never on arrival; no refresh moves focus. Frozen D1-D6 (`04-human-approval.md`).
 *
 * Fake timers fake ONLY setInterval/clearInterval: the screen's one timer. The bodies are live (T105, T106, T108
 * captures), each scripted in the order the server produced them; built ones are labelled.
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
/** BUILT: the T105 invoice as it read before payment, OPEN (the only field the payment changed besides `updatedAt`). */
const INVOICE_A_OPEN = { ...INVOICE, state: 'OPEN', updatedAt: INVOICE.createdAt };
/** BUILT: the T106 payment as it read before the reorg - SEEN, nothing moved back (T106 00 §2's first poll). */
const BEFORE_REORG = { ...REORGED_TO_WATCHING, state: 'SEEN', reorgedAt: null };
/** BUILT: the T108 payment and invoice before the hold - SEEN, OPEN (T108 00 §2's first poll). */
const BEFORE_HOLD = { ...HELD_AFTER_FINALIZED, state: 'SEEN', confirmations: 1, amount: '0', fromAddress: null, finalizedAt: null };
const INVOICE_C_OPEN = { ...INVOICE_C, state: 'OPEN', updatedAt: INVOICE_C.createdAt };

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

const P = en.paymentState;
const S = en.invoices;
const fieldValue = (dl: Element, label: string) =>
  [...dl.querySelectorAll(':scope > div > dt, :scope > dt')].find((dt) => dt.textContent === label)?.nextElementSibling?.textContent;
const invoiceState = (container: HTMLElement) => fieldValue(container.querySelector('main > dl')!, S.stateLabel);
const statuses = (container: HTMLElement) =>
  [...container.querySelectorAll(`ul[aria-label="${en.invoice.paymentsLabel}"] > li`)]
    .map((li) => fieldValue(li.querySelector('dl')!, en.invoice.paymentStateLabel));
const regionLines = (container: HTMLElement) =>
  [...container.querySelectorAll('[role="status"] p')].map((p) => p.textContent);
const announced = (status: string) => en.invoice.paymentStatusChanged.replace('{{status}}', status);

describe('paymentStateUpdatesWithoutReload', () => {
  describe('AC1 a state change appears without a reload', () => {
    it('SEEN -> FINALIZED -> ATTESTED on successive reads, and the invoice follows from Open to Paid', async () => {
      const container = await open(ID_A, [step(INVOICE_A_OPEN, [SEEN]), step(INVOICE_A_OPEN, [FINALIZED]), step(INVOICE, [ATTESTED])]);
      const heading = container.querySelector('h1');
      expect([statuses(container), invoiceState(container)]).toEqual([[P.seen], S.stateOpen]);
      await tick();
      expect([statuses(container), invoiceState(container)]).toEqual([[P.finalizedStatus], S.stateOpen]);
      await tick();
      expect([statuses(container), invoiceState(container)]).toEqual([[P.attested], S.statePaid]);
      expect(container.querySelector('h1'), 'the same screen, not a reload').toBe(heading);
    });

    it('a reorg appears: SEEN, then Watching with the move back (live T106 body)', async () => {
      const container = await open(ID_B, [step(INVOICE_B, [BEFORE_REORG]), step(INVOICE_B, [REORGED_TO_WATCHING])]);
      expect(container.textContent).not.toContain(en.invoice.movedBackLabel);
      await tick();
      expect(statuses(container)).toEqual([P.watching]);
      expect(container.textContent).toContain(en.invoice.movedBackLabel);
    });

    it('a hold appears: SEEN and Open, then On hold for both (live T108 bodies)', async () => {
      const container = await open(ID_C, [step(INVOICE_C_OPEN, [BEFORE_HOLD]), step(INVOICE_C, [HELD_AFTER_FINALIZED])]);
      await tick();
      expect([statuses(container), invoiceState(container)]).toEqual([[P.heldNoReceipt], S.stateHeld]);
    });
  });

  describe('AC2 a refresh that fails changes nothing; the next good one applies', () => {
    it('a network failure, a 404, a 500 and a body the reader rejects each keep the last good view, with no message', async () => {
      const bad = { invoice: ok({ invoiceUuid: ID_A }), payments: ok([{ ...SEEN, state: 'NOPE' }]) };
      const container = await open(ID_A, [
        step(INVOICE_A_OPEN, [SEEN]),
        { invoice: reject, payments: reject },
        { invoice: status(404), payments: status(404) },
        { invoice: status(500), payments: status(500) },
        bad,
        step(INVOICE, [ATTESTED]),
      ]);
      for (let k = 0; k < 4; k += 1) {
        await tick();
        expect([statuses(container), invoiceState(container), regionLines(container)], `refresh ${k + 1}`)
          .toEqual([[P.seen], S.stateOpen, []]);
      }
      await tick();
      expect([statuses(container), invoiceState(container)]).toEqual([[P.attested], S.statePaid]);
    });

    it('a slow older read never overwrites a newer one', async () => {
      let release: (() => void) | undefined;
      const slow = <T,>(body: T): Answer => () => new Promise((resolve) => {
        release = () => resolve(json(200, body));
      });
      const container = await open(ID_A, [
        step(INVOICE_A_OPEN, [SEEN]),
        { invoice: ok(INVOICE_A_OPEN), payments: slow([SEEN]) },
        step(INVOICE, [ATTESTED]),
      ]);
      await tick();
      await tick();
      expect(statuses(container)).toEqual([P.attested]);
      await act(async () => {
        release!();
      });
      for (let i = 0; i < 10; i += 1) await settle();
      expect(statuses(container), 'the older answer, arriving last, is dropped').toEqual([P.attested]);
    });
  });

  describe('AC3 only while open and visible', () => {
    it('a hidden tab makes no request; becoming visible re-reads at once', async () => {
      const container = await open(ID_A, [step(INVOICE_A_OPEN, [SEEN]), step(INVOICE, [ATTESTED])]);
      expect(invoiceGets(ID_A)).toBe(1);
      await setVisibility('hidden');
      await tick();
      await tick();
      expect(invoiceGets(ID_A), 'hidden: nothing sent').toBe(1);
      expect(statuses(container)).toEqual([P.seen]);
      await setVisibility('visible');
      expect(invoiceGets(ID_A), 'visible: read at once').toBe(2);
      expect(statuses(container)).toEqual([P.attested]);
      await tick();
      expect(invoiceGets(ID_A), 'and the interval resumes').toBe(3);
    });

    it('after the screen is left, nothing is sent', async () => {
      await open(ID_A, [step(INVOICE_A_OPEN, [SEEN])]);
      await tick();
      expect(invoiceGets(ID_A), 'REACHED: the interval runs').toBe(2);
      const { root, container } = mounted!;
      await act(async () => {
        root.unmount();
      });
      container.remove();
      mounted = undefined;
      await tick();
      await tick();
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(invoiceGets(ID_A)).toBe(2);
      expect(mockFetch).toHaveBeenCalledTimes(4);
    });
  });

  describe('AC4 announced on change, never on arrival; focus kept', () => {
    it('nothing is announced on arrival; a change is, once; an unchanged refresh leaves the line alone', async () => {
      const container = await open(ID_A, [step(INVOICE_A_OPEN, [SEEN]), step(INVOICE_A_OPEN, [FINALIZED]), step(INVOICE_A_OPEN, [FINALIZED]), step(INVOICE, [ATTESTED])]);
      expect(regionLines(container)).toEqual([]);
      await tick();
      expect(regionLines(container)).toEqual([announced(P.finalizedStatus)]);
      const line = container.querySelector('[role="status"] p');
      await tick();
      expect(container.querySelector('[role="status"] p'), 'unchanged: the same line, not re-announced').toBe(line);
      await tick();
      expect(regionLines(container)).toEqual([announced(P.attested)]);
    });

    it('two payments: only the changed one is announced; a new payment is announced', async () => {
      const other = { ...SEEN, paymentUuid: 'aaaaaaaa-0000-4000-8000-000000000001' };
      const third = { ...SEEN, paymentUuid: 'aaaaaaaa-0000-4000-8000-000000000002' };
      const container = await open(ID_A, [
        step(INVOICE_A_OPEN, [SEEN, other]),
        step(INVOICE_A_OPEN, [FINALIZED, other]),
        step(INVOICE_A_OPEN, [FINALIZED, other, third]),
      ]);
      await tick();
      expect(regionLines(container)).toEqual([announced(P.finalizedStatus)]);
      await tick();
      expect(regionLines(container)).toEqual([announced(P.seen)]);
    });

    it('no refresh moves focus, changed or not', async () => {
      const container = await open(ID_A, [step(INVOICE_A_OPEN, [SEEN]), step(INVOICE_A_OPEN, [SEEN]), step(INVOICE, [ATTESTED])]);
      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);
      elsewhere.focus();
      expect(document.activeElement).toBe(elsewhere);
      await tick();
      await tick();
      expect(statuses(container), 'REACHED: the change applied').toEqual([P.attested]);
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });
  });

  describe('AC5 record', () => {
    it('records T110 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/110\. \*\*Live state update\.\*\* A state change appears without a page reload\. Verifies `paymentStateUpdatesWithoutReload`/);
    });
  });
});
