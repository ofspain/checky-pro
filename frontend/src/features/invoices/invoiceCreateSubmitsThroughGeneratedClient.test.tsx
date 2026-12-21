/**
 * T104 - R31, L6: **a merchant creates an invoice, and every byte goes through the generated client.** (`tasks.md:199`)
 *
 * The form sits on the invoices screen (05 §2.2: L14 lists the route set verbatim and has no create path). A chain is a
 * native radio group (`ChoiceGroup` + `ChoiceOption`, OQ-T104-1); the amount is typed as a decimal and sent as the
 * base-unit digit string `toBaseUnits` builds by string shifting (L7). Local refusals send nothing; a 400's violation
 * FIELDS choose which of our own lines to show and its messages are never shown; every other answer is one
 * not-created line. One submission at a time. Frozen D1-D11 (`04-human-approval.md`), deviations in 05 §2.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICE_DETAIL_PATH, INVOICES_PATH, SIGN_IN_PATH } from '../../app/routes';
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
const MERCHANT_TOKEN = `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: '454335c4-379b-4d77-b22d-a8a318dba7ab', roles: ['MERCHANT'] })}.signature`;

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

let mounted: { root: Root; container: HTMLElement; router: ReturnType<typeof createMemoryRouter> } | undefined;
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});
const settleAll = async () => {
  for (let i = 0; i < 10; i += 1) await settle();
};

async function unmount(): Promise<void> {
  if (!mounted) return;
  const { root, container } = mounted;
  await act(async () => {
    root.unmount();
  });
  container.remove();
  mounted = undefined;
}

const pathnameOf = (request: Request) => new URL(request.url, 'http://localhost').pathname;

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

const JSON_HEADERS = { 'content-type': 'application/json' };
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
const PROBLEM_HEADERS = { 'content-type': 'application/problem+json' };
const problem = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: PROBLEM_HEADERS });

/**
 * VERBATIM from the local stack (2026-12-19, Phase 6): `POST /api/v1/invoices` with ETHEREUM, the local token,
 * decimals 6, amount "2500000", a fresh anvil address and reference "t104-capture" answered 201 with this body.
 */
const TOKEN = '0x5FbDB2315678afecb367f032d93F642f64180aa3';
const PAY_TO = '0x503300A3bCD59072929CE8183bb3cb62AF6d4135';
const CREATED = {
  invoiceUuid: '1383198e-299f-46c3-88b1-64adffc1c0e7',
  merchantAccountUuid: '454335c4-379b-4d77-b22d-a8a318dba7ab',
  chain: 'ETHEREUM',
  tokenContractAddress: TOKEN,
  tokenDecimals: 6,
  amount: '2500000',
  payToAddress: PAY_TO,
  reference: 't104-capture',
  state: 'OPEN',
  expiresAt: '2026-12-19T13:46:01.758961215Z',
  createdAt: '2026-12-19T12:46:02.358625048Z',
  updatedAt: '2026-12-19T12:46:02.358625048Z',
};
/** VERBATIM: the same call with amount "1" and no reference key; the server stores `null`. */
const CREATED_NO_REFERENCE = {
  invoiceUuid: '00bc54d3-df55-4d61-989f-ef49c884c99b',
  merchantAccountUuid: '454335c4-379b-4d77-b22d-a8a318dba7ab',
  chain: 'ETHEREUM',
  tokenContractAddress: TOKEN,
  tokenDecimals: 6,
  amount: '1',
  payToAddress: PAY_TO,
  reference: null,
  state: 'OPEN',
  expiresAt: '2026-12-19T13:46:02.422354923Z',
  createdAt: '2026-12-19T12:46:02.433266215Z',
  updatedAt: '2026-12-19T12:46:02.433266215Z',
};
/** VERBATIM: chain "ethereum", blank token and pay-to, decimals -1, amount "0", a 141-character reference. */
const ALL_SIX_REFUSED = {
  type: 'https://checky.pro/problems/validation-error',
  title: 'Validation failed',
  status: 400,
  instance: '/api/v1/invoices',
  violations: [
    { field: 'payToAddress', message: 'must not be blank' },
    { field: 'tokenDecimals', message: 'must be greater than or equal to 0' },
    { field: 'amount', message: 'must be greater than 0' },
    { field: 'chain', message: 'must match "ETHEREUM|TRON"' },
    { field: 'reference', message: 'size must be between 0 and 140' },
    { field: 'tokenContractAddress', message: 'must not be blank' },
  ],
};
/** VERBATIM: everything valid but amount "0". */
const AMOUNT_REFUSED = {
  type: 'https://checky.pro/problems/validation-error',
  title: 'Validation failed',
  status: 400,
  instance: '/api/v1/invoices',
  violations: [{ field: 'amount', message: 'must be greater than 0' }],
};
/** VERBATIM: chain TRON, which the local crypto-service cannot serve (00 §2, FU-T104-2 for the 503 shape). */
const TRON_UNAVAILABLE = {
  type: 'https://checky.pro/problems/crypto-service-unavailable',
  title: 'Crypto Service unavailable',
  status: 503,
  detail: 'The invoice could not be created because an upstream dependency is unavailable.',
  instance: '/api/v1/invoices',
};
const SERVER_WORDS = [
  ...ALL_SIX_REFUSED.violations.map((v) => v.message), ALL_SIX_REFUSED.title, TRON_UNAVAILABLE.title,
  TRON_UNAVAILABLE.detail,
];

