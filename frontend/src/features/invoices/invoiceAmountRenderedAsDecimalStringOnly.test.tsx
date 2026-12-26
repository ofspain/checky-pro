/**
 * T99 - R31, L7: **the invoice amount renders from the string as received, and never as a JS number.**
 * (`tasks.md:194`)
 *
 * T98 built the path: the reader refuses anything but a digit string, and `amount.ts` scales it by string shifting.
 * This suite proves the whole PATH, wire to screen. Amounts no `Number` can hold survive digit for digit; spies see no
 * numeric conversion of the amount during a render; a source scan over every module in `src` that names an amount finds
 * no lossy conversion or arithmetic on one, and its reach is pinned so later amounts must join it; a JSON number on the
 * wire is never shown. `BigInt` is allowed (`agents.md:70-72`: "string or bigint shifting"). Frozen D1-D6
 * (`04-human-approval.md`).
 */
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, INVOICES_PATH } from '../../app/routes';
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

const JSON_HEADERS = { 'content-type': 'application/json' };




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
const invoice = (amount: unknown, tokenDecimals = 6, n = 1) => ({
  invoiceUuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  merchantAccountUuid: '5a9d1eca-1709-431e-b862-c216d2c01304', chain: 'ETHEREUM',
  tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3', tokenDecimals, amount,
  payToAddress: '0x8ba1f109551bD432803012645Ac136ddd64DBA72', reference: null, state: 'OPEN',
  expiresAt: '2026-12-14T15:00:00Z', createdAt: '2026-12-14T13:00:00Z', updatedAt: '2026-12-14T13:30:00Z',
});

async function merchant(rawBody: string): Promise<HTMLElement> {
  serve({ [`GET ${INVOICES}`]: async () => new Response(rawBody, { status: 200, headers: JSON_HEADERS }) });
  retainAccessToken(jwt({ roles: ['MERCHANT'] }));
  return arrive(`${APP_BASENAME}/${INVOICES_PATH}`);
}
const amounts = (container: HTMLElement) => {
  const list = container.querySelector(`ul[aria-label="${en.invoices.listLabel}"]`);
  if (!list) return null;
  return [...list.querySelectorAll('li')].map((li) => {
    const dts = [...li.querySelectorAll('dt')];
    const k = dts.findIndex((dt) => dt.textContent === en.invoices.amountLabel);
    return li.querySelectorAll('dd')[k]?.textContent ?? null;
  });
};

/** D2. Wraps `Number` (statics kept, through a Proxy), `parseInt` and `parseFloat`; records every call whose argument
 *  text holds three or more consecutive digits of `digits`. Returns the record and a restore. */
function watchConversions(digits: string) {
  const calls: string[] = [];
  const runs = new Set<string>();
  for (let i = 0; i + 3 <= digits.length; i += 1) runs.add(digits.slice(i, i + 3));
  const note = (name: string, args: unknown[]) => {
    for (const arg of args) {
      const text = String(arg);
      for (let i = 0; i + 3 <= text.length; i += 1) {
        if (runs.has(text.slice(i, i + 3))) {
          calls.push(`${name}(${text})`);
          return;
        }
      }
    }
  };
  const original = { Number: globalThis.Number, parseInt: globalThis.parseInt, parseFloat: globalThis.parseFloat };
  const wrappedParseInt = (...args: Parameters<typeof parseInt>) => {
    note('parseInt', args);
    return original.parseInt(...args);
  };
  const wrappedParseFloat = (...args: Parameters<typeof parseFloat>) => {
    note('parseFloat', args);
    return original.parseFloat(...args);
  };
  const wrappedNumber = new Proxy(original.Number, {
    apply(target, self, args: unknown[]) {
      note('Number', args);
      return Reflect.apply(target, self, args);
    },
    get(target, key, receiver) {
      if (key === 'parseInt') return wrappedParseInt;
      if (key === 'parseFloat') return wrappedParseFloat;
      return Reflect.get(target, key, receiver);
    },
  });
  globalThis.Number = wrappedNumber;
  globalThis.parseInt = wrappedParseInt;
  globalThis.parseFloat = wrappedParseFloat;
  return {
    calls,
    restore: () => {
      globalThis.Number = original.Number;
      globalThis.parseInt = original.parseInt;
      globalThis.parseFloat = original.parseFloat;
    },
  };
}

/** D3. Comments, string literals and template TEXT removed; a template's `${…}` expressions are kept. */
function codeOnly(source: string): string {
  let out = '';
  let i = 0;
  const templateDepth: number[] = [];
  let braces = 0;
  while (i < source.length) {
    const c = source[i]!;
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      i = source.indexOf('*/', i + 2);
      i = i < 0 ? source.length : i + 2;
      out += ' ';
    } else if (c === "'" || c === '"') {
      i += 1;
      while (i < source.length && source[i] !== c) i += source[i] === '\\' ? 2 : 1;
      i += 1;
      out += '""';
    } else if (c === '`' || (c === '}' && templateDepth.length > 0 && templateDepth[templateDepth.length - 1] === braces)) {
      if (c === '}') templateDepth.pop();
      i += 1;
      while (i < source.length && source[i] !== '`' && !(source[i] === '$' && source[i + 1] === '{')) {
        i += source[i] === '\\' ? 2 : 1;
      }
      if (source[i] === '$') {
        templateDepth.push(braces);
        i += 2;
        out += '`${';
      } else {
        i += 1;
        out += '`';
      }
    } else {
      if (c === '{') braces += 1;
      if (c === '}') braces -= 1;
      out += c;
      i += 1;
    }
  }
  return out;
}

