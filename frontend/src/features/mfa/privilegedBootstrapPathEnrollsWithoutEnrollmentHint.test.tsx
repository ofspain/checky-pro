/**
 * T73 - R10 and L5: **the privileged bootstrap path works and shows no enrollment hint.**
 *
 * `tasks.md:139`: *"The chosen path for unenrolled MERCHANT and ADMIN accounts works and shows no enrollment
 * hint."* The path was chosen by Q13 (D-031, closed 2026-10-08) and L5 states it (`design.md:27-37`): an
 * account enrolls **while it still holds only `USER`**, in the SPA's own wizard, and only afterward does an
 * admin grant MERCHANT or ADMIN. The backend enforces the order (a 409 on the grant). **There is no separate
 * privileged-bootstrap UI**, so this suite builds nothing: it proves four properties of screens that exist.
 *
 * - **AC1, it works**: an ordinary session goes from `/app/home` to `/app/account/mfa` and completes begin →
 *   live code → ten codes → acknowledge, with exactly the two contract requests.
 * - **AC2, nothing on it can tell a USER from a MERCHANT**: no module on the path's import graph reads a role
 *   or a factor claim, or decodes a token.
 * - **AC3, nothing on it says enrollment is required**, or ties it to a role.
 * - **AC4, no bootstrap UI exists**, and **AC5, the bookkeeping that judges T73 still holds.**
 *
 * **WHY NO FIXTURE "SAYS MERCHANT".** Phase 1 framed AC1 around a token carrying `roles: ["USER"]` and a
 * second AC around one carrying MERCHANT. Phase 2 measured that this is decoration: the SPA never decodes the
 * access token, it reads the ID token for `nonce` only (`auth/idTokenNonce.ts`), and `AccountResponse` has no
 * roles field. No channel carries a role into the SPA, so two fixtures that differ only by role cannot
 * produce different renders, and a case comparing them could not fail. The claim is about SOURCE, so AC2
 * proves it there, and the token below is an opaque string with no `.` in it.
 *
 * **WHY AC2'S GRAPH STOPS AT `app/routes.tsx`** (frozen D1, overruling Phase 3 §4.2). The wizard imports
 * `ACCOUNT_PATH` from the route table, and the route table imports every screen. Followed recursively, the
 * "path" is the whole app (54 modules, measured), which already contains a legitimate decode
 * (`idTokenNonce.ts`) and will contain a legitimate role read once R27's admin area lands. That scan would
 * be refuted by the spec rather than by a defect. So `routes.tsx` is SCANNED (a role gate around the wizard
 * would be written there) but not EXPANDED, and the cut is pinned: every name the path imports from the
 * route table must be an all-caps constant. Importing a component or hook from it breaks the cut, and AC2
 * says so.
 *
 * **WHAT THIS SUITE DOES NOT CLAIM, AND WHO DOES.**
 * - The SAS refusal of an unenrolled MERCHANT/ADMIN (wrong-password copy), production-wide enrollment
 *   vocabulary, enrollment-named files and role-shaped comparisons on the sign-in path are T28's AC5-AC8
 *   (`auth/sasRefusalForUnenrolledPrivilegedAccountShowsWrongPasswordCopy.test.tsx`), cited and not widened.
 * - Each wizard step's own behaviour is T66, T67, T68 and T70's. AC1 drives them end to end, once.
 * - The exact route sets are pinned by `publicRouteSetIsExactlyTheDeclaredSet` and
 *   `routesResolveUnderAppPrefixOnly.test.tsx:271` (§4c's nine authenticated paths plus the two detail
 *   routes at `design.md:146-148`). AC4 adds only what is L5's: no bootstrap-named route.
 * - The promotion and its 409 are R27's (`OQ-T73-2`). The second-factor challenge after promotion is R9's.
 * - **Nothing links to the wizard** (`OQ-T73-1`). The spec specifies no navigation to any authenticated
 *   screen, and L5's "reachable" is about authorization. AC1 therefore navigates through the router, and
 *   cannot click.
 *
 * **THE SHIM AND THE TRANSPORT ARE THE FOURTEENTH AND FIFTEENTH COPIES** (`FU-T43-2`, still open).
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  APP_BASENAME, appRoutes, AUTHENTICATED_ROUTE_PATHS, HOME_PATH, MFA_PATH, PUBLIC_ROUTE_PATHS,
} from '../../app/routes';
import { retainAccessToken } from '../../auth/accessToken';
import { canSeeAdminArea, canSeeInvoices } from '../../auth/roles';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));
const read = (relativePath: string) => readFile(join(srcDir, relativePath), 'utf8');
/** Scans assert what code DOES, so the comments explaining it must not satisfy them (T56's three cases). */
const stripComments = (code: string) =>
  code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/[^\n]*/g, '');

