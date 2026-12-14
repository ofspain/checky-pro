/**
 * T93 - R27: **ADMIN is offered `createRole`; COMPLIANCE is not.** (`tasks.md:165`)
 *
 * Frozen brief: `.ai/prompts/frontend/T93/artifacts/04-frozen-task-brief.md`. Its own section after the lookup, with
 * its own guard. No endpoint removes a role, so it is confirmed first; and the server creates names its own path
 * endpoints cannot take (measured), so the SPA creates only names T89-T92 can send (D2; FU-T93-1).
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

/**
 * The catalogue's own live region: the second on ADMIN's screen, after the lookup's. TASK 95 added a third, the
 * template catalogue's, after this one: the count is the only edit, and index 1 still names this region.
 */
function catalogueRegion(container: HTMLElement): Element {
  const all = container.querySelectorAll('[role="status"]');
  // TASK 97: and the audit log's, the fourth and last; index 1 still names this region.
  expect(all, 'ADMIN does not have exactly the lookup, role-catalogue, template-catalogue and audit regions').toHaveLength(4);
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

describe('adminOperation_createRole_matchesRoleMatrix', () => {
  describe('AC1 who is offered it', () => {
    it('ADMIN: the section, both fields and Create role, without looking any account up; nothing sent on arrival', async () => {
      const container = await adminWith();
      expect(container.textContent).toContain(en.admin.createRoleIntro);
      expect(nameField(container), 'no role-name field').not.toBeNull();
      expect(descriptionField(container), 'no description field').not.toBeNull();
      expect(createButton(container), 'no Create role').not.toBeNull();
      expect(requests()).toEqual([]);
    });

    it("its name field is not the lookup's role field: the two labels differ", async () => {
      const container = await shownWith('ACTIVE');
      expect(roleField(container), "the lookup's role field").not.toBeNull();
      expect(nameField(container), "the catalogue's name field").not.toBeNull();
      expect(nameField(container)).not.toBe(roleField(container));
    });

    it('COMPLIANCE: no section, no fields, no Create role, nothing sent', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      expect(container.textContent).not.toContain(en.admin.createRoleIntro);
      expect(nameField(container)).toBeNull();
      expect(descriptionField(container)).toBeNull();
      expect(createButton(container)).toBeNull();
      expect(requests()).toEqual([]);
    });
  });

  describe('AC2 the step, and what it sends', () => {
    it('Create role opens a step naming the role and saying it cannot be undone, focused on Cancel; typing after it changes nothing sent', async () => {
      const container = await adminWith({ [`POST ${ROLES}`]: created });
      await typeInto(nameField(container), 'AUDITOR');
      await typeInto(descriptionField(container), 'Reads the audit log');
      await press(createButton(container), 'Create role');
      expect(container.textContent).toContain(createLine(en.admin.createRoleConfirmMessage, 'AUDITOR'));
      expect(en.admin.createRoleConfirmMessage).toMatch(/ This cannot be undone\.$/);
      expect(document.activeElement, 'focus is not on Cancel').toBe(createCancel(container));
      await typeInto(nameField(container), 'OTHER');
      await typeInto(descriptionField(container), 'other');
      await press(createConfirm(container), 'Create');
      expect(await createBodies()).toEqual([{ name: 'AUDITOR', description: 'Reads the audit log' }]);
    });

    it('both trimmed; a blank description is left out of the body', async () => {
      const container = await adminWith({ [`POST ${ROLES}`]: created });
      await create(container, '  AUDITOR  ', '   ');
      await create(container, 'SECOND', '  kept, trimmed  ');
      expect(await createBodies()).toEqual([{ name: 'AUDITOR' }, { name: 'SECOND', description: 'kept, trimmed' }]);
    });

    it('Cancel sends nothing, closes the step and returns focus to Create role', async () => {
      const container = await adminWith();
      await typeInto(nameField(container), 'AUDITOR');
      await press(createButton(container), 'Create role');
      await press(createCancel(container), 'Cancel');
      expect(requests()).toEqual([]);
      expect(container.textContent).not.toContain(createLine(en.admin.createRoleConfirmMessage, 'AUDITOR'));
      expect(document.activeElement, 'focus did not return to Create role').toBe(createButton(container));
    });

    it.each([['the name field', nameField], ['the description field', descriptionField]])('Enter in %s opens the step', async (_label, which) => {
      const container = await adminWith();
      await typeInto(nameField(container), 'AUDITOR');
      await act(async () => which(container)!.closest('form')!.requestSubmit());
      await land();
      expect(container.textContent).toContain(createLine(en.admin.createRoleConfirmMessage, 'AUDITOR'));
      expect(requests()).toEqual([]);
    });
  });

  describe('AC3 the 201', () => {
    it('the created line, announced and focused in the catalogue region; both fields cleared', async () => {
      const container = await adminWith({ [`POST ${ROLES}`]: created });
      await create(container, 'AUDITOR', 'Reads the audit log');
      expectCatalogueLine(container, createLine(en.admin.createRoleSucceededMessage, 'AUDITOR'));
      expect(nameField(container)!.value).toBe('');
      expect(descriptionField(container)!.value).toBe('');
    });
  });

  describe('AC4 every other answer', () => {
    const ANSWERS: ReadonlyArray<[string, () => Promise<Response>, string]> = [
      ['409', async () => problem(409), en.admin.createRoleConflictMessage],
      ['403', async () => problem(403), en.admin.createRoleForbiddenMessage],
      ['400', async () => problem(400), en.admin.createRoleFailedMessage],
      ['500', async () => problem(500), en.admin.createRoleFailedMessage],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }, en.admin.createRoleFailedMessage],
    ];

    it.each(ANSWERS)('%s: its own line, announced and focused; both fields kept; no server text', async (_label, reply, template) => {
      const container = await adminWith({ [`POST ${ROLES}`]: reply });
      await create(container, 'AUDITOR', 'Reads the audit log');
      expectCatalogueLine(container, createLine(template, 'AUDITOR'));
      expect(container.textContent).not.toMatch(/SERVER/);
      expect(nameField(container)!.value).toBe('AUDITOR');
      expect(descriptionField(container)!.value).toBe('Reads the audit log');
    });
  });

  describe('AC5 refused before sending', () => {
    it.each([['empty', ''], ['blank', '   '], ['a slash', 'a/b'], ['a backslash', 'a\\b'], ['a percent', '50%'], ['a semicolon', 'a;b'],
      ['a dot', '.'], ['two dots', '..'], ['65 characters', 'R'.repeat(65)]])(
      'a name that is %s: the name line, only the name field marked, no step, nothing sent', async (_label, value) => {
        const container = await adminWith();
        await typeInto(nameField(container), value);
        await press(createButton(container), 'Create role');
        expect(catalogueRegion(container).textContent).toContain(en.admin.createRoleNameRefused);
        expect(catalogueRegion(container).textContent).not.toContain(en.admin.createRoleDescriptionRefused);
        expect(nameField(container)!.getAttribute('aria-invalid')).toBe('true');
        expect(descriptionField(container)!.getAttribute('aria-invalid')).toBe('false');
        expect(createConfirm(container), 'a step opened').toBeNull();
        expect(requests()).toEqual([]);
      });

    it('64 characters, and a name trimmed to a sendable one, are not refused', async () => {
      const container = await adminWith();
      await typeInto(nameField(container), `  ${'R'.repeat(64)}  `);
      await press(createButton(container), 'Create role');
      expect(catalogueRegion(container).textContent).not.toContain(en.admin.createRoleNameRefused);
      expect(createConfirm(container), 'no step opened').not.toBeNull();
    });

    it('a description over 255 UTF-16 units: the description line, only it marked; 255 passes, and so do 127 emoji (254 units)', async () => {
      const container = await adminWith();
      await typeInto(nameField(container), 'AUDITOR');
      await typeInto(descriptionField(container), '\u{1F600}'.repeat(128));
      await press(createButton(container), 'Create role');
      expect(catalogueRegion(container).textContent).toContain(en.admin.createRoleDescriptionRefused);
      expect(catalogueRegion(container).textContent).not.toContain(en.admin.createRoleNameRefused);
      expect(descriptionField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(nameField(container)!.getAttribute('aria-invalid')).toBe('false');
      expect(createConfirm(container), 'a step opened').toBeNull();
      for (const ok of ['d'.repeat(255), '\u{1F600}'.repeat(127)]) {
        await typeInto(descriptionField(container), ok);
        await press(createButton(container), 'Create role');
        expect(catalogueRegion(container).textContent).not.toContain(en.admin.createRoleDescriptionRefused);
        expect(descriptionField(container)!.getAttribute('aria-invalid')).toBe('false');
        expect(createConfirm(container), 'no step opened').not.toBeNull();
      }
      expect(requests()).toEqual([]);
    });

    it('both refused at once: both lines, both marked', async () => {
      const container = await adminWith();
      await typeInto(nameField(container), '..');
      await typeInto(descriptionField(container), 'd'.repeat(256));
      await press(createButton(container), 'Create role');
      expect(catalogueRegion(container).textContent).toContain(en.admin.createRoleNameRefused);
      expect(catalogueRegion(container).textContent).toContain(en.admin.createRoleDescriptionRefused);
      expect(nameField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(descriptionField(container)!.getAttribute('aria-invalid')).toBe('true');
    });
  });

  describe('AC6 one at a time, and whose it is', () => {
    it('while it is out, Create role is busy and opens nothing', async () => {
      const post = held();
      const container = await adminWith({ [`POST ${ROLES}`]: () => post.promise });
      await create(container, 'AUDITOR');
      expect(createButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(catalogueRegion(container).textContent).toContain(en.admin.createRoleSubmitting);
      await typeInto(nameField(container), 'SECOND');
      await press(createButton(container), 'Create role');
      expect(createConfirm(container), 'a second step opened while busy').toBeNull();
      await act(async () => post.control.release(new Response(null, { status: 201 })));
      await land();
      expect(createButton(container)?.getAttribute('aria-busy')).toBe('false');
      expect(creates()).toEqual([`POST ${ROLES}`]);
    });

    it('a lookup action in flight does not block it', async () => {
      const assign = held();
      const container = await shownWith('ACTIVE', {
        [`POST ${rolePath('COMPLIANCE')}`]: () => assign.promise, [`POST ${ROLES}`]: created,
      });
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      await press(assignConfirm(container), 'Assign');
      await create(container, 'AUDITOR');
      expectCatalogueLine(container, createLine(en.admin.createRoleSucceededMessage, 'AUDITOR'));
      expect(posts()).toEqual([`POST ${rolePath('COMPLIANCE')}`, `POST ${ROLES}`]);
    });

    it("its own request in flight does not block a lookup action", async () => {
      const post = held();
      const container = await shownWith('ACTIVE', {
        [`POST ${ROLES}`]: () => post.promise, [`POST ${rolePath('COMPLIANCE')}`]: async () => new Response(null, { status: 204 }),
      });
      await create(container, 'AUDITOR');
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      await press(assignConfirm(container), 'Assign');
      expect(posts()).toEqual([`POST ${ROLES}`, `POST ${rolePath('COMPLIANCE')}`]);
      expect(createButton(container)?.getAttribute('aria-busy'), 'the create is no longer out').toBe('true');
    });

    it('no key name leaks, in the step, a refusal or a line', async () => {
      const container = await adminWith({ [`POST ${ROLES}`]: async () => problem(409) });
      await typeInto(nameField(container), '');
      await press(createButton(container), 'Create role');
      expect(container.textContent).not.toMatch(/admin\./);
      await typeInto(nameField(container), 'AUDITOR');
      await press(createButton(container), 'Create role');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(createConfirm(container), 'Create');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T93 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/93\. \*\*createRole\.\*\*/);
    });
  });
});
