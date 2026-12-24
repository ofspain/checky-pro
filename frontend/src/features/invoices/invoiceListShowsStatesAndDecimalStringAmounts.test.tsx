/**
 * T98 - R31: **a merchant's invoices, each with its state by name and its amount as a scaled decimal string.**
 * (`tasks.md:193`)
 *
 * The first Phase 1b screen and the first payment-service call (`GET /api/v1/invoices`, `[MERCHANT]`), through the
 * generated payments client behind the session boundary (L6). Every amount is scaled from base units with string
 * shifting (L7, `agents.md:70-72`: an unscaled display is a defect), and HELD is "On hold", never "pending" (L8).
 * Frozen D1-D8 (`04-human-approval.md`).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, HOME_PATH, INVOICES_PATH } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const INVOICES_ROUTE = `${APP_BASENAME}/${INVOICES_PATH}`;

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: '5a9d1eca-1709-431e-b862-c216d2c01304', ...claims })}.signature`;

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
  // This suite COUNTS the audit log's reads, so they reach `mockFetch`. ADMIN's two catalogue reads are answered `[]`
  // apart: T94 and T96 count those.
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

type Held = { release: (response: Response) => void; fail: () => void };

function held(): { promise: Promise<Response>; control: Held } {
  let control!: Held;
  const promise = new Promise<Response>((resolve, reject) => {
    control = { release: resolve, fail: () => reject(new TypeError('Failed to fetch')) };
  });
  return { promise, control };
}

const JSON_HEADERS = { 'content-type': 'application/json' };


const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);


/** Answers `METHOD path` from `handlers`; anything else is a test failure, not a silent 404. */
function serve(handlers: Record<string, () => Promise<Response>>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const handler = handlers[`${request.method} ${pathnameOf(request)}`];
    if (!handler) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return handler();
  });
}



const INVOICES = '/api/v1/invoices';
const TOKEN = '0x5FbDB2315678afecb367f032d93F642f64180aa3';

type Invoice = Record<string, unknown>;
const invoice = (n: number, overrides: Invoice = {}): Invoice => ({
  invoiceUuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  merchantAccountUuid: '5a9d1eca-1709-431e-b862-c216d2c01304',
  chain: 'ETHEREUM', tokenContractAddress: TOKEN, tokenDecimals: 6, amount: '1500000',
  payToAddress: '0x8ba1f109551bD432803012645Ac136ddd64DBA72', reference: `ref-${n}`, state: 'OPEN',
  expiresAt: '2026-12-14T15:00:00Z', createdAt: `2026-12-14T13:00:${String(n % 60).padStart(2, '0')}Z`,
  updatedAt: '2026-12-14T13:30:00Z', ...overrides,
});
const listOf = (items: unknown) => new Response(JSON.stringify(items), { status: 200, headers: JSON_HEADERS });

const invoiceRequests = () => mockFetch.mock.calls.map((call) => call[0] as Request)
  .filter((request) => pathnameOf(request) === INVOICES);

async function as(roles: unknown, reply: () => Promise<Response> = async () => listOf([invoice(1)])): Promise<HTMLElement> {
  serve({ [`GET ${INVOICES}`]: reply });
  retainAccessToken(jwt({ roles }));
  return arrive(INVOICES_ROUTE);
}
const merchant = (reply?: () => Promise<Response>) => as(['MERCHANT'], reply);

const listElement = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
/** Each entry as label → value pairs, in the order the labels appear. */
const entries = (container: HTMLElement) => {
  const list = listElement(container);
  return list ? [...list.querySelectorAll('li')].map((li) => {
    const dts = [...li.querySelectorAll('dt')].map((dt) => dt.textContent ?? '');
    const dds = [...li.querySelectorAll('dd')].map((dd) => dd.textContent ?? '');
    return Object.fromEntries(dts.map((label, k) => [label, dds[k]]));
  }) : null;
};
const column = (container: HTMLElement, label: string) => entries(container)!.map((entry) => entry[label]);
const region = (container: HTMLElement) => {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'the invoices screen has exactly one live region').toHaveLength(1);
  return all[0]!;
};
// The banner's own links: since T103 every row also holds a link, so the whole screen's links are not the banner's.
const bannerLinks = (container: HTMLElement) => [...container.querySelectorAll('header a')].map((a) => a.textContent);

