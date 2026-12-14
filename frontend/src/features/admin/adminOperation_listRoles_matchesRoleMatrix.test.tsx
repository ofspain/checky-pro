/**
 * T94 - R27: **ADMIN is offered `listRoles`; COMPLIANCE is not.** (`tasks.md:166`)
 *
 * Frozen brief: `.ai/prompts/frontend/T94/artifacts/04-frozen-task-brief.md`. Every role, in the role catalogue beside
 * the form that creates them: read on arrival and wherever a create may have changed it, sorted in code-unit order,
 * and a name with spaces around it marked in words (the server creates such names; FU-T93-1).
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
  // This suite is the one that COUNTS the catalogue's reads, so they reach `mockFetch` like any other.
  // TASK 96: except the TEMPLATE list's read, which is T96's to count; answered `[]` apart, as the seven older suites do.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    input instanceof Request && input.method === 'GET' && pathnameOf(input) === '/admin/role-templates'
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

const rolePath = (name: string, uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/roles/${name}`;
const region = (container: HTMLElement) => container.querySelector('[role="status"]');
const line = (template: string, roleName: string, uuid: string = TEST_UUID) =>
  template.replace('{{accountUuid}}', uuid).replace('{{roleName}}', roleName);
const assignButton = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleAction);
const assignConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleConfirmAction);
const assignCancel = (container: HTMLElement) => buttonNamed(container, en.admin.assignRoleCancelAction);
const posts = () => requests().filter((request) => request.startsWith('POST '));

/** The role-name input, found by its own label: the lookup's ID field comes first in the tree. */
function roleField(container: HTMLElement): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === en.admin.assignRoleLabel);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}