const INVOICES = '/api/v1/invoices';
const LIST_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;
const C = en.invoiceCreate;

type Sent = { method: string; path: string; body: unknown; authorization: string | null };
type PostAnswer = () => Promise<Response>;

/**
 * The list answers `listBodies` in turn - by default ONE loaded invoice, because a loaded list puts no line of its
 * own in the live region, so every line there is the form's - (the last one repeats), the POST answers `post`, and a created invoice's two
 * detail reads answer with that invoice. Anything else fails the case rather than quietly 404ing.
 */
function serve({ post, listBodies = [[CREATED_NO_REFERENCE]] as unknown[][] }: { post?: PostAnswer; listBodies?: unknown[][] }): Sent[] {
  const sent: Sent[] = [];
  let reads = 0;
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const path = pathnameOf(request);
    const text = request.method === 'POST' ? await request.clone().text() : '';
    sent.push({
      method: request.method, path, body: text === '' ? undefined : JSON.parse(text),
      authorization: request.headers.get('authorization'),
    });
    if (request.method === 'GET' && path === INVOICES) {
      const body = listBodies[Math.min(reads, listBodies.length - 1)];
      reads += 1;
      return answer(200, body);
    }
    if (request.method === 'POST' && path === INVOICES && post) return post();
    for (const created of [CREATED, CREATED_NO_REFERENCE]) {
      if (request.method === 'GET' && path === `${INVOICES}/${created.invoiceUuid}`) return answer(200, created);
      if (request.method === 'GET' && path === `${INVOICES}/${created.invoiceUuid}/payments`) return answer(200, []);
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
  return sent;
}

async function arriveAtForm(options: Parameters<typeof serve>[0] = {}): Promise<{ container: HTMLElement; sent: Sent[] }> {
  const sent = serve(options);
  retainAccessToken(MERCHANT_TOKEN);
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [LIST_ROUTE] });
  const root = createRoot(container);
  mounted = { root, container, router };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router} />
      </I18nextProvider>,
    );
  });
  await settleAll();
  // THE DRIVER ASSERTS IT REACHED THE FORM: a negative over a screen that never rendered passes for the wrong reason.
  expect(form(container), 'the invoices screen rendered no create form, so nothing below is about it').not.toBeNull();
  expect(submitButton(container)).not.toBeNull();
  return { container, sent };
}