describe('invoiceListShowsStatesAndDecimalStringAmounts', () => {
  describe('AC1 who is offered it', () => {
    it('MERCHANT: one GET /api/v1/invoices on arrival, no query, with the tab\'s bearer; the heading focused; the list', async () => {
      const token = jwt({ roles: ['MERCHANT'] });
      serve({ [`GET ${INVOICES}`]: async () => listOf([invoice(1)]) });
      retainAccessToken(token);
      const container = await arrive(INVOICES_ROUTE);
      const [request] = invoiceRequests();
      expect(invoiceRequests()).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(request!.url).toBe(`${window.location.origin}${INVOICES}`);
      expect(request!.headers.get('authorization')).toBe(`Bearer ${token}`);
      const heading = container.querySelector('h1');
      expect(heading?.textContent).toBe(en.invoices.heading);
      expect(document.activeElement).toBe(heading);
      expect(entries(container)).toHaveLength(1);
    });

    it('the banner offers "Invoices" to MERCHANT, linking to /app/invoices; with ADMIN too, before Admin', async () => {
      const container = await merchant();
      // 2026-12-24 (owner): Invoices sits after Home among the place links every role may open.
      expect(bannerLinks(container)).toEqual([en.shell.home, en.shell.invoices, en.shell.notifications,
        en.shell.account, en.shell.mfa, en.shell.apiKeys, en.shell.sessions]);
      expect(container.querySelectorAll('header a')[1]?.getAttribute('href')).toBe(INVOICES_ROUTE);
      await unmount();
      const both = await as(['ADMIN', 'MERCHANT']);
      expect(bannerLinks(both)).toEqual([en.shell.home, en.shell.invoices, en.shell.notifications,
        en.shell.account, en.shell.mfa, en.shell.apiKeys, en.shell.admin, en.shell.sessions]);
      expect(entries(both)).toHaveLength(1);
    });

    it.each([[[]], [['USER']], [['ADMIN']], [['COMPLIANCE']], [['merchant']], ['MERCHANT']] as ReadonlyArray<[unknown]>)(
      'roles %j: sent home, nothing read, no Invoices link', async (roles) => {
        const container = await as(roles);
        expect(container.querySelector('h1')?.textContent).toBe(en.home.heading);
        expect(container.textContent).not.toContain(en.invoices.heading);
        expect(invoiceRequests()).toEqual([]);
        expect(bannerLinks(container)).not.toContain(en.shell.invoices);
      },
    );
  });

  describe('AC2 what each invoice shows', () => {
    it("every field, in order, for each invoice in the server's order", async () => {
      const container = await merchant(async () => listOf([
        invoice(3, { reference: 'third', state: 'PAID' }), invoice(9, { reference: 'ninth' }), invoice(1, { reference: 'first' }),
      ]));
      const shown = entries(container)!;
      expect(shown.map((entry) => entry[en.invoices.referenceLabel])).toEqual(['third', 'ninth', 'first']);
      expect(Object.keys(shown[0]!)).toEqual([en.invoices.referenceLabel, en.invoices.stateLabel, en.invoices.amountLabel,
        en.invoices.tokenLabel, en.invoices.chainLabel, en.invoices.createdLabel]);
      expect(shown[0]).toMatchObject({
        [en.invoices.stateLabel]: en.invoices.statePaid,
        [en.invoices.amountLabel]: '1.5',
        [en.invoices.tokenLabel]: TOKEN,
        [en.invoices.chainLabel]: 'ETHEREUM',
      });
      expect(listElement(container)!.querySelector('time')?.getAttribute('dateTime')).toBe('2026-12-14T13:00:03Z');
      // Fields the list does not show.
      for (const hidden of ['5a9d1eca', '0x8ba1f109', '2026-12-14T15:00:00Z']) expect(container.textContent).not.toContain(hidden);
    });

    it('a reference that is null, empty or blank reads "None"; any other is shown as sent, padding included', async () => {
      expect(en.invoices.referenceNone).toBe('None');
      const container = await merchant(async () => listOf([
        invoice(1, { reference: null }), invoice(2, { reference: '' }), invoice(3, { reference: '   ' }),
        invoice(4, { reference: '  padded  ' }),
      ]));
      expect(column(container, en.invoices.referenceLabel)).toEqual(['None', 'None', 'None', '  padded  ']);
    });

    it('token and chain as sent, untruncated, whatever they are; markup anywhere is text', async () => {
      const long = `T${'x'.repeat(120)}`;
      const container = await merchant(async () => listOf([
        invoice(1, { chain: 'TRON', tokenContractAddress: long }),
        invoice(2, { chain: '<b>c</b>', tokenContractAddress: '<i>t</i>', reference: '<u>r</u>' }),
      ]));
      expect(column(container, en.invoices.tokenLabel)).toEqual([long, '<i>t</i>']);
      expect(column(container, en.invoices.chainLabel)).toEqual(['TRON', '<b>c</b>']);
      expect(column(container, en.invoices.referenceLabel)[1]).toBe('<u>r</u>');
      expect(listElement(container)!.querySelector('b, i, u')).toBeNull();
    });
  });

  describe('AC3 each of the six states by name', () => {
    it('OPEN, PAID, UNDERPAID, OVERPAID, EXPIRED, HELD read Open, Paid, Underpaid, Overpaid, Expired, On hold', async () => {
      const states = ['OPEN', 'PAID', 'UNDERPAID', 'OVERPAID', 'EXPIRED', 'HELD'];
      expect([en.invoices.stateOpen, en.invoices.statePaid, en.invoices.stateUnderpaid, en.invoices.stateOverpaid,
        en.invoices.stateExpired, en.invoices.stateHeld]).toEqual(['Open', 'Paid', 'Underpaid', 'Overpaid', 'Expired', 'On hold']);
      const container = await merchant(async () => listOf(states.map((state, k) => invoice(k, { state }))));
      expect(column(container, en.invoices.stateLabel)).toEqual(['Open', 'Paid', 'Underpaid', 'Overpaid', 'Expired', 'On hold']);
      for (const state of states) expect(container.textContent).not.toContain(state);
    });

    it('no invoice word, key or value, says "pending" (L8: HELD is never pending)', () => {
      const entriesOf = Object.entries(en.invoices);
      expect(entriesOf).toHaveLength(19);
      for (const [key, value] of [...entriesOf, ['shell.invoices', en.shell.invoices]]) {
        expect(`${key} ${value}`.toLowerCase()).not.toContain('pending');
      }
    });
  });

  describe('AC4 the amount is scaled from base units by its token decimals, with strings only', () => {
    it.each([
      ['1500000', 6, '1.5'],
      ['1000000', 6, '1'],
      ['1', 6, '0.000001'],
      ['42', 0, '42'],
      ['0', 6, '0'],
      ['0', 0, '0'],
      ['007500000', 6, '7.5'],
      ['10', 1, '1'],
      ['120', 2, '1.2'],
      ['100', 0, '100'],
      ['999999', 6, '0.999999'],
      ['9007199254740993', 0, '9007199254740993'],
      ['9007199254740993', 6, '9007199254.740993'],
      ['123456789012345678901234567890', 18, '123456789012.34567890123456789'],
      ['1', 255, `0.${'0'.repeat(254)}1`],
    ] as ReadonlyArray<[string, number, string]>)('%s at %i decimals reads %s', async (amount, tokenDecimals, shown) => {
      const container = await merchant(async () => listOf([invoice(1, { amount, tokenDecimals })]));
      expect(column(container, en.invoices.amountLabel)).toEqual([shown]);
    });

    it('the raw base unit is never on the screen as the amount', async () => {
      const container = await merchant(async () => listOf([invoice(1, { amount: '2500000', reference: null })]));
      expect(column(container, en.invoices.amountLabel)).toEqual(['2.5']);
      expect(container.textContent).not.toContain('2500000');
    });

    // T99 PHASE 7: this case banned `BigInt` too, which contradicts `agents.md:70-72` ("string or bigint shifting").
    // A BigInt of a digit string is exact; the loss L7 exists to stop is Number's. `BigInt` is allowed now.
    it('the scaler touches no Number, parseInt, parseFloat or Math (L7; BigInt allowed)', async () => {
      const code = (await readFile(join(srcDir, 'features', 'invoices', 'amount.ts'), 'utf8'))
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      expect(code).toContain('export function scaleBaseUnits(');
      expect(code).not.toMatch(/\bNumber\b|parseInt|parseFloat|\bMath\b|toFixed|toPrecision|Intl\b/);
      // The only arithmetic in the file is on counts (the places, a string's length), never on the amount's digits.
      expect([...code.matchAll(/[\w.]+\s*[-+*/%]\s*[\w.]+/g)].map((m) => m[0]))
        .toEqual(['decimals + 1', 'padded.length - decimals', 'padded.length - decimals']);
      expect(code, 'an amount is coerced').not.toMatch(/[-+]\s*(?:amount|digits|padded|whole|fraction)\b|(?:amount|digits|padded|whole|fraction)\s*[-*/%]/);
      const screen = (await readFile(join(srcDir, 'features', 'invoices', 'InvoicesScreen.tsx'), 'utf8'))
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      expect(screen.match(/scaleBaseUnits\(invoice\.amount, invoice\.tokenDecimals\)/g)).toHaveLength(1);
      expect(screen).not.toMatch(/parseInt|parseFloat|Number\(/);
    });
  });

  describe('AC5 loading, failure and empty', () => {
    it('while the read is out: the loading line in the live region, no list; then the list and no loading line', async () => {
      expect(en.invoices.loading).toBe('Loading invoices…');
      const read = held();
      const container = await merchant(() => read.promise);
      expect(region(container).textContent).toBe(en.invoices.loading);
      expect(listElement(container)).toBeNull();
      await act(async () => read.control.release(listOf([invoice(1)])));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(region(container).textContent).toBe('');
      expect(entries(container)).toHaveLength(1);
    });

    it('no invoices: "No invoices yet." in the live region, no list', async () => {
      expect(en.invoices.empty).toBe('No invoices yet.');
      const container = await merchant(async () => listOf([]));
      expect(region(container).textContent).toBe(en.invoices.empty);
      expect(listElement(container)).toBeNull();
    });

    const valid = invoice(1);
    const body = (value: unknown) => async () => listOf(value);
    const without = (key: string) => {
      const copy = { ...valid };
      delete copy[key];
      return copy;
    };
    it.each([
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 202 carrying a valid list', async () => new Response(JSON.stringify([valid]), { status: 202, headers: JSON_HEADERS })],
      ['an object, not a list', body({ content: [valid] })],
      ['null', body(null)],
      ['an item that is null', body([null])],
      ['an item that is a string', body(['x'])],
      ['no invoiceUuid', body([without('invoiceUuid')])],
      ['no chain', body([without('chain')])],
      ['no tokenContractAddress', body([without('tokenContractAddress')])],
      ['no createdAt', body([without('createdAt')])],
      ['a state outside the six', body([invoice(1, { state: 'PENDING' })])],
      ['a state in lower case', body([invoice(1, { state: 'open' })])],
      ['no state', body([without('state')])],
      ['an amount that is a number', body([invoice(1, { amount: 1500000 })])],
      ['an amount with a point', body([invoice(1, { amount: '1.5' })])],
      ['a negative amount', body([invoice(1, { amount: '-1' })])],
      ['an empty amount', body([invoice(1, { amount: '' })])],
      ['an amount with a space', body([invoice(1, { amount: '1 000' })])],
      ['decimals 256', body([invoice(1, { tokenDecimals: 256 })])],
      ['decimals -1', body([invoice(1, { tokenDecimals: -1 })])],
      ['decimals 6.5', body([invoice(1, { tokenDecimals: 6.5 })])],
      ['decimals as a string', body([invoice(1, { tokenDecimals: '6' })])],
      ['a reference that is a number', body([invoice(1, { reference: 7 })])],
      ['one bad item among good ones', body([invoice(1), invoice(2, { state: 'NOPE' }), invoice(3)])],
    ] as ReadonlyArray<[string, () => Promise<Response>]>)('%s: the could-not-load line, no list, no server text', async (_label, reply) => {
      expect(en.invoices.failed).toBe('The invoices could not be loaded.');
      const container = await merchant(reply);
      expect(region(container).textContent).toBe(en.invoices.failed);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toContain('SERVER');
    });

    it('decimals at the bounds, 0 and 255, and a reference that is missing altogether, are read', async () => {
      const container = await merchant(async () => listOf([
        invoice(1, { tokenDecimals: 0, amount: '5' }), invoice(2, { tokenDecimals: 255, amount: '0' }), without('reference'),
      ]));
      expect(column(container, en.invoices.amountLabel)).toEqual(['5', '0', '1.5']);
    });

    it('401: the session boundary takes the screen - sign-in, the session-ended line, no invoices left', async () => {
      const container = await merchant(async () => new Response(null, { status: 401 }));
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(container.textContent).not.toContain(en.invoices.heading);
    });
  });

  describe('AC6 the client, and what cannot leak', () => {
    it('no key name leaks: loaded, loading, empty, failed', async () => {
      for (const reply of [async () => listOf([invoice(1, { reference: null, state: 'HELD' })]), () => held().promise,
        async () => listOf([]), async () => problem(500)]) {
        const container = await merchant(reply);
        expect(container.textContent).not.toMatch(/invoices\.|shell\./);
        await unmount();
        mockFetch.mockReset();
      }
    });

    it('the screen calls through createPaymentsApi and names the path literally (L6)', async () => {
      const screen = (await readFile(join(srcDir, 'features', 'invoices', 'InvoicesScreen.tsx'), 'utf8'))
        .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      expect(screen.match(/createPaymentsApi\(tabSessionBoundary\(navigate\)\)\s*\.GET\('\/api\/v1\/invoices'\)/g)).toHaveLength(1);
      expect(screen).not.toMatch(/\bfetch\(|createAuthApi|createOidcApi/);
    });

    it('still records T98 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/98\. \*\*Invoice list states\.\*\*/);
      expect(HOME_PATH).toBe('home');
    });
  });
});