async function typeRole(container: HTMLElement, value: string): Promise<void> {
  const field = roleField(container);
  expect(field, 'the role-name field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

/** The line is in the live region AND holds focus (T83 D6). */
function expectAnnouncedAndFocused(container: HTMLElement, text: string): void {
  const live = region(container);
  expect(live, 'no live region').not.toBeNull();
  expect(live!.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live!.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

/** Answers each roles read for `uuid` from `reads` in turn; the last answer repeats. */
function rolesReads(...reads: Array<() => Promise<Response>>): () => Promise<Response> {
  let next = 0;
  return () => reads[Math.min(next++, reads.length - 1)]!();
}

/** ADMIN, with A (in `status`) looked up and its roles read as `initial`. */
async function shownWith(status: string, handlers: Record<string, () => Promise<Response>> = {},
  initial: () => Promise<Response> = async () => names(['MERCHANT'])): Promise<HTMLElement> {
  serve({ [`GET ${lookupPath()}`]: async () => account(status), [`GET ${rolesPath()}`]: initial, ...handlers });
  const container = await admin();
  await lookUp(container);
  expect(field(container, en.admin.accountUuidLabel), 'the lookup did not render').toBe(TEST_UUID);
  return container;
}

async function assignAndConfirm(container: HTMLElement, name: string): Promise<void> {
  await typeRole(container, name);
  await press(assignButton(container), 'Assign role');
  await press(assignConfirm(container), 'Assign');
}

const ROLES = '/admin/roles';
const created = async () => new Response(JSON.stringify({ name: 'X', description: null }), { status: 201, headers: JSON_HEADERS });
const createButton = (container: HTMLElement) => buttonNamed(container, en.admin.createRoleAction);
const createConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.createRoleConfirmAction);
const createCancel = (container: HTMLElement) => buttonNamed(container, en.admin.createRoleCancelAction);
const createLine = (template: string, name: string) => template.replace('{{roleName}}', name);
const creates = () => requests().filter((request) => request === `POST ${ROLES}`);

/** The catalogue's own live region: the second on ADMIN's screen, after the lookup's. */
function catalogueRegion(container: HTMLElement): Element {
  const all = container.querySelectorAll('[role="status"]');
  expect(all, 'ADMIN does not have exactly the lookup region and the catalogue region').toHaveLength(2);
  return all[1]!;
}

function expectCatalogueLine(container: HTMLElement, text: string): void {
  const live = catalogueRegion(container);
  expect(live.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

function labelled(container: HTMLElement, text: string): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === text);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}
const nameField = (container: HTMLElement) => labelled(container, en.admin.createRoleNameLabel);
const descriptionField = (container: HTMLElement) => labelled(container, en.admin.createRoleDescriptionLabel);

async function typeInto(field: HTMLInputElement | null, value: string): Promise<void> {
  expect(field, 'the field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

/** The JSON body of every `POST /admin/roles`, in order. */
async function createBodies(): Promise<unknown[]> {
  const sent = mockFetch.mock.calls.map((call) => call[0] as Request)
    .filter((request) => request.method === 'POST' && pathnameOf(request) === ROLES);
  return Promise.all(sent.map(async (request) => JSON.parse(await request.clone().text()) as unknown));
}

async function adminWith(handlers: Record<string, () => Promise<Response>> = {}): Promise<HTMLElement> {
  serve(handlers);
  return admin();
}

async function create(container: HTMLElement, name: string, description = ''): Promise<void> {
  await typeInto(nameField(container), name);
  await typeInto(descriptionField(container), description);
  await press(createButton(container), 'Create role');
  await press(createConfirm(container), 'Create');
}

const roleList = (roles: unknown) => new Response(JSON.stringify(roles), { status: 200, headers: JSON_HEADERS });
const listReads = () => requests().filter((request) => request === `GET ${ROLES}`);

function listElement(container: HTMLElement): HTMLUListElement | null {
  return container.querySelector(`ul[aria-label="${en.admin.roleListLabel}"]`);
}

/** Each entry's [name, description], as rendered. */
function entries(container: HTMLElement): Array<[string | null, string | null]> {
  const list = listElement(container);
  expect(list, 'the list of roles is missing').not.toBeNull();
  return [...list!.querySelectorAll(':scope > li')].map((item) => {
    const values = [...item.querySelectorAll('dd')].map((dd) => dd.textContent);
    return [values[0] ?? null, values[1] ?? null];
  });
}

/** Serves `GET /admin/roles` from `reads` in turn (the last repeats), plus `handlers`. */
async function catalogueWith(reads: Array<() => Promise<Response>>, handlers: Record<string, () => Promise<Response>> = {}): Promise<HTMLElement> {
  let next = 0;
  serve({
    ...handlers,
    [`GET ${ROLES}`]: () => {
      const reply = reads[Math.min(next, reads.length - 1)]!;
      next += 1;
      return reply();
    },
  });
  return admin();
}

describe('adminOperation_listRoles_matchesRoleMatrix', () => {
  describe('AC1 who is offered it', () => {
    it('ADMIN: one GET /admin/roles on arrival, and nothing else; the list is labelled "All roles"', async () => {
      const container = await catalogueWith([async () => roleList([{ name: 'USER', description: null }])]);
      expect(requests()).toEqual([`GET ${ROLES}`]);
      expect(listElement(container), 'no list labelled "All roles"').not.toBeNull();
      expect(en.admin.roleListLabel, 'the per-account row is "Roles": this label must differ').not.toBe(en.admin.rolesLabel);
    });

    it('COMPLIANCE: no GET /admin/roles, no list', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toContain(en.admin.roleListLoading);
      expect(requests()).toEqual([]);
    });
  });

  describe('AC2 what it shows', () => {
    it('sorted in code-unit order, mixed case pinned: upper before lower', async () => {
      const container = await catalogueWith([async () => roleList([
        { name: 'b', description: null }, { name: 'ADMIN', description: null }, { name: 'a', description: null },
        { name: 'USER', description: null }, { name: 'B', description: null },
      ])]);
      expect(entries(container).map(([name]) => name)).toEqual(['ADMIN', 'B', 'USER', 'a', 'b']);
    });

    it('a description is shown as given; null, empty, absent and non-string all read "None"', async () => {
      const container = await catalogueWith([async () => roleList([
        { name: 'A', description: 'Reads the audit log' }, { name: 'B', description: null }, { name: 'C', description: '' },
        { name: 'D' }, { name: 'E', description: 5 },
      ])]);
      expect(entries(container)).toEqual([
        ['A', 'Reads the audit log'], ['B', en.admin.rolesNone], ['C', en.admin.rolesNone],
        ['D', en.admin.rolesNone], ['E', en.admin.rolesNone],
      ]);
    });

    it('a name with spaces around it is marked in words; its trimmed twin is not', async () => {
      // Phase 7 (row 26): the expectation below is built FROM the key, so it cannot see the key's words change.
      expect(en.admin.roleNamePadded).toBe('“{{roleName}}” (with spaces before or after it)');
      const container = await catalogueWith([async () => roleList([{ name: '  PADDED  ', description: null }, { name: 'PADDED', description: null }])]);
      expect(entries(container).map(([name]) => name)).toEqual([
        en.admin.roleNamePadded.replace('{{roleName}}', '  PADDED  '), 'PADDED',
      ]);
    });

    it('server-accepted names no SPA path can send are shown as they are', async () => {
      const container = await catalogueWith([async () => roleList([{ name: '.', description: null }, { name: 'A/B', description: null }, { name: '50%', description: null }])]);
      expect(entries(container).map(([name]) => name)).toEqual(['.', '50%', 'A/B']);
    });

    it('an empty array: "No roles." and no list', async () => {
      const container = await catalogueWith([async () => roleList([])]);
      expect(container.textContent).toContain(en.admin.roleListEmpty);
      expect(listElement(container)).toBeNull();
    });
  });

  describe('AC3 loading, and what cannot be shown', () => {
    it('while the first read is out: the loading line, no list; then the list replaces it', async () => {
      const read = held();
      const container = await catalogueWith([() => read.promise]);
      expect(container.textContent).toContain(en.admin.roleListLoading);
      expect(listElement(container)).toBeNull();
      await act(async () => read.control.release(roleList([{ name: 'USER', description: null }])));
      await land();
      expect(container.textContent).not.toContain(en.admin.roleListLoading);
      expect(entries(container)).toEqual([['USER', en.admin.rolesNone]]);
    });

    const BAD: ReadonlyArray<[string, () => Promise<Response>]> = [
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a body that is not an array', async () => roleList({ name: 'USER' })],
      ['an element without a string name', async () => roleList([{ name: 'USER' }, { name: 7 }])],
      ['an element that is null', async () => roleList([{ name: 'USER' }, null])],
      // Phase 7 (row 13): every other failure above carries an object body, so "only a 200 is read" went unmeasured.
      // A 500's body never reaches `data` (openapi-fetch puts a non-ok body in `error`), so the 500 alone did not
      // measure it either (re-run, survived); a 2xx that is not the contract's 200 is what reaches `data`.
      ['a 500 whose body is a valid-looking array', async () => new Response(JSON.stringify([{ name: 'USER' }]), { status: 500, headers: JSON_HEADERS })],
      ['a 202 whose body is a valid-looking array', async () => new Response(JSON.stringify([{ name: 'USER' }]), { status: 202, headers: JSON_HEADERS })],
    ];

    it.each(BAD)('%s: the could-not-load line, no list, no loading line', async (_label, reply) => {
      const container = await catalogueWith([reply]);
      expect(container.textContent).toContain(en.admin.roleListFailed);
      expect(container.textContent).not.toContain(en.admin.roleListLoading);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toMatch(/SERVER/);
    });

    it('401: the session boundary takes the screen - sign-in, the session-ended line, no catalogue left to show a line', async () => {
      // Phase 7: the first form asserted only "no could-not-load line", which held whatever this component did, because
      // the boundary had already replaced the screen. Row 11 (a 401 sets the failed state) survived it. What is TRUE
      // after a 401 is asserted instead; row 11 is equivalent: a state set on an unmounted component renders nowhere.
      await catalogueWith([async () => new Response(null, { status: 401 })]);
      expect(document.body.textContent).toContain(en.signIn.sessionEnded);
      expect(document.body.textContent, 'the catalogue outlived the 401').not.toContain(en.admin.createRoleIntro);
      expect(document.body.textContent).not.toContain(en.admin.roleListFailed);
    });
  });

  describe('AC4 read again where a create may have changed it', () => {
    it('after a 201: read again, and the created role appears', async () => {
      const container = await catalogueWith(
        [async () => roleList([{ name: 'USER', description: null }]),
          async () => roleList([{ name: 'USER', description: null }, { name: 'AUDITOR', description: 'Reads' }])],
        { [`POST ${ROLES}`]: created },
      );
      await create(container, 'AUDITOR', 'Reads');
      expect(listReads()).toHaveLength(2);
      expect(entries(container)).toEqual([['AUDITOR', 'Reads'], ['USER', en.admin.rolesNone]]);
    });

    it.each([
      ['400', 2, async () => problem(400)], ['500', 2, async () => problem(500)],
      ['transport failure', 2, async () => { throw new TypeError('Failed to fetch'); }],
      ['409', 1, async () => problem(409)], ['403', 1, async () => problem(403)],
    ] as ReadonlyArray<[string, number, () => Promise<Response>]>)('a create answered %s: %i read(s) in all', async (_label, reads, reply) => {
      const container = await catalogueWith([async () => roleList([{ name: 'USER', description: null }])], { [`POST ${ROLES}`]: reply });
      await create(container, 'AUDITOR');
      expect(listReads()).toHaveLength(reads);
    });

    it('during a re-read the list stays, with no loading line', async () => {
      const second = held();
      const container = await catalogueWith(
        [async () => roleList([{ name: 'USER', description: null }]), () => second.promise], { [`POST ${ROLES}`]: created },
      );
      await create(container, 'AUDITOR');
      expect(listReads()).toHaveLength(2);
      expect(entries(container)).toEqual([['USER', en.admin.rolesNone]]);
      expect(container.textContent).not.toContain(en.admin.roleListLoading);
    });

    it('an older read that lands after a newer one is ignored', async () => {
      const first = held();
      const container = await catalogueWith(
        [() => first.promise, async () => roleList([{ name: 'AUDITOR', description: null }, { name: 'USER', description: null }])],
        { [`POST ${ROLES}`]: created },
      );
      await create(container, 'AUDITOR');
      expect(entries(container).map(([name]) => name)).toEqual(['AUDITOR', 'USER']);
      await act(async () => first.control.release(roleList([{ name: 'USER', description: null }])));
      await land();
      expect(entries(container).map(([name]) => name), 'the older answer overwrote the newer').toEqual(['AUDITOR', 'USER']);
    });
  });

  describe('AC5 text, not markup', () => {
    it('a name and a description holding markup render as text', async () => {
      const container = await catalogueWith([async () => roleList([{ name: '<b>X</b>', description: '<i>y</i>' }])]);
      expect(entries(container)).toEqual([['<b>X</b>', '<i>y</i>']]);
      expect(listElement(container)!.querySelector('b, i'), 'markup was rendered').toBeNull();
    });
  });

  describe('AC6 whose it is', () => {
    it('no key name leaks, loaded, empty or failed', async () => {
      for (const reply of [async () => roleList([{ name: '  P  ' }]), async () => roleList([]), async () => problem(500)]) {
        const container = await catalogueWith([reply]);
        expect(container.textContent).not.toMatch(/admin\./);
        await unmount();
        mockFetch.mockReset();
      }
    });

    it('still records T94 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/94\. \*\*listRoles\.\*\*/);
    });
  });
});