const SCREEN = 'features/mfa/MfaEnrollmentScreen.tsx';
const ROUTES = 'app/routes.tsx';
const T70_SUITE = 'features/mfa/recoveryCodesRequireAcknowledgement.test.tsx';
const ROOTS = [SCREEN, 'auth/RequireSession.tsx', 'app/AuthenticatedLayout.tsx', 'app/HomeScreen.tsx'];
const LAYOUT = 'app/AuthenticatedLayout.tsx';
/** R27's role read (task 81): on the path through the layout, and held by its own case in AC2. */
const ROLES_MODULE = 'auth/roles.ts';

/** Opaque, as the SPA treats it, and with no `.` - so nothing on the path could split it into claims. */
const TOKEN = 'a-token-this-tab-holds';
const BEGIN_PATH = '/accounts/me/mfa/totp';
const CONFIRM_PATH = '/accounts/me/mfa/totp/confirm';
const LIVE_CODE = '123456';
/** T66's measured shape: issuer-prefixed account UUID, a 32-character Base32 secret, an `issuer` param. */
const URI = 'otpauth://totp/Themistra:5f4d3c2b-1a09-4877-8e65-d4c3b2a19087'
  + '?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Themistra&algorithm=SHA1&digits=6&period=30';
/** Ten distinct 43-character base64url codes, the measured length. `ZQXJ` matches nothing else in the tree. */
const CODES = Array.from({ length: 10 }, (_, i) =>
  `ZQXJ${i}lI1O0_-${'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMN'}`.slice(0, 43));

/** R10's sense of "hint": a word saying enrollment is REQUIRED, or tying it to a role. */
const REQUIREMENT = /\b(required|requires?|must|mandatory|need to|have to)\b/i;
const ROLE = /\b(merchants?|admin(istrator)?s?|privilege[ds]?|roles?)\b/i;

type Sent = { path: string; method: string; body: string; authorization: string | null; url: string };

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

/** Begin answers 201 with the URI, unless told to fail; confirm answers 200 with the codes. */
function installTransport(beginFails = false): { sent: Sent[] } {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    sent.push({
      path: url.pathname, url: request.url, method: request.method,
      body: await request.clone().text(), authorization: request.headers.get('Authorization'),
    });
    const json = { 'Content-Type': 'application/json' };
    if (url.pathname === BEGIN_PATH) {
      return beginFails
        ? new Response(null, { status: 500 })
        : new Response(JSON.stringify({ provisioningUri: URI }), { status: 201, headers: json });
    }
    if (url.pathname === CONFIRM_PATH) {
      return new Response(JSON.stringify({ recoveryCodes: CODES }), { status: 200, headers: json });
    }
    return new Response(null, { status: 404 });
  }));
  return { sent };
}

let mounted: { root: Root; container: HTMLElement } | undefined;
let router: ReturnType<typeof createMemoryRouter> | undefined;

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