const form = (container: HTMLElement) => container.querySelector('form');
const submitButton = (container: HTMLElement) => container.querySelector<HTMLButtonElement>('form button[type="submit"]');
const group = (container: HTMLElement) => {
  const fieldsets = container.querySelectorAll('fieldset');
  expect(fieldsets, 'one chain group').toHaveLength(1);
  return fieldsets[0]!;
};
const radios = (container: HTMLElement) => [...group(container).querySelectorAll<HTMLInputElement>('input[type="radio"]')];
/** The input a visible label names: the association a screen reader uses, not a selector the test invents. */
function field(container: HTMLElement, label: string): HTMLInputElement {
  const matches = [...container.querySelectorAll('label')].filter((element) => element.textContent === label);
  expect(matches, `exactly one label reads "${label}"`).toHaveLength(1);
  const input = container.querySelector<HTMLInputElement>(`#${CSS.escape(matches[0]!.htmlFor)}`);
  expect(input, `"${label}" labels an input`).not.toBeNull();
  return input!;
}
const LABELS = {
  token: C.tokenLabel, decimals: C.decimalsLabel, amount: C.amountLabel, payTo: C.payToLabel, reference: C.referenceLabel,
} as const;
const region = (container: HTMLElement) => {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'the screen has exactly one live region').toHaveLength(1);
  return all[0]!;
};
const regionLines = (container: HTMLElement) => [...region(container).querySelectorAll('p')].map((p) => p.textContent);
const posts = (sent: Sent[]) => sent.filter((request) => request.method === 'POST');
const location = () => mounted!.router.state.location.pathname;

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function choose(container: HTMLElement, name: string): Promise<void> {
  const option = [...group(container).querySelectorAll('label')].find((label) => label.textContent === name);
  expect(option, `a "${name}" option`).toBeDefined();
  await act(async () => {
    option!.querySelector('input')!.click();
  });
}
/** Focus, then activate: jsdom's `.click()` moves no focus, so a focus claim after it would pass vacuously. */
async function submit(container: HTMLElement): Promise<void> {
  await act(async () => {
    submitButton(container)!.focus();
  });
  await act(async () => {
    submitButton(container)!.click();
  });
  await settleAll();
}

type Entry = { chain?: string; token?: string; decimals?: string; amount?: string; payTo?: string; reference?: string };
const VALID: Entry = { chain: C.chainEthereum, token: TOKEN, decimals: '6', amount: '2.5', payTo: PAY_TO, reference: 't104-capture' };
async function fill(container: HTMLElement, entry: Entry): Promise<void> {
  if (entry.chain !== undefined) await choose(container, entry.chain);
  for (const key of ['token', 'decimals', 'amount', 'payTo', 'reference'] as const) {
    if (entry[key] !== undefined) await type(field(container, LABELS[key]), entry[key]);
  }
}

/** Which controls are marked, and the line each one's `aria-describedby` points at. */
function marks(container: HTMLElement): Record<string, string | null> {
  const controls: Array<[string, Element]> = [
    ['chain', group(container)],
    ...(Object.entries(LABELS).map(([key, label]) => [key, field(container, label)]) as Array<[string, Element]>),
  ];
  const result: Record<string, string | null> = {};
  for (const [key, control] of controls) {
    if (control.getAttribute('aria-invalid') !== 'true') continue;
    const id = control.getAttribute('aria-describedby');
    result[key] = id ? container.querySelector(`#${CSS.escape(id)}`)?.textContent ?? null : null;
  }
  return result;
}
const ALL_LOCAL_LINES = {
  chain: C.chainRequired, token: C.tokenRequired, decimals: C.decimalsInvalid, amount: C.amountInvalid,
  payTo: C.payToRequired,
};