const AMOUNT_ID = String.raw`\w*amount\w*`;
/** D3's rules, each over code-only text. */
const RULES: ReadonlyArray<[string, RegExp]> = [
  ['a lossy conversion of an amount', new RegExp(String.raw`\b(?:Number(?:\.parse(?:Int|Float))?|parseInt|parseFloat|Math\.\w+)\s*\([^)]*\b${AMOUNT_ID}`, 'i')],
  ['a number method on an amount', new RegExp(String.raw`\b${AMOUNT_ID}\s*\)?\s*\.\s*(?:toFixed|toPrecision|toLocaleString)\b`, 'i')],
  ['a number formatter', /\bIntl\s*\.\s*NumberFormat\b/],
  ['a unary sign on an amount', new RegExp(String.raw`(?:^|[=(,!?:&|;{}[\]]|\breturn)\s*[-+]\s*${AMOUNT_ID}`, 'im')],
  ['arithmetic on an amount', new RegExp(String.raw`\b${AMOUNT_ID}\s*[-*/%]\s*[\w(]|[\w)\]]\s*[-*/%]\s*${AMOUNT_ID}`, 'i')],
];
const violations = (code: string) => RULES.filter(([, rule]) => rule.test(code)).map(([name]) => name);

async function productionFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await productionFiles(full)));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

/** D4. Every production module that names an amount, and why each is on the list. */
const AMOUNT_MODULES: ReadonlyArray<{ file: string; scanned: boolean; why: string }> = [
  { file: 'features/invoices/InvoicesScreen.tsx', scanned: true, why: 'T98: reads the amount and renders its scaled form' },
  { file: 'features/invoices/amount.ts', scanned: true, why: 'T98: the scaler, string shifting only; T100: the BigInt difference; T104: `toBaseUnits`, the inverse shift' },
  { file: 'features/invoices/InvoiceDetailScreen.tsx', scanned: true, why: 'T100: reads the invoice and payment amounts, renders the paid amount and the shortfall' },
  { file: 'features/invoices/InvoiceCreateForm.tsx', scanned: true, why: 'T104: builds the base-unit amount string from the typed decimal, by string shifting (`toBaseUnits`)' },
  { file: 'features/invoices/ReceiptScreen.tsx', scanned: true, why: 'T114: reads the signed amount, renders it scaled (`scaleBaseUnits`) and as the signed base-unit string' },
  { file: 'features/admin/HeldPayments.tsx', scanned: true, why: '2026-12-26: a held payment\'s amount, shown as the base-unit string it arrives as; nothing parses it' },
  { file: 'i18n/catalogue.ts', scanned: false, why: 'the key `amountLabel`: copy, no code acts on an amount here' },
];

const MAX_SAFE = '9007199254740991';
const UINT256_MAX = '115792089237316195423570985008687907853269984665640564039457584007913129639935';