async function settleUntil(ready: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !ready(); attempt += 1) await settle();
}

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  router = createMemoryRouter(appRoutes, {
    basename: APP_BASENAME,
    initialEntries: [`${APP_BASENAME}/${path}`],
  });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(
      <I18nextProvider i18n={createI18n()}>
        <RouterProvider router={router!} />
      </I18nextProvider>,
    );
  });
  await settle();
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
  router = undefined;
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const codeField = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]');
const submitControl = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[type="submit"]');
const box = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="checkbox"]');
const heading = (container: HTMLElement) => container.querySelector('h1');
const accountLink = (container: HTMLElement) =>
  [...container.querySelectorAll('a')].find((link) => link.textContent === en.mfa.accountLinkLabel);

/** Everything a visitor can read or hear on the current view: text, and the attributes that are spoken. */
function visibleWords(container: HTMLElement): string {
  const attributes = [...container.querySelectorAll('*')].flatMap((element) =>
    ['aria-label', 'title', 'placeholder', 'alt'].map((name) => element.getAttribute(name) ?? ''));
  return [container.textContent ?? '', ...attributes].join(' \n ');
}

type View = { step: string; words: string };

/**
 * **THE DRIVER ASSERTS EVERY STEP IT REACHED** before any case claims anything about the path: a negative
 * claim over a wizard that never rendered passes for the wrong reason (`TR-T71-41`, T72's canary). Returns
 * what was readable at each of the five steps, so AC3 scans exactly what AC1 proved was reached.
 */
async function walkThePath(): Promise<{ container: HTMLElement; sent: Sent[]; views: View[] }> {
  const { sent } = installTransport();
  const views: View[] = [];
  const container = await arrive(HOME_PATH);
  expect(heading(container)?.textContent, 'home did not render, so the path does not start where L5 says')
    .toBe(en.home.heading);
  expect(sent, 'home sent a request, so the path is not the one this suite describes').toEqual([]);
  views.push({ step: 'home', words: visibleWords(container) });

  // No link exists (OQ-T73-1), so this is the router, not a click.
  await act(async () => {
    await router!.navigate(`/${MFA_PATH}`);
  });
  await settleUntil(() => codeField(container) !== null);
  expect(heading(container)?.textContent, 'the wizard did not render at the MFA route').toBe(en.mfa.heading);
  expect(container.textContent, 'begin did not show the provisioning URI, so the path stopped at step one')
    .toContain(URI);
  expect(codeField(container), 'there is no field for the live code').not.toBeNull();
  views.push({ step: 'provisioning shown', words: visibleWords(container) });

  await type(codeField(container)!, LIVE_CODE);
  await act(async () => {
    submitControl(container)!.click();
  });
  await settleUntil(() => box(container) !== null);
  for (const code of CODES) {
    expect(container.textContent, `recovery code ${code} is not on screen, so the path stopped at confirm`)
      .toContain(code);
  }
  expect(box(container), 'the acknowledgement never rendered').not.toBeNull();
  expect(accountLink(container), 'the gate was open before the acknowledgement').toBeUndefined();
  views.push({ step: 'codes shown', words: visibleWords(container) });

  await act(async () => {
    box(container)!.click();
  });
  await settle();
  expect(box(container)!.checked, 'the acknowledgement did not tick').toBe(true);
  expect(accountLink(container), 'the acknowledgement did not release the gate').not.toBeUndefined();
  views.push({ step: 'acknowledged', words: visibleWords(container) });
  return { container, sent, views };
}

// ---------------------------------------------------------------------------------------------------
// The import graph (AC2)
// ---------------------------------------------------------------------------------------------------

const importSpecifiers = (code: string) =>
  [...stripComments(code).matchAll(/(?:\bfrom\s+|\bimport\s+)'(\.{1,2}\/[^']+)'/g)].map((m) => m[1]!);