describe('invoiceCreateSubmitsThroughGeneratedClient', () => {
  describe('AC1 a valid invoice is sent once, through the generated client, as the contract shape', () => {
    it('sends one POST with exactly the six keys, the amount in base units, and the bearer; then opens the new invoice', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => answer(201, CREATED) });
      await fill(container, VALID);
      await submit(container);

      expect(posts(sent)).toEqual([{
        method: 'POST', path: INVOICES, authorization: `Bearer ${MERCHANT_TOKEN}`,
        body: {
          chain: 'ETHEREUM', tokenContractAddress: TOKEN, tokenDecimals: 6, amount: '2500000', payToAddress: PAY_TO,
          reference: 't104-capture',
        },
      }]);
      expect(location()).toBe(`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', CREATED.invoiceUuid)}`);
      expect(container.querySelector('h1')?.textContent, 'the detail screen, not the list').toBe(en.invoice.heading);
    });

    it('trims the token, the pay-to and the reference, and omits a blank reference rather than sending ""', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => answer(201, CREATED_NO_REFERENCE) });
      await fill(container, { ...VALID, token: `  ${TOKEN} `, payTo: ` ${PAY_TO}  `, amount: ' 0.000001 ', reference: '   ' });
      await submit(container);

      expect(posts(sent).map((request) => request.body)).toEqual([{
        chain: 'ETHEREUM', tokenContractAddress: TOKEN, tokenDecimals: 6, amount: '1', payToAddress: PAY_TO,
      }]);
      expect(location()).toBe(`${APP_BASENAME}/${INVOICE_DETAIL_PATH.replace(':id', CREATED_NO_REFERENCE.invoiceUuid)}`);
    });

    it('sends TRON when Tron is chosen, and the decimals as a number, not the typed text', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => problem(503, TRON_UNAVAILABLE) });
      await fill(container, { ...VALID, chain: C.chainTron, decimals: '18', amount: '1' });
      await submit(container);

      expect(posts(sent).map((request) => request.body)).toEqual([{
        chain: 'TRON', tokenContractAddress: TOKEN, tokenDecimals: 18, amount: '1000000000000000000',
        payToAddress: PAY_TO, reference: 't104-capture',
      }]);
    });

    it('offers the chains as one native radio group, Ethereum then Tron, nothing chosen until the merchant chooses', async () => {
      const { container } = await arriveAtForm();
      expect(group(container).querySelector('legend')?.textContent).toBe(C.chainLegend);
      expect(radios(container).map((radio) => [radio.value, radio.checked])).toEqual([['ETHEREUM', false], ['TRON', false]]);
      expect(new Set(radios(container).map((radio) => radio.name)).size, 'one name, so one tab stop').toBe(1);
      await choose(container, C.chainTron);
      expect(radios(container).map((radio) => radio.checked)).toEqual([false, true]);
    });

    it('calls the generated client and nothing else: the form names no fetch and no URL of its own', async () => {
      const code = await readFile(join(srcDir, 'features/invoices/InvoiceCreateForm.tsx'), 'utf8');
      const executable = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(executable.match(/createPaymentsApi\(tabSessionBoundary\(navigate\)\)\s*\.POST\('\/api\/v1\/invoices'/g))
        .toHaveLength(1);
      expect(executable.match(/\.(GET|POST|PUT|PATCH|DELETE)\(/g), 'and no other call').toEqual(['.POST(']);
      expect(executable).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|https?:\/\//);
    });
  });

  describe('AC2 toBaseUnits shifts the typed decimal by string, and refuses what it cannot shift exactly', () => {
    it.each([
      ['2.5', 6, '2500000'],
      ['42', 0, '42'],
      ['0.000001', 6, '1'],
      // NOT D2's `"1.500"`/2: that example contradicts D2's own rule and D5's copy (06 §2). Two places are exact.
      ['1.50', 2, '150'],
      ['007', 0, '7'],
      ['1', 18, '1000000000000000000'],
      ['9007199254740993', 0, '9007199254740993'],
      ['115792089237316195423570985008687907853269984665640564039457.584007913129639935', 18,
        '115792089237316195423570985008687907853269984665640564039457584007913129639935'],
    ] as ReadonlyArray<[string, number, string]>)('%s at %i decimals is %s', (text, decimals, expected) => {
      expect(toBaseUnits(text, decimals)).toBe(expected);
    });

    it.each([
      ['0', 6], ['0.0', 6], ['000', 0], ['1.5', 0], ['1.500', 2], ['1.2345678', 6], ['.5', 6], ['5.', 6], ['1e3', 6], ['-1', 6],
      ['+1', 6], ['1,5', 6], ['', 6], [' 1', 6], ['1.2.3', 6], ['٣', 0],
    ] as ReadonlyArray<[string, number]>)('"%s" at %i decimals is refused', (text, decimals) => {
      expect(toBaseUnits(text, decimals)).toBeNull();
    });
  });

  describe('AC3 a local refusal sends nothing, and marks every field it refuses, at once', () => {
    it('an empty form: five fields marked with their own lines, focus on the first, no request, no announcement', async () => {
      const { container, sent } = await arriveAtForm();
      await submit(container);

      expect(posts(sent)).toEqual([]);
      expect(marks(container)).toEqual(ALL_LOCAL_LINES);
      expect(document.activeElement, 'focus moved to the chain group\'s first option').toBe(radios(container)[0]);
      expect(regionLines(container), 'a local refusal is not announced in the region').toEqual([]);
    });

    it.each([
      ['256'], ['07'], ['-1'], ['1.5'], ['six'], ['1000'], [''],
    ])('decimals "%s" is refused, and so is the amount it cannot scale', async (decimals) => {
      const { container, sent } = await arriveAtForm();
      await fill(container, { ...VALID, decimals });
      await submit(container);

      expect(posts(sent)).toEqual([]);
      expect(marks(container)).toEqual({ decimals: C.decimalsInvalid, amount: C.amountInvalid });
      expect(document.activeElement).toBe(field(container, C.decimalsLabel));
    });

    it.each([
      ['2.5', '0'], ['1.2345678', '6'], ['0', '6'], ['1e3', '6'], ['', '6'],
    ])('amount "%s" at decimals %s is refused alone', async (amount, decimals) => {
      const { container, sent } = await arriveAtForm();
      await fill(container, { ...VALID, amount, decimals });
      await submit(container);

      expect(posts(sent)).toEqual([]);
      expect(marks(container)).toEqual({ amount: C.amountInvalid });
      expect(document.activeElement).toBe(field(container, C.amountLabel));
    });

    it('decimals 255 and 0 are accepted: the bounds are inclusive', async () => {
      for (const [decimals, amount, sentAmount, sentDecimals] of [['255', '1', `1${'0'.repeat(255)}`, 255], ['0', '7', '7', 0]] as const) {
        const { container, sent } = await arriveAtForm({ post: async () => problem(503, TRON_UNAVAILABLE) });
        await fill(container, { ...VALID, decimals, amount });
        await submit(container);
        expect(posts(sent).map((request) => [(request.body as { tokenDecimals: number }).tokenDecimals,
          (request.body as { amount: string }).amount])).toEqual([[sentDecimals, sentAmount]]);
        await unmount();
      }
    });

    it('a reference of 141 characters after trimming is refused; 140 is sent', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => problem(503, TRON_UNAVAILABLE) });
      await fill(container, { ...VALID, reference: `  ${'r'.repeat(141)}  ` });
      await submit(container);
      expect(posts(sent)).toEqual([]);
      expect(marks(container)).toEqual({ reference: C.referenceTooLong });
      expect(document.activeElement).toBe(field(container, C.referenceLabel));

      await type(field(container, C.referenceLabel), `  ${'r'.repeat(140)}  `);
      await submit(container);
      expect(posts(sent).map((request) => (request.body as { reference: string }).reference)).toEqual(['r'.repeat(140)]);
    });

    it('a blank token or pay-to (spaces only) is refused as blank', async () => {
      const { container, sent } = await arriveAtForm();
      await fill(container, { ...VALID, token: '   ', payTo: ' ' });
      await submit(container);
      expect(posts(sent)).toEqual([]);
      expect(marks(container)).toEqual({ token: C.tokenRequired, payTo: C.payToRequired });
      expect(document.activeElement).toBe(field(container, C.tokenLabel));
    });

    it('every line the form can show is the frozen copy, word for word (D5, D6, D7)', () => {
      // The cases around this one read the catalogue, so none of them would notice the words changing.
      expect({
        chainRequired: C.chainRequired, tokenRequired: C.tokenRequired, decimalsInvalid: C.decimalsInvalid,
        amountInvalid: C.amountInvalid, payToRequired: C.payToRequired, referenceTooLong: C.referenceTooLong,
        notCreated: C.notCreated, creating: C.creating,
      }).toEqual({
        chainRequired: 'Choose a chain.',
        tokenRequired: 'Enter the token contract address.',
        decimalsInvalid: "Enter the token's decimals, a whole number from 0 to 255.",
        amountInvalid: 'Enter an amount above zero, with no more decimal places than the token has.',
        payToRequired: 'Enter the address to be paid.',
        referenceTooLong: 'Use 140 characters or fewer.',
        notCreated: 'The invoice was not created. Check the details and try again.',
        creating: 'Creating the invoice…',
      });
    });

    it('correcting the fields clears their marks on the next submit', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => problem(503, TRON_UNAVAILABLE) });
      await submit(container);
      expect(Object.keys(marks(container))).toHaveLength(5);
      await fill(container, VALID);
      await submit(container);
      expect(marks(container)).toEqual({});
      expect(posts(sent)).toHaveLength(1);
    });
  });

  describe('AC4 the server\'s answer is shown in our words only, and what was typed is kept', () => {
    it('400 naming all six fields: each marked with our line, the not-created line announced, no server word shown', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => problem(400, ALL_SIX_REFUSED) });
      await fill(container, VALID);
      await submit(container);

      expect(posts(sent)).toHaveLength(1);
      expect(marks(container)).toEqual({ ...ALL_LOCAL_LINES, reference: C.referenceTooLong });
      expect(regionLines(container)).toEqual([C.notCreated]);
      expect(document.activeElement).toBe(radios(container)[0]);
      for (const words of SERVER_WORDS) expect(container.textContent).not.toContain(words);
      expect(location(), 'still on the list').toBe(LIST_ROUTE);
    });

    it('400 naming one field marks that field alone and keeps every typed value', async () => {
      const { container } = await arriveAtForm({ post: async () => problem(400, AMOUNT_REFUSED) });
      await fill(container, VALID);
      await submit(container);

      expect(marks(container)).toEqual({ amount: C.amountInvalid });
      expect(document.activeElement).toBe(field(container, C.amountLabel));
      expect(regionLines(container)).toEqual([C.notCreated]);
      expect(Object.values(LABELS).map((label) => field(container, label).value))
        .toEqual([TOKEN, '6', '2.5', PAY_TO, 't104-capture']);
      expect(radios(container).map((radio) => radio.checked)).toEqual([true, false]);
    });

    it.each([
      ['a field the form does not have', { ...AMOUNT_REFUSED, violations: [{ field: 'merchantAccountUuid', message: 'x' }] }],
      ['an inherited name', { ...AMOUNT_REFUSED, violations: [{ field: 'toString', message: 'x' }, { field: '__proto__', message: 'x' }] }],
      ['no violations at all', { type: AMOUNT_REFUSED.type, title: AMOUNT_REFUSED.title, status: 400 }],
      ['violations that are not a list', { ...AMOUNT_REFUSED, violations: { field: 'amount' } }],
      ['entries that are not objects', { ...AMOUNT_REFUSED, violations: ['amount', null, 7] }],
      ['a field that is not a string', { ...AMOUNT_REFUSED, violations: [{ field: ['amount'] }] }],
    ])('400 with %s marks nothing and still says not created', async (_name, body) => {
      const { container } = await arriveAtForm({ post: async () => problem(400, body) });
      await fill(container, VALID);
      await submit(container);
      expect(marks(container)).toEqual({});
      expect(regionLines(container)).toEqual([C.notCreated]);
    });

    it('a 400 after a local refusal replaces the local marks with the server\'s', async () => {
      const { container } = await arriveAtForm({ post: async () => problem(400, AMOUNT_REFUSED) });
      await fill(container, { ...VALID, payTo: '' });
      await submit(container);
      expect(marks(container)).toEqual({ payTo: C.payToRequired });
      await type(field(container, C.payToLabel), PAY_TO);
      await submit(container);
      expect(marks(container)).toEqual({ amount: C.amountInvalid });
    });

    it.each([
      ['503, the measured TRON answer', async () => problem(503, TRON_UNAVAILABLE)],
      ['500', async () => problem(500, { title: 'Internal Server Error', status: 500 })],
      ['403', async () => problem(403, { title: 'Forbidden', status: 403 })],
      ['409', async () => problem(409, { title: 'Conflict', status: 409 })],
      ['a 200 that is not a creation', async () => answer(200, CREATED)],
      ['a network failure', async () => { throw new TypeError('Failed to fetch'); }],
    ] as ReadonlyArray<[string, PostAnswer]>)('%s: the not-created line, no field marked, nothing of the server\'s shown', async (_name, post) => {
      const { container } = await arriveAtForm({ post });
      await fill(container, { ...VALID, chain: C.chainTron });
      await submit(container);
      expect(regionLines(container)).toEqual([C.notCreated]);
      expect(marks(container)).toEqual({});
      for (const words of SERVER_WORDS) expect(container.textContent).not.toContain(words);
      expect(location()).toBe(LIST_ROUTE);
      expect(field(container, C.amountLabel).value, 'typed values kept').toBe('2.5');
    });

    it('401: the session boundary takes the screen to sign-in, and the form adds nothing of its own', async () => {
      const { sent, container } = await arriveAtForm({ post: async () => new Response(null, { status: 401 }) });
      await fill(container, VALID);
      await submit(container);
      expect(posts(sent)).toHaveLength(1);
      expect(location()).toBe(`${APP_BASENAME}/${SIGN_IN_PATH}`);
      expect(container.textContent).not.toContain(C.notCreated);
    });
  });

  describe('AC5 one submission at a time', () => {
    it('while the POST is in flight: the creating line, a busy button, and a second submit sends nothing', async () => {
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      const { container, sent } = await arriveAtForm({
        post: async () => {
          await held;
          return problem(503, TRON_UNAVAILABLE);
        },
      });
      await fill(container, VALID);
      await submit(container);

      expect(regionLines(container)).toEqual([C.creating]);
      expect(submitButton(container)!.getAttribute('aria-busy')).toBe('true');
      await submit(container);
      await submit(container);
      expect(posts(sent), 'two more submits while one is in flight sent nothing').toHaveLength(1);

      await act(async () => {
        release();
      });
      await settleAll();
      expect(regionLines(container)).toEqual([C.notCreated]);
      expect(submitButton(container)!.hasAttribute('aria-busy')).toBe(false);
      await submit(container);
      expect(posts(sent), 'once answered, the merchant can try again').toHaveLength(2);
    });

    it('after a network failure the form is free again', async () => {
      const { container, sent } = await arriveAtForm({ post: async () => { throw new TypeError('Failed to fetch'); } });
      await fill(container, VALID);
      await submit(container);
      await submit(container);
      expect(posts(sent)).toHaveLength(2);
    });
  });

  describe('AC6 the form lives on the invoices screen, in every list state', () => {
    it.each([
      ['an empty list', [[]], en.invoices.empty],
      ['a loaded list', [[CREATED, CREATED_NO_REFERENCE]], null],
    ] as ReadonlyArray<[string, unknown[][], string | null]>)('with %s', async (_name, listBodies, line) => {
      const { container } = await arriveAtForm({ listBodies });
      expect(container.querySelector('h1')?.textContent).toBe(en.invoices.heading);
      expect(regionLines(container)).toEqual(line === null ? [] : [line]);
    });

    it('when the list fails to load', async () => {
      mockFetch.mockImplementation(async () => answer(500, {}));
      retainAccessToken(MERCHANT_TOKEN);
      const container = document.createElement('div');
      document.body.append(container);
      const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [LIST_ROUTE] });
      const root = createRoot(container);
      mounted = { root, container, router };
      await act(async () => {
        root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
      });
      await settleAll();
      expect(regionLines(container)).toEqual([en.invoices.failed]);
      expect(form(container)).not.toBeNull();
      expect(radios(container)).toHaveLength(2);
    });

    it('a 201 whose body names no usable id: stays, reads the list again, and the new invoice is in it', async () => {
      const { container, sent } = await arriveAtForm({
        post: async () => answer(201, { ...CREATED, invoiceUuid: '../admin' }),
        listBodies: [[CREATED_NO_REFERENCE], [CREATED, CREATED_NO_REFERENCE]],
      });
      await fill(container, VALID);
      await submit(container);

      expect(location()).toBe(LIST_ROUTE);
      expect(sent.filter((request) => request.method === 'GET' && request.path === INVOICES)).toHaveLength(2);
      expect(regionLines(container), 'no creating line left behind').toEqual([]);
      expect(container.querySelectorAll(`ul[aria-label="${en.invoices.listLabel}"] > li`)).toHaveLength(2);
      expect(document.activeElement, 'focus stayed on the submit, not thrown to the heading by the re-read')
        .toBe(submitButton(container));
    });
  });

  describe('AC7 copy and record', () => {
    it('no key name leaks, with every line the form can show on screen at once', async () => {
      const { container } = await arriveAtForm({ post: async () => problem(400, ALL_SIX_REFUSED) });
      await fill(container, VALID);
      await submit(container);
      // REACHED FIRST: all six refusal lines and the not-created line are showing, so the scan below reads them.
      expect(Object.keys(marks(container))).toHaveLength(6);
      expect(regionLines(container)).toEqual([C.notCreated]);
      expect(container.textContent).not.toMatch(/invoiceCreate\.|invoices?\./);
    });

    it('records T104 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/104\. \*\*Invoice create via client\.\*\* The create form submits through the generated client only\. Verifies `invoiceCreateSubmitsThroughGeneratedClient`/);
    });
  });
});
