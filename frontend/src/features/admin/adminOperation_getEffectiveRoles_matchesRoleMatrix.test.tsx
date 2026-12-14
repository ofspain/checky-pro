/**
 * T88 - R27: **ADMIN is offered `getEffectiveRoles`; COMPLIANCE is not.** (`tasks.md:160`)
 *
 * Frozen brief: `.ai/prompts/frontend/T88/artifacts/04-frozen-task-brief.md`. After the lookup's 200, and only then,
 * the shown account's effective roles are read and shown as a Roles row: the server answers an UNKNOWN account with
 * `200 []` (measured), so the list means "no roles" only once the lookup has proven the account. Roles have their own
 * counter (D2): a later lookup discards them, a confirmed action does not - no action changes roles (measured).
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PATH, APP_BASENAME, appRoutes } from '../../app/routes';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const srcDir = dirname(dirname(dirname(expect.getState().testPath as string)));

const TEST_UUID = '550e8400-e29b-41d4-a716-446655440000';
const OTHER_UUID = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
const ADMIN_ROUTE = `${APP_BASENAME}/${ADMIN_PATH}`;
const ACCOUNT_PATH = '/admin/accounts';

/** base64url, no padding, UTF-8 - the encoding a real JWT segment uses. */
function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const jwt = (claims: Record<string, unknown>) =>
  `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', ...claims })}.signature`;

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

function input(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector('input[type="text"]');
}

function submitButton(container: HTMLElement): HTMLButtonElement | null {
  return container.querySelector('button[type="submit"]');
}

async function typeValue(container: HTMLElement, value: string): Promise<void> {
  const field = input(container);
  expect(field, 'text field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

async function submit(container: HTMLElement): Promise<void> {
  const button = submitButton(container);
  expect(button, 'submit button is missing').not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  // TASK 94: the role catalogue reads `GET /admin/roles` on arrival and after a create. That read is T94's to count,
  // in its own suite; here it is answered `[]` apart from `mockFetch`, so this suite's calls stay the ones it was
  // written about (call indexes, counts and once-only answers included).
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    // TASK 96: the template catalogue reads `GET /admin/role-templates` on arrival too; T96's suite counts it.
    input instanceof Request && input.method === 'GET'
      && (pathnameOf(input) === '/admin/roles' || pathnameOf(input) === '/admin/role-templates')
      ? Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }))
      // TASK 97: the audit log's arrival read, for ADMIN and COMPLIANCE alike; T97's suite counts it. An empty page.
      : input instanceof Request && input.method === 'GET' && pathnameOf(input) === '/admin/audit'
        ? Promise.resolve(new Response(JSON.stringify({
        content: [], first: true, last: true, number: 0, totalPages: 0, totalElements: 0, size: 50, numberOfElements: 0,
        empty: true,
      }), { status: 200, headers: { 'content-type': 'application/json' } }))
        : mockFetch(input, init)));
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

function account(status: string, uuid: string = TEST_UUID): Response {
  return new Response(JSON.stringify({
    accountUuid: uuid, email: 'held-back@example.com', emailVerified: true, status, createdAt: '2026-01-01T00:00:00Z',
  }), { status: 200, headers: JSON_HEADERS });
}

const names = (list: unknown) => new Response(JSON.stringify(list), { status: 200, headers: JSON_HEADERS });

const problem = (status: number) => new Response(
  JSON.stringify({ type: 'https://checky.pro/problems/x', title: 'SERVER TITLE', status, detail: 'SERVER DETAIL' }),
  { status, headers: { 'content-type': 'application/problem+json' } },
);

const lookupPath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}`;
const rolesPath = (uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/roles`;

/** Answers `METHOD path` from `handlers`; anything else is a test failure, not a silent 404. */
function serve(handlers: Record<string, () => Promise<Response>>): void {
  mockFetch.mockImplementation(async (input) => {
    const request = input as Request;
    const handler = handlers[`${request.method} ${pathnameOf(request)}`];
    if (!handler) throw new Error(`unexpected request: ${request.method} ${request.url}`);
    return handler();
  });
}

const requests = () => mockFetch.mock.calls.map((call) => `${(call[0] as Request).method} ${pathnameOf(call[0] as Request)}`);
const rolesRequests = () => requests().filter((request) => request.endsWith('/roles'));

/** The value beside the label `label` in the account's field list, or null when there is no such row. */
function field(container: HTMLElement, label: string): string | null {
  const term = [...container.querySelectorAll('dt')].find((dt) => dt.textContent === label);
  const cell = term?.nextElementSibling;
  return cell?.tagName === 'DD' ? cell.textContent : null;
}

const roles = (container: HTMLElement) => field(container, en.admin.rolesLabel);
const labels = (container: HTMLElement) => [...container.querySelectorAll('dt')].map((dt) => dt.textContent);

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
}