function resolveImport(fromFile: string, specifier: string): string | null {
  const base = normalize(join(dirname(fromFile), specifier));
  for (const candidate of [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    if (existsSync(join(srcDir, candidate))) return candidate;
  }
  return null;
}

/** Relative imports from the four roots, scanning `routes.tsx` but never expanding it (frozen D1). */
async function pathGraph(): Promise<Map<string, string>> {
  const graph = new Map<string, string>();
  const queue = [...ROOTS];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (graph.has(file)) continue;
    const code = await read(file);
    graph.set(file, code);
    if (file === ROUTES) continue;
    for (const specifier of importSpecifiers(code)) {
      const target = resolveImport(file, specifier);
      if (target !== null && !/\.test\.tsx?$/.test(target)) queue.push(target);
    }
  }
  return graph;
}

/** Each needle names what it would mean on this path. Run over comment-stripped source only. */
const ROLE_OR_FACTOR_READS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\broles\b/, 'reads a `roles` claim'],
  [/\bauthorities\b/, 'reads Spring-style `authorities`'],
  [/\bamr\b/, 'reads the authentication-methods claim, which says whether a second factor was used'],
  [/\bacr\b/, 'reads the authentication-context claim'],
  [/\batob\s*\(/, 'base64-decodes something, which is how a JWT payload is read'],
  [/jwt/i, 'names a JWT decoder'],
  [/\.split\(\s*['"]\.['"]\s*\)/, 'splits a string on `.`, which is how a JWT is cut into its parts'],
];

const roleOrFactorFindings = (code: string) =>
  ROLE_OR_FACTOR_READS.filter(([needle]) => needle.test(stripComments(code))).map(([, why]) => why);

/** What a module imports from the route table, by name. */
const namesFromRoutes = (code: string) =>
  [...stripComments(code).matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'[./]*\/?app\/routes'|import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'\.\/routes'/g)]
    .flatMap((m) => (m[1] ?? m[2] ?? '').split(','))
    .map((name) => name.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]!)
    .filter((name) => name.length > 0);

/**
 * PHASE 9 (Kimi Phase 8 §4.2). An all-caps NAME is a convention, not a guarantee: `export const REQUIRE_ROLE =
 * RequireRole;` would pass it while re-exporting code the graph never expands. What makes the cut honest is
 * that each name the path takes is DECLARED in the route table as a string, or as a list of strings and path
 * constants - so there is nothing behind it to scan. Returns the declaration's value, or null if it is not one.
 */
function plainRouteConstant(routes: string, name: string): string | null {
  const match = stripComments(routes).match(
    new RegExp(`^export const ${name} = ('[^'\\n]*'|\\[[^\\]]*\\] as const);`, 'm'));
  if (!match) return null;
  const value = match[1]!;
  if (value.startsWith("'")) return value;
  const items = value.slice(1, value.lastIndexOf(']')).split(',').map((item) => item.trim()).filter(Boolean);
  return items.every((item) => /^'[^']*'$/.test(item) || /^[A-Z][A-Z0-9_]*_PATH$/.test(item)) ? value : null;
}

const BOOTSTRAP_ROUTE = /bootstrap|enrol|setup|privileg|first-?login|merchant|onboard/i;
const MFA_ROUTE = /mfa|totp|two-factor|2fa/i;

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});

