/**
 * T91 - R27: **ADMIN is offered `assignRoleTemplate`; COMPLIANCE is not.** (`tasks.md:163`)
 *
 * Frozen brief: `.ai/prompts/frontend/T91/artifacts/04-frozen-task-brief.md`. Templates are a different namespace
 * from roles, so their own field, button, refusal line and step. The 204 is idempotent, and the 409 (a role in the
 * template needs an authenticator app on that account) is ATOMIC - nothing of the template is granted (measured).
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

const removeButton = (container: HTMLElement) => buttonNamed(container, en.admin.removeRoleAction);
const removeConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.removeRoleConfirmAction);
const removeCancel = (container: HTMLElement) => buttonNamed(container, en.admin.removeRoleCancelAction);
const deletes = () => requests().filter((request) => request.startsWith('DELETE '));
const noContent = async () => new Response(null, { status: 204 });

async function removeAndConfirm(container: HTMLElement, name: string): Promise<void> {
  await typeRole(container, name);
  await press(removeButton(container), 'Remove role');
  await press(removeConfirm(container), 'Remove');
}

const templatePath = (name: string, uuid: string = TEST_UUID) => `${ACCOUNT_PATH}/${uuid}/role-templates/${name}`;
const templateLine = (template: string, name: string, uuid: string = TEST_UUID) =>
  template.replace('{{accountUuid}}', uuid).replace('{{templateName}}', name);
const templateButton = (container: HTMLElement) => buttonNamed(container, en.admin.assignTemplateAction);
const templateConfirm = (container: HTMLElement) => buttonNamed(container, en.admin.assignTemplateConfirmAction);
const templateCancel = (container: HTMLElement) => buttonNamed(container, en.admin.assignTemplateCancelAction);
const notGets = () => requests().filter((request) => !request.startsWith('GET '));

function templateField(container: HTMLElement): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === en.admin.assignTemplateLabel);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}

async function typeTemplate(container: HTMLElement, value: string): Promise<void> {
  const field = templateField(container);
  expect(field, 'the template field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

async function assignTemplate(container: HTMLElement, name: string): Promise<void> {
  await typeTemplate(container, name);
  await press(templateButton(container), 'Assign template');
  await press(templateConfirm(container), 'Assign');
}

describe('adminOperation_assignRoleTemplate_matchesRoleMatrix', () => {
  describe('AC1 who is offered it, and on what', () => {
    it.each(['ACTIVE', 'LOCKED', 'SUSPENDED', 'PENDING_VERIFICATION'])('ADMIN, a %s account: a template field and Assign template', async (status) => {
      const container = await shownWith(status);
      expect(templateField(container), 'no template field').not.toBeNull();
      expect(templateButton(container), 'no Assign template').not.toBeNull();
    });

    it('ADMIN, a DELETED account: neither', async () => {
      const container = await shownWith('DELETED');
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusDeleted);
      expect(templateField(container)).toBeNull();
      expect(templateButton(container)).toBeNull();
    });

    it('COMPLIANCE: no lookup to reach it, neither, nothing sent', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      expect(buttonNamed(container, en.admin.lookupAction), 'COMPLIANCE can look an account up').toBeNull();
      expect(templateField(container)).toBeNull();
      expect(templateButton(container)).toBeNull();
      expect(requests()).toEqual([]);
    });
  });

  describe('AC2 its own field, its own step', () => {
    it('Assign template opens its own step, focused on Cancel; Confirm sends the snapshot from the TEMPLATE field', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${templatePath('AUDITORS')}`]: noContent });
      await typeRole(container, 'COMPLIANCE');
      await typeTemplate(container, 'AUDITORS');
      await press(templateButton(container), 'Assign template');
      expect(container.textContent).toContain(templateLine(en.admin.assignTemplateConfirmMessage, 'AUDITORS'));
      expect(container.textContent, "Assign role's step opened").not.toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
      expect(document.activeElement, 'focus is not on Cancel').toBe(templateCancel(container));
      await typeTemplate(container, 'OTHER');
      expect(container.textContent, 'the open step followed the field').toContain(templateLine(en.admin.assignTemplateConfirmMessage, 'AUDITORS'));
      await press(templateConfirm(container), 'Assign');
      expect(notGets()).toEqual([`POST ${templatePath('AUDITORS')}`]);
    });

    it('Cancel sends nothing and returns focus to Assign template', async () => {
      const container = await shownWith('ACTIVE');
      await typeTemplate(container, 'AUDITORS');
      await press(templateButton(container), 'Assign template');
      await press(templateCancel(container), 'Cancel');
      expect(notGets()).toEqual([]);
      expect(container.textContent).not.toContain(templateLine(en.admin.assignTemplateConfirmMessage, 'AUDITORS'));
      expect(document.activeElement, 'focus did not return to Assign template').toBe(templateButton(container));
    });

    it('Enter in the template field opens the template step; Enter in the role field still opens the role step', async () => {
      const container = await shownWith('ACTIVE');
      await typeTemplate(container, 'AUDITORS');
      await act(async () => templateField(container)!.closest('form')!.requestSubmit());
      await land();
      expect(container.textContent).toContain(templateLine(en.admin.assignTemplateConfirmMessage, 'AUDITORS'));
      await typeRole(container, 'COMPLIANCE');
      await act(async () => roleField(container)!.closest('form')!.requestSubmit());
      await land();
      expect(container.textContent).toContain(line(en.admin.assignRoleConfirmMessage, 'COMPLIANCE'));
      expect(container.textContent).not.toContain(templateLine(en.admin.assignTemplateConfirmMessage, 'AUDITORS'));
    });
  });

  describe('AC3 the 204', () => {
    it('the holds line, announced and focused; the account stays; the row re-read', async () => {
      const read = held();
      const container = await shownWith('LOCKED', { [`POST ${templatePath('AUDITORS')}`]: noContent },
        rolesReads(async () => names(['MERCHANT']), () => read.promise));
      await assignTemplate(container, 'AUDITORS');
      expectAnnouncedAndFocused(container, templateLine(en.admin.assignTemplateSucceededMessage, 'AUDITORS'));
      expect(field(container, en.admin.statusLabel), 'the account was cleared').toBe(en.admin.statusLocked);
      expect(roles(container)).toBe(en.admin.rolesLoading);
      await act(async () => read.control.release(names(['COMPLIANCE', 'MERCHANT'])));
      await land();
      expect(roles(container)).toBe('COMPLIANCE, MERCHANT');
    });

    it('the lines say what is held, and the 409 says nothing was assigned (frozen D4)', () => {
      expect(en.admin.assignTemplateSucceededMessage).toBe('Account {{accountUuid}} holds the roles of template {{templateName}}.');
      expect(en.admin.assignTemplateConflictMessage).toMatch(/ Nothing was assigned\.$/);
    });
  });

  describe('AC4 every other answer', () => {
    const ANSWERS: ReadonlyArray<[string, () => Promise<Response>, string, number]> = [
      ['404', async () => problem(404), en.admin.assignTemplateNotFoundMessage, 1],
      ['409', async () => problem(409), en.admin.assignTemplateConflictMessage, 1],
      ['403', async () => problem(403), en.admin.assignTemplateForbiddenMessage, 1],
      ['500', async () => problem(500), en.admin.assignTemplateFailedMessage, 2],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }, en.admin.assignTemplateFailedMessage, 2],
    ];

    it.each(ANSWERS)('%s: its own line, the account kept, the row re-read only if the roles may now be held', async (_label, reply, template, reads) => {
      const container = await shownWith('ACTIVE', { [`POST ${templatePath('AUDITORS')}`]: reply });
      await assignTemplate(container, 'AUDITORS');
      expectAnnouncedAndFocused(container, templateLine(template, 'AUDITORS'));
      expect(container.textContent).not.toMatch(/SERVER/);
      expect(field(container, en.admin.statusLabel)).toBe(en.admin.statusActive);
      expect(rolesRequests()).toHaveLength(reads);
    });
  });

  describe('AC5 the template field\'s own refusals', () => {
    it.each([['empty', ''], ['a backslash', 'a\\b'], ['a semicolon', 'a;b'], ['a dot', '.'], ['65 characters', 'T'.repeat(65)]])(
      '%s: refused with the TEMPLATE line, only the template field marked, nothing sent', async (_label, value) => {
        const container = await shownWith('ACTIVE');
        await typeTemplate(container, value);
        await press(templateButton(container), 'Assign template');
        expect(region(container)!.textContent).toContain(en.admin.assignTemplateNameRefused);
        expect(region(container)!.textContent).not.toContain(en.admin.assignRoleNameRefused);
        expect(templateField(container)!.getAttribute('aria-invalid')).toBe('true');
        expect(roleField(container)!.getAttribute('aria-invalid')).toBe('false');
        expect(templateConfirm(container), 'a step opened').toBeNull();
        expect(notGets()).toEqual([]);
      });

    it("the role field's refusal does not mark the template field, and a sendable template clears its own", async () => {
      const container = await shownWith('ACTIVE');
      await typeRole(container, 'a/b');
      await press(assignButton(container), 'Assign role');
      expect(templateField(container)!.getAttribute('aria-invalid')).toBe('false');
      expect(region(container)!.textContent).not.toContain(en.admin.assignTemplateNameRefused);
      await typeTemplate(container, '50%');
      await press(templateButton(container), 'Assign template');
      await typeTemplate(container, 'AUDITORS');
      await press(templateButton(container), 'Assign template');
      expect(region(container)!.textContent).not.toContain(en.admin.assignTemplateNameRefused);
      expect(templateField(container)!.getAttribute('aria-invalid')).toBe('false');
    });

    it('trimmed, sent encoded, never re-cased', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${templatePath('my%20team%C3%A9')}`]: async () => problem(404) });
      await assignTemplate(container, '  my teamé  ');
      expect(notGets()).toEqual([`POST ${templatePath('my%20team%C3%A9')}`]);
      expectAnnouncedAndFocused(container, templateLine(en.admin.assignTemplateNotFoundMessage, 'my teamé'));
    });
  });

  describe('AC6 one at a time, and whose it is', () => {
    it('while it is out, Assign role is busy and opens nothing; while Remove role is out, it opens nothing', async () => {
      const post = held();
      const removal = held();
      const container = await shownWith('ACTIVE', {
        [`POST ${templatePath('AUDITORS')}`]: () => post.promise, [`DELETE ${rolePath('COMPLIANCE')}`]: () => removal.promise,
      });
      await assignTemplate(container, 'AUDITORS');
      expect(templateButton(container)?.getAttribute('aria-busy')).toBe('true');
      expect(region(container)!.textContent).toContain(en.admin.assignTemplateSubmitting);
      await typeRole(container, 'COMPLIANCE');
      await press(assignButton(container), 'Assign role');
      expect(assignConfirm(container), 'Assign role opened while busy').toBeNull();
      await act(async () => post.control.release(new Response(null, { status: 204 })));
      await land();
      await removeAndConfirm(container, 'COMPLIANCE');
      await typeTemplate(container, 'OTHERS');
      await press(templateButton(container), 'Assign template');
      expect(templateConfirm(container), 'Assign template opened while Remove was out').toBeNull();
      expect(notGets()).toEqual([`POST ${templatePath('AUDITORS')}`, `DELETE ${rolePath('COMPLIANCE')}`]);
    });

    it("a new lookup supersedes it and clears BOTH fields: A's late line never shows beside B", async () => {
      const post = held();
      serve({
        [`GET ${lookupPath()}`]: async () => account('ACTIVE'), [`GET ${rolesPath()}`]: async () => names(['MERCHANT']),
        [`POST ${templatePath('AUDITORS')}`]: () => post.promise,
        [`GET ${lookupPath(OTHER_UUID)}`]: async () => account('LOCKED', OTHER_UUID),
        [`GET ${rolesPath(OTHER_UUID)}`]: async () => names(['ADMIN']),
      });
      const container = await admin();
      await lookUp(container);
      await typeRole(container, 'COMPLIANCE');
      await assignTemplate(container, 'AUDITORS');
      await lookUp(container, OTHER_UUID);
      expect(templateField(container)!.value, 'the template name waits beside B').toBe('');
      expect(roleField(container)!.value, 'the role name waits beside B').toBe('');
      await act(async () => post.control.release(new Response(null, { status: 204 })));
      await land();
      expect(container.textContent).not.toContain(templateLine(en.admin.assignTemplateSucceededMessage, 'AUDITORS'));
      expect(roles(container)).toBe('ADMIN');
    });

    it('a lookup clears the template refusal', async () => {
      const container = await shownWith('ACTIVE');
      await typeTemplate(container, '..');
      await press(templateButton(container), 'Assign template');
      expect(region(container)!.textContent).toContain(en.admin.assignTemplateNameRefused);
      await lookUp(container);
      expect(region(container)!.textContent).not.toContain(en.admin.assignTemplateNameRefused);
      expect(templateField(container)!.getAttribute('aria-invalid')).toBe('false');
    });

    it('no key name leaks, in the step, the refusal or a line', async () => {
      const container = await shownWith('ACTIVE', { [`POST ${templatePath('AUDITORS')}`]: async () => problem(409) });
      await typeTemplate(container, '');
      await press(templateButton(container), 'Assign template');
      expect(container.textContent).not.toMatch(/admin\./);
      await typeTemplate(container, 'AUDITORS');
      await press(templateButton(container), 'Assign template');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(templateConfirm(container), 'Assign');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T91 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/91\. \*\*assignRoleTemplate\.\*\*/);
    });
  });
});