/** focus() then click(): jsdom's click moves no focus. */
async function press(button: HTMLButtonElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

async function admin(): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['ADMIN'] }));
  return arrive(ADMIN_ROUTE);
}

async function lookUp(container: HTMLElement, uuid: string = TEST_UUID): Promise<void> {
  await typeValue(container, uuid);
  await submit(container);
}

async function land(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await settle();
}

describe('adminOperation_getEffectiveRoles_matchesRoleMatrix', () => {
  describe('AC1 who is offered it', () => {
    it('ADMIN: the shown account gains a Roles row, after Created', async () => {
      serve({ [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: async () => names(['MERCHANT']) });
      const container = await admin();
      await lookUp(container);
      expect(labels(container)).toEqual([en.admin.accountUuidLabel, en.admin.emailLabel, en.admin.emailVerifiedLabel,
        en.admin.statusLabel, en.admin.createdAtLabel, en.admin.rolesLabel]);
      expect(roles(container)).toBe('MERCHANT');
    });

    it('COMPLIANCE: its actions run, and no roles request is ever sent', async () => {
      serve({ [`POST ${ACCOUNT_PATH}/${TEST_UUID}/unlock`]: async () => new Response(null, { status: 200 }) });
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      await typeValue(container, TEST_UUID);
      await press(buttonNamed(container, en.admin.unlockAction), 'Unlock');
      await press(buttonNamed(container, en.admin.unlockConfirmAction), 'Confirm');
      expect(requests()).toEqual([`POST ${ACCOUNT_PATH}/${TEST_UUID}/unlock`]);
      expect(container.querySelector('dt'), 'COMPLIANCE sees a field list').toBeNull();
    });
  });

  describe('AC2 read only after the lookup proves the account, and for the account it proved', () => {
    it('the lookup first, then the roles of the same account: nothing else', async () => {
      serve({ [`GET ${lookupPath()}`]: async () => account('LOCKED'), [`GET ${rolesPath()}`]: async () => names([]) });
      const container = await admin();
      await lookUp(container);
      expect(requests()).toEqual([`GET ${lookupPath()}`, `GET ${rolesPath()}`]);
    });

    it('the field changed to B while A was looked up: the roles read is A\'s', async () => {
      const lookup = held();
      serve({ [`GET ${lookupPath()}`]: () => lookup.promise, [`GET ${rolesPath()}`]: async () => names(['ADMIN']) });
      const container = await admin();
      await lookUp(container);
      await typeValue(container, OTHER_UUID);
      await act(async () => lookup.control.release(account('ACTIVE')));
      await land();
      expect(rolesRequests()).toEqual([`GET ${rolesPath()}`]);
      expect(roles(container)).toBe('ADMIN');
    });

    const REFUSED: ReadonlyArray<[string, () => Promise<Response>]> = [
      ['404', async () => problem(404)],
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
    ];

    it.each(REFUSED)('a lookup answered %s reads no roles and shows no Roles row', async (_label, reply) => {
      serve({ [`GET ${lookupPath()}`]: reply });
      const container = await admin();
      await lookUp(container);
      expect(requests()).toEqual([`GET ${lookupPath()}`]);
      expect(container.textContent).not.toContain(en.admin.rolesLabel);
    });

    it('an invalid entry sends nothing at all', async () => {
      const container = await admin();
      await lookUp(container, 'not-a-uuid');
      expect(container.textContent, 'the validation line did not render').toContain(en.admin.enterAccountId);
      expect(requests()).toEqual([]);
    });
  });

  describe('AC3 what the row says', () => {
    it('names, sorted, joined by a comma', async () => {
      serve({ [`GET ${lookupPath()}`]: async () => account('ACTIVE'),
        [`GET ${rolesPath()}`]: async () => names(['MERCHANT', 'COMPLIANCE', 'ADMIN']) });
      const container = await admin();
      await lookUp(container);
      expect(roles(container)).toBe('ADMIN, COMPLIANCE, MERCHANT');
    });

    it('an empty list is None', async () => {
      serve({ [`GET ${lookupPath()}`]: async () => account('PENDING_VERIFICATION'), [`GET ${rolesPath()}`]: async () => names([]) });
      const container = await admin();
      await lookUp(container);
      expect(roles(container)).toBe(en.admin.rolesNone);
    });

    it('in flight it is Loading, with the account already shown; then the names', async () => {
      const read = held();
      serve({ [`GET ${lookupPath()}`]: async () => account('SUSPENDED'), [`GET ${rolesPath()}`]: () => read.promise });
      const container = await admin();
      await lookUp(container);
      expect(roles(container)).toBe(en.admin.rolesLoading);
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusSuspended);
      await act(async () => read.control.release(names(['MERCHANT'])));
      await land();
      expect(roles(container)).toBe('MERCHANT');
    });

    const UNREADABLE: ReadonlyArray<[string, () => Promise<Response>]> = [
      ['500', async () => problem(500)],
      ['403', async () => problem(403)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 200 that is an object', async () => names({ roles: ['ADMIN'] })],
      ['a 200 holding a number', async () => names(['ADMIN', 1])],
      ['a 200 that is not JSON', async () => new Response('not json', { status: 200, headers: JSON_HEADERS })],
    ];

    it.each(UNREADABLE)('%s: Could not be loaded, and the account is still shown', async (_label, reply) => {
      serve({ [`GET ${lookupPath()}`]: async () => account('LOCKED'), [`GET ${rolesPath()}`]: reply });
      const container = await admin();
      await lookUp(container);
      expect(roles(container)).toBe(en.admin.rolesFailed);
      expect(field(container, en.admin.accountUuidLabel)).toBe(TEST_UUID);
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusLocked);
      expect(container.textContent).not.toMatch(/SERVER|ADMIN/);
    });
  });

  describe('AC4 whose roles they are', () => {
    it("A's roles landing after B is shown never render; B's do", async () => {
      const readA = held();
      const readB = held();
      serve({
        [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: () => readA.promise,
        [`GET ${lookupPath(OTHER_UUID)}`]: async () => account('LOCKED', OTHER_UUID),
        [`GET ${rolesPath(OTHER_UUID)}`]: () => readB.promise,
      });
      const container = await admin();
      await lookUp(container);
      await lookUp(container, OTHER_UUID);
      await act(async () => readA.control.release(names(['ADMIN'])));
      await land();
      expect(field(container, en.admin.accountUuidLabel)).toBe(OTHER_UUID);
      expect(roles(container), "A's roles rendered beside B").toBe(en.admin.rolesLoading);
      await act(async () => readB.control.release(names(['COMPLIANCE'])));
      await land();
      expect(roles(container)).toBe('COMPLIANCE');
    });

    it("A's roles FAILING after B is shown do not mark B's as failed", async () => {
      const readA = held();
      serve({
        [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: () => readA.promise,
        [`GET ${lookupPath(OTHER_UUID)}`]: async () => account('LOCKED', OTHER_UUID),
        [`GET ${rolesPath(OTHER_UUID)}`]: async () => names(['COMPLIANCE']),
      });
      const container = await admin();
      await lookUp(container);
      await lookUp(container, OTHER_UUID);
      expect(roles(container)).toBe('COMPLIANCE');
      await act(async () => readA.control.fail());
      await land();
      expect(roles(container)).toBe('COMPLIANCE');
    });

    it('an action confirmed while the roles load does not stop them: they land (frozen D2)', async () => {
      const read = held();
      serve({
        [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: () => read.promise,
        [`POST ${lookupPath()}/suspend`]: async () => account('SUSPENDED'),
      });
      const container = await admin();
      await lookUp(container);
      await press(buttonNamed(container, en.admin.suspendAction), 'Suspend');
      await press(buttonNamed(container, en.admin.suspendConfirmAction), 'Confirm');
      expect(field(container, en.admin.statusLabel), 'the suspend did not land').toBe(en.admin.statusSuspended);
      await act(async () => read.control.release(names(['MERCHANT'])));
      await land();
      expect(roles(container)).toBe('MERCHANT');
    });
  });

  describe('AC5 the names are the server\'s', () => {
    it('a name with markup is its own text, and an unknown name is itself', async () => {
      serve({ [`GET ${lookupPath()}`]: async () => account('ACTIVE'),
        [`GET ${rolesPath()}`]: async () => names(['<b>X</b>', 'CUSTOM_AUDITOR']) });
      const container = await admin();
      await lookUp(container);
      expect(roles(container)).toBe('<b>X</b>, CUSTOM_AUDITOR');
      expect(container.querySelector('dd b'), 'a role name was parsed as markup').toBeNull();
    });
  });

  describe('AC6 record', () => {
    it('no key name leaks, loading, empty or failed', async () => {
      const read = held();
      serve({ [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: () => read.promise,
        [`GET ${lookupPath(OTHER_UUID)}`]: async () => account('ACTIVE', OTHER_UUID),
        [`GET ${rolesPath(OTHER_UUID)}`]: async () => names([]) });
      const container = await admin();
      await lookUp(container);
      expect(container.textContent).not.toMatch(/admin\./);
      await act(async () => read.control.fail());
      await land();
      expect(container.textContent).not.toMatch(/admin\./);
      await lookUp(container, OTHER_UUID);
      expect(roles(container)).toBe(en.admin.rolesNone);
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T88 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/88\. \*\*getEffectiveRoles\.\*\*/);
    });
  });
});