afterEach(async () => {
  await unmount();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('privilegedBootstrapPathEnrollsWithoutEnrollmentHint', () => {
  // =================================================================================================
  describe('the fixtures are the shapes the server really sends', () => {
    it('pins the measured provisioning URI, the code length, and an opaque token', () => {
      const secret = new URL(URI).searchParams.get('secret');
      expect(secret, 'the secret is not the 32-character Base32 T66 measured').toMatch(/^[A-Z2-7]{32}$/);
      expect(new URL(URI).searchParams.get('issuer'), 'the URI lost its issuer parameter').toBe('Themistra');
      expect(URI, 'the label is not issuer:account-UUID').toMatch(/^otpauth:\/\/totp\/Themistra:[0-9a-f-]{36}\?/);
      for (const code of CODES) {
        expect(code, `${code} is not a 43-character base64url code`).toMatch(/^[A-Za-z0-9_-]{43}$/);
      }
      expect(new Set(CODES).size, 'two codes are equal, so a per-code check could pass twice').toBe(10);
      expect(TOKEN, 'the token has a `.`, so it could be decoded and the "opaque" claim is false')
        .not.toContain('.');
    });
  });

  // =================================================================================================
  describe('AC1 the path completes under an ordinary session', () => {
    it('starts at home, reaches the wizard at the MFA route, and ends with the gate released', async () => {
      const { container } = await walkThePath();
      expect(router!.state.location.pathname, 'the path ended somewhere other than the wizard')
        .toBe(`${APP_BASENAME}/${MFA_PATH}`);
      expect(container.textContent, 'the acknowledged view lost the codes').toContain(CODES[0]);
    });

    it('sends exactly the two contract requests, in order, and nothing else', async () => {
      const { sent } = await walkThePath();
      expect(sent.map((call) => `${call.method} ${call.path}`)).toEqual([
        `POST ${BEGIN_PATH}`, `POST ${CONFIRM_PATH}`,
      ]);
      expect(JSON.parse(sent[1]!.body), 'confirm did not carry the live code the visitor typed')
        .toEqual({ code: LIVE_CODE });
    });

    it('authenticates both with the opaque token alone, and asks for nothing role- or factor-shaped', async () => {
      const { sent } = await walkThePath();
      expect(sent.length, 'nothing was sent, so the negatives below would hold over an empty set').toBe(2);
      for (const call of sent) {
        expect(call.authorization, `${call.path} did not carry this tab's bearer`).toBe(`Bearer ${TOKEN}`);
        const asked = `${call.url}\n${call.body}`;
        expect(asked, `${call.path} named a role or a factor claim`)
          .not.toMatch(/role|merchant|admin|privileg|\bamr\b|\bacr\b/i);
      }
    });
  });

  // =================================================================================================
  describe('AC2 nothing on the path can tell a USER from a MERCHANT', () => {
    it('builds a graph that holds the four roots, the token holder and the route table', async () => {
      const graph = await pathGraph();
      for (const file of [...ROOTS, 'auth/accessToken.ts', ROUTES, 'api/client.ts']) {
        expect(graph.has(file), `${file} is not in the graph, so AC2 would scan around it`).toBe(true);
      }
      expect(graph.size, 'the graph is implausibly small for four screens and their primitives')
        .toBeGreaterThan(20);
      // PHASE 9 (Kimi Phase 8 §4.3). The extractor reads static `from '…'` and `import '…'` only. A dynamic
      // import on the path would be an edge it cannot see, so its absence is pinned rather than assumed.
      for (const [file, code] of graph) {
        expect(stripComments(code), `${file} loads a module dynamically, an edge the graph cannot follow`)
          .not.toMatch(/\bimport\s*\(|\brequire\s*\(/);
      }
      expect("const m = await import('./x');", 'the dynamic-import probe cannot see one')
        .toMatch(/\bimport\s*\(|\brequire\s*\(/);
    });

    it('cuts at the route table honestly: the path imports only constants from it', async () => {
      const graph = await pathGraph();
      const imported = [...graph.entries()].flatMap(([file, code]) =>
        namesFromRoutes(code).map((name) => ({ file, name })));
      expect(imported.length, 'nothing on the path imports from the route table, so this case is vacuous')
        .toBeGreaterThan(0);
      expect(imported.map(({ name }) => name), 'the wizard no longer reads ACCOUNT_PATH from the route table')
        .toContain('ACCOUNT_PATH');
      for (const { file, name } of imported) {
        expect(name, `${file} imports ${name} from the route table, which is not a constant - so the path `
          + 'now reaches code AC2 does not expand, and the cut in frozen D1 no longer holds').toMatch(/^[A-Z][A-Z0-9_]*$/);
      }
      expect(namesFromRoutes("import { RequireRole, HOME_PATH } from '../app/routes';"),
        'the import reader cannot see a component imported from the route table')
        .toEqual(['RequireRole', 'HOME_PATH']);
    });

    it('takes only plain strings from the route table, so the cut hides no code behind a name', async () => {
      const graph = await pathGraph();
      const routes = graph.get(ROUTES)!;
      // The reader is probed in both directions before it is trusted.
      expect(plainRouteConstant("export const X_PATH = 'x';", 'X_PATH')).toBe("'x'");
      expect(plainRouteConstant("export const XS = [\n  X_PATH,\n  'y',\n] as const;", 'XS')).not.toBeNull();
      expect(plainRouteConstant('export const REQUIRE_ROLE = RequireRole;', 'REQUIRE_ROLE'),
        'an all-caps re-export of a component reads as a plain constant').toBeNull();
      expect(plainRouteConstant('export const XS = [\n  requireRole(X_PATH),\n] as const;', 'XS'),
        'a list holding a call reads as a list of paths').toBeNull();
      const names = [...new Set([...graph.values()].flatMap((code) => namesFromRoutes(code)))];
      expect(names.length, 'nothing on the path imports from the route table').toBeGreaterThan(0);
      for (const name of names) {
        expect(plainRouteConstant(routes, name), `${name} is not declared in the route table as a string or `
          + 'a list of paths, so the path reaches code through it that AC2 does not expand').not.toBeNull();
      }
    });

    it('flags each needle in a synthetic source, and ignores it in a comment', () => {
      const sentinels = [
        'const r = claims.roles;', 'if (user.authorities) {}', 'const f = claims.amr;', 'claims.acr',
        'const p = atob(part);', 'import { jwtDecode } from "x";', "const [, body] = token.split('.');",
      ];
      expect(sentinels.length, 'a needle has no sentinel').toBe(ROLE_OR_FACTOR_READS.length);
      sentinels.forEach((sentinel, i) => {
        expect(roleOrFactorFindings(sentinel), `needle ${i} does not flag "${sentinel}"`)
          .toContain(ROLE_OR_FACTOR_READS[i]![1]);
        expect(roleOrFactorFindings(`/* ${sentinel} */\n// ${sentinel}`),
          `needle ${i} fires on a comment, so the screen's L5 header could trip or satisfy it`).toEqual([]);
      });
      expect(roleOrFactorFindings('const status = account.status;'), 'a neutral line is flagged').toEqual([]);
    });

    it('finds no role read, factor read or token decode in any module on the path (cites T28 AC7)', async () => {
      const graph = await pathGraph();
      for (const [file, code] of graph) {
        // TASK 81: the one exempt edge, held by the case below. The layout imports R27's hook by the module's
        // name, `'../auth/roles'`, and the module itself decodes the token for `roles`. Neither is exempt
        // from anything else: only that one specifier is blanked, and only in the layout.
        if (file === ROLES_MODULE) continue;
        const scanned = file === LAYOUT ? code.replace(`'../auth/roles'`, "''") : code;
        expect(roleOrFactorFindings(scanned), `${file}: on the bootstrap path, something now distinguishes a `
          + 'USER from a MERCHANT, which L5 says the wizard must not').toEqual([]);
      }
    });

    it('the role reads on the path (tasks 81, 98) show the bootstrap account exactly what any plain account sees', async () => {
      /*
       * L5 and R10: the wizard must not tell the user that enrollment is required. Task 81 put a role read in the
       * authenticated layout, which every screen on this path renders inside, and kept it from naming MERCHANT.
       *
       * TASK 98 NARROWED THIS CASE, AND SAYS WHY (frozen D1; recorded in its 05 as a deviation, for the owner).
       * The banner now offers "Invoices" to a token holding MERCHANT (R31: invoices are MERCHANT's alone), so the
       * role module names MERCHANT once. This case used to read L5 as "nothing on the path can tell a USER from a
       * MERCHANT". What L5 and R10 protect is narrower: the BOOTSTRAP account, which enrolls while it holds only
       * USER, must see nothing that hints enrollment is required. That still holds, and is what is asserted:
       * - for the bootstrap account (`[]`, as the claim is measured to be, or `['USER']`) every role read answers
       *   false, so its chrome is the chrome it had before task 98;
       * - the one read that answers true for MERCHANT offers invoices, which says nothing about enrollment: a token
       *   can only hold MERCHANT once enrollment is confirmed (`RoleRequiresConfirmedMfaException`, a 409 on the grant).
       */
      const graph = await pathGraph();
      expect([...graph.keys()], 'the exemption above names a module that is not on the path').toContain(ROLES_MODULE);
      const code = stripComments(graph.get(ROLES_MODULE)!);
      expect(code.match(/MERCHANT/g), 'the role module names MERCHANT somewhere other than the invoices offer')
        .toEqual(['MERCHANT']);
      expect(code).toMatch(/function canSeeInvoices\([^)]*\): boolean \{\s*return roles\.includes\('MERCHANT'\);\s*\}/);
      expect(code, 'the role module now names USER, so it could tell one apart').not.toMatch(/\bUSER\b/);
      for (const roles of [[], ['USER']]) {
        expect(canSeeAdminArea(roles), JSON.stringify(roles)).toBe(false);
        expect(canSeeInvoices(roles), JSON.stringify(roles)).toBe(false);
      }
      for (const roles of [['MERCHANT'], ['USER', 'MERCHANT']]) {
        expect(canSeeAdminArea(roles), JSON.stringify(roles)).toBe(false);
        expect(canSeeInvoices(roles), JSON.stringify(roles)).toBe(true);
      }
      // And the layout reaches them through the hooks alone, not the token or the decoder.
      const layout = stripComments(graph.get(LAYOUT)!);
      expect([...layout.matchAll(/import \{([^}]*)\} from '\.\.\/auth\/roles'/g)].map((m) => m[1]!.trim()))
        .toEqual(['useCanSeeAdminArea, useCanSeeInvoices']);
    });
  });

  // =================================================================================================
  describe('AC3 nothing on the path says enrollment is required, or ties it to a role', () => {
    it('flags a requirement sentinel and a role sentinel, and passes a neutral sentence', () => {
      expect('Two-factor authentication is required for merchants.').toMatch(REQUIREMENT);
      expect('You must set this up first.').toMatch(REQUIREMENT);
      expect('Two-factor authentication is required for merchants.').toMatch(ROLE);
      expect('Admin accounts need an authenticator.').toMatch(ROLE);
      expect('Privileged accounts are promoted later.').toMatch(ROLE);
      // PLURALS, because the first draft of ROLE missed "merchants" and this case is what caught it.
      for (const word of ['merchants', 'admins', 'administrators', 'privileges', 'roles']) {
        expect(`For ${word} only.`, `ROLE misses "${word}"`).toMatch(ROLE);
      }
      const neutral = 'Scan this code with your authenticator app.';
      expect(neutral).not.toMatch(REQUIREMENT);
      expect(neutral).not.toMatch(ROLE);
    });

    it('renders no requirement or role word on any view from home to the acknowledged codes (cites T28 AC5)', async () => {
      const { views } = await walkThePath();
      expect(views.map((view) => view.step), 'the walk skipped a step, so a view went unscanned')
        .toEqual(['home', 'provisioning shown', 'codes shown', 'acknowledged']);
      for (const { step, words } of views) {
        expect(words.trim().length, `the ${step} view was empty`).toBeGreaterThan(0);
        expect(words, `the ${step} view says enrollment is required`).not.toMatch(REQUIREMENT);
        expect(words, `the ${step} view ties enrollment to a role`).not.toMatch(ROLE);
      }
    });

    it('holds no requirement or role word in any mfa.* catalogue value (cites T28 AC8)', () => {
      const values = Object.entries(en.mfa ?? {});
      expect(values.length, 'the mfa section is missing or nearly empty, so this scan reads nothing')
        .toBeGreaterThan(40);
      for (const [key, value] of values) {
        expect(typeof value, `mfa.${key} is not a string, so the scan below would skip it`).toBe('string');
        expect(value, `mfa.${key} says enrollment is required`).not.toMatch(REQUIREMENT);
        expect(value, `mfa.${key} ties enrollment to a role`).not.toMatch(ROLE);
      }
    });
  });

  // =================================================================================================
  describe('AC4 there is no privileged-bootstrap UI', () => {
    it('flags a bootstrap-named route, and lets the real MFA route through', () => {
      for (const sentinel of ['account/bootstrap', 'merchant/setup', 'first-login', 'enroll', 'onboarding']) {
        expect(sentinel, `the bootstrap expression misses "${sentinel}"`).toMatch(BOOTSTRAP_ROUTE);
      }
      expect(MFA_PATH, 'the real MFA route reads as a bootstrap route').not.toMatch(BOOTSTRAP_ROUTE);
      expect('admin', '`admin` is a §4c route (R27), a promotion target, not a bootstrap surface')
        .not.toMatch(BOOTSTRAP_ROUTE);
    });

    it('declares no route that names a bootstrap, an enrollment or a role (cites T28 AC6)', () => {
      const all = [...PUBLIC_ROUTE_PATHS, ...AUTHENTICATED_ROUTE_PATHS];
      expect(all.length, 'the route sets are empty, so this case reads nothing').toBeGreaterThan(15);
      for (const path of all) {
        expect(path, `${path} is a separate bootstrap surface, which L5 says does not exist`)
          .not.toMatch(BOOTSTRAP_ROUTE);
      }
    });

    it('has exactly one MFA route, and it is the session-gated wizard', () => {
      const all = [...PUBLIC_ROUTE_PATHS, ...AUTHENTICATED_ROUTE_PATHS];
      expect(all.filter((path) => MFA_ROUTE.test(path))).toEqual([MFA_PATH]);
      expect(AUTHENTICATED_ROUTE_PATHS as readonly string[], 'the wizard is not behind the session gate')
        .toContain(MFA_PATH);
      expect(PUBLIC_ROUTE_PATHS as readonly string[], 'the wizard is public, so it would run without a bearer')
        .not.toContain(MFA_PATH);
    });
  });

  // =================================================================================================
  describe('AC5 the bookkeeping that judges T73 still holds', () => {
    it('names exactly three MFA endpoints on the screen, none of them T73\'s', async () => {
      const code = stripComments(await read(SCREEN));
      const paths = [...new Set([...code.matchAll(/'(\/accounts\/me\/mfa[^']*)'/g)].map((m) => m[1]!))].sort();
      expect(paths).toEqual([
        '/accounts/me/mfa/recovery-codes', '/accounts/me/mfa/totp', '/accounts/me/mfa/totp/confirm',
      ]);
    });

    it('keeps T70\'s judgement that T73 exercises the screen but owns no word on it', async () => {
      const t70 = await read(T70_SUITE);
      const at = t70.indexOf('T73 EXERCISES THIS VERY SCREEN');
      expect(at, 'T70 no longer records its judgement of T73').toBeGreaterThan(-1);
      expect(t70.slice(at, at + 400), 'T70 no longer says T73 owns no words on the screen')
        .toContain('It owns no WORDS here');
      expect(t70, 'T70 no longer pins task 73 by this suite\'s name')
        .toContain('privilegedBootstrapPathEnrollsWithoutEnrollmentHint');
      const tasks = await read('../../spec/frontend/tasks.md');
      expect(tasks, 'tasks.md no longer names this suite as task 73\'s verification')
        .toMatch(/^73\. \*\*Privileged bootstrap path\.\*\*.*`privilegedBootstrapPathEnrollsWithoutEnrollmentHint`/m);
    });
  });
});