describe('invoiceAmountRenderedAsDecimalStringOnly', () => {
  describe('AC1 the amount on the screen comes from the received digits alone', () => {
    it.each([
      [MAX_SAFE, 0, MAX_SAFE],
      ['9007199254740992', 0, '9007199254740992'],
      ['9007199254740993', 0, '9007199254740993'],
      ['9007199254740994', 0, '9007199254740994'],
      [MAX_SAFE, 6, '9007199254.740991'],
      ['9007199254740992', 6, '9007199254.740992'],
      ['9007199254740993', 6, '9007199254.740993'],
      ['9007199254740994', 6, '9007199254.740994'],
      ['123456789012345678901234567890', 18, '123456789012.34567890123456789'],
      [UINT256_MAX, 18, '115792089237316195423570985008687907853269984665640564039457.584007913129639935'],
      [UINT256_MAX, 0, UINT256_MAX],
      ['300000', 6, '0.3'],
    ] as ReadonlyArray<[string, number, string]>)('%s at %i decimals reads %s', async (amount, decimals, shown) => {
      const container = await merchant(JSON.stringify([invoice(amount, decimals)]));
      expect(amounts(container)).toEqual([shown]);
    });

    it('0.1 and 0.2 are shown as sent, each exact: no float ever sums or rounds them', async () => {
      const container = await merchant(JSON.stringify([invoice('100000', 6, 1), invoice('200000', 6, 2)]));
      expect(amounts(container)).toEqual(['0.1', '0.2']);
      expect(container.textContent).not.toMatch(/0\.30000000000000004|0\.1000000000000000055/);
    });

    it('the received string is the source: the same digits in a different body render the same, whatever surrounds them', async () => {
      // A body whose amount is the last key, with whitespace inside the JSON, as a server could send it.
      const raw = JSON.stringify([invoice('x', 6)]).replace('"amount":"x"', '"amount" :  "9007199254740993"');
      const container = await merchant(raw);
      expect(amounts(container)).toEqual(['9007199254.740993']);
    });
  });

  describe('AC2 nothing converts the amount to a number during a render', () => {
    it('SENTINEL: the spies record a converted slice, and only while installed', () => {
      const watch = watchConversions('987654321');
      Number('987654321'.slice(0, 5));
      Number.parseInt('x654y', 10);
      parseFloat('1.0');
      watch.restore();
      Number('987');
      expect(watch.calls).toEqual(['Number(98765)', 'parseInt(x654y)']);
      expect(Number.isInteger(1)).toBe(true);
      expect(globalThis.Number).toBe(Number);
    });

    it.each([['9007199254740993', 6], [UINT256_MAX, 18], ['1500000', 6]] as ReadonlyArray<[string, number]>)(
      '%s: arrival, read and render make no Number, parseInt or parseFloat call holding its digits', async (amount, decimals) => {
        retainAccessToken(jwt({ roles: ['MERCHANT'] }));
        serve({ [`GET ${INVOICES}`]: async () => new Response(JSON.stringify([invoice(amount, decimals)]), { status: 200, headers: JSON_HEADERS }) });
        const watch = watchConversions(amount);
        let container: HTMLElement;
        try {
          container = await arrive(`${APP_BASENAME}/${INVOICES_PATH}`);
        } finally {
          watch.restore();
        }
        expect(amounts(container), 'the render did not reach the amount, so the spies watched nothing').toHaveLength(1);
        expect(watch.calls).toEqual([]);
      },
    );
  });

  describe('AC3 the source scan, and its reach', () => {
    it('SENTINEL: each rule flags its shape, and none fires on the shape in a comment or a string', () => {
      const shapes = [
        'const n = Number(invoice.amount);',
        'x = amount.toFixed(2);',
        'new Intl.NumberFormat().format(v);',
        'const n = +amount;',
        'const half = amount / 2;',
      ];
      shapes.forEach((shape, k) => {
        expect(violations(codeOnly(shape)), shape).toContain(RULES[k]![0]);
        expect(violations(codeOnly(`// ${shape}\n/* ${shape} */\nconst s = '${shape.replace(/'/g, '')}';`)), shape).toEqual([]);
      });
      for (const legal of ['const big = BigInt(amount);', "const s = amount + '0';", 'Number.isInteger(tokenDecimals)',
        'digits.padStart(decimals + 1, x)', 'padded.length - decimals', 'const t = `${whole}.${fraction}`;']) {
        expect(violations(codeOnly(legal)), legal).toEqual([]);
      }
      // A template's expressions are code: arithmetic inside `${…}` is still seen.
      expect(violations(codeOnly('const t = `${amount * 2}`;'))).toEqual(['arithmetic on an amount']);
    });

    it('every production module that names an amount is on the list, and the list holds nothing else', async () => {
      const found: string[] = [];
      for (const file of await productionFiles(srcDir)) {
        if (/amount/i.test(codeOnly(await readFile(file, 'utf8')))) found.push(relative(srcDir, file));
      }
      expect(found.sort(), 'a module now names an amount: add it to AMOUNT_MODULES with its reason (T100+)')
        .toEqual(AMOUNT_MODULES.map((row) => row.file).sort());
      for (const row of AMOUNT_MODULES) expect(row.why.length, row.file).toBeGreaterThan(0);
    });

    it('no scanned module converts, formats or does arithmetic on an amount (BigInt allowed)', async () => {
      for (const row of AMOUNT_MODULES.filter((entry) => entry.scanned)) {
        const code = codeOnly(await readFile(join(srcDir, row.file), 'utf8'));
        expect(code, `${row.file} was not read`).toMatch(/amount/);
        expect(violations(code), row.file).toEqual([]);
      }
    });
  });

  describe('AC4 a number on the wire is never shown', () => {
    it.each(['1500000', '9007199254740993', '1e21', '123456789012345678901234567890'])(
      'an unquoted %s: the read fails, and no run of its digits, as sent or as parsed, is on the screen', async (literal) => {
        const raw = JSON.stringify([invoice('x', 0)]).replace('"amount":"x"', `"amount":${literal}`);
        expect(raw).toContain(`"amount":${literal}`);
        const container = await merchant(raw);
        expect(container.textContent).toContain(en.invoices.failed);
        expect(amounts(container)).toBeNull();
        const parsed = String(JSON.parse(literal) as number);
        for (const digits of new Set([literal, parsed].map((text) => text.replace(/\D/g, '')))) {
          for (let i = 0; i + 3 <= digits.length; i += 1) {
            expect(container.textContent, `${digits.slice(i, i + 3)} from ${literal}`).not.toContain(digits.slice(i, i + 3));
          }
        }
      },
    );
  });

  describe('AC5', () => {
    it('still records T99 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/99\. \*\*Invoice amount is a decimal string\.\*\*/);
    });
  });
});
