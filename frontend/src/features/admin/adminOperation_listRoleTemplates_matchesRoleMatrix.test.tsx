/**
 * T96 - R27: **ADMIN is offered `listRoleTemplates`; COMPLIANCE is not.** (`tasks.md:168`)
 *
 * The template list (`TemplateCatalogue.tsx`, after its form) is read on arrival and after a create that may have
 * changed it, validated, and sorted in the SPA: the server's template order is creation order and its role order
 * changes between identical requests (measured). Frozen D1-D6 (`04-human-approval.md`).
 *
 * This suite COUNTS `GET /admin/role-templates`, so it reaches `mockFetch`; the role list is served `THREE`.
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

const ADMIN_ROUTE = `${APP_BASENAME}/${ADMIN_PATH}`;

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

beforeEach(() => {
  installBrowserRequest();
  mockFetch = vi.fn<FetchHandler>(async (input) => {
    throw new Error(`unexpected request: ${typeof input === 'string' ? input : (input as Request).url}`);
  });
  // TASK 97: the audit log reads `GET /admin/audit` on arrival, for ADMIN and COMPLIANCE alike; T97's suite counts it.
  // Answered here with an empty page, apart from `mockFetch`, so this suite's calls stay the ones it was written about.
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => (
    input instanceof Request && input.method === 'GET' && pathnameOf(input) === '/admin/audit'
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

const names = (list: unknown) => new Response(JSON.stringify(list), { status: 200, headers: JSON_HEADERS });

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

const requests = () => mockFetch.mock.calls.map((call) => `${(call[0] as Request).method} ${pathnameOf(call[0] as Request)}`);

async function admin(): Promise<HTMLElement> {
  retainAccessToken(jwt({ roles: ['ADMIN'] }));
  return arrive(ADMIN_ROUTE);
}

const ROLES = '/admin/roles';
const TEMPLATES = '/admin/role-templates';
const THREE = [{ name: 'USER', description: null }, { name: 'ADMIN', description: null }, { name: 'COMPLIANCE', description: null }];
const created = async () => new Response(JSON.stringify({ name: 'X', description: null, roleNames: ['USER'] }), { status: 201, headers: JSON_HEADERS });

/** `GET /admin/role-templates` answers from `reads` in turn, the last repeated; the roles are THREE; `others` the rest. */
async function adminWith(
  reads: Array<() => Promise<Response>> = [async () => names([])],
  others: Record<string, () => Promise<Response>> = {},
): Promise<HTMLElement> {
  let next = 0;
  serve({
    [`GET ${ROLES}`]: async () => names(THREE),
    ...others,
    [`GET ${TEMPLATES}`]: () => reads[Math.min(next++, reads.length - 1)]!(),
  });
  return admin();
}

function buttonNamed(container: HTMLElement, name: string): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
}

/** focus() then click(): jsdom's click moves no focus. */
async function press(button: HTMLElement | null, what: string): Promise<void> {
  expect(button, `${what} is not on the screen`).not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  for (let i = 0; i < 10; i += 1) await settle();
}

function labelled(container: HTMLElement, text: string): HTMLInputElement | null {
  const label = [...container.querySelectorAll('label')].find((l) => l.textContent === text);
  return label ? document.getElementById(label.htmlFor) as HTMLInputElement | null : null;
}

async function typeInto(field: HTMLInputElement | null, value: string): Promise<void> {
  expect(field, 'the field is missing').not.toBeNull();
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(field!, value);
    field!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  for (let i = 0; i < 5; i += 1) await settle();
}

const nameField = (container: HTMLElement) => labelled(container, en.admin.createTemplateNameLabel);
const box = (container: HTMLElement, label: string) => labelled(container, label);
const boxes = (container: HTMLElement) => [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
const boxLabels = (container: HTMLElement) => boxes(container).map((each) => each.closest('label')?.textContent);
const createButton = (container: HTMLElement) => buttonNamed(container, en.admin.createTemplateAction);
const stepButton = (container: HTMLElement, name: string) => [...container.querySelectorAll('button')]
  .find((button) => button.textContent === name
    && button.getAttribute('aria-describedby') === 'admin-create-template-message') ?? null;
const confirmButton = (container: HTMLElement) => stepButton(container, en.admin.createTemplateConfirmAction);

async function check(container: HTMLElement, label: string): Promise<void> {
  await press(box(container, label), `the ${label} box`);
}



const templates = (list: unknown) => names(list);
const templateReads = () => requests().filter((request) => request === `GET ${TEMPLATES}`);
const listElement = (container: HTMLElement) => container.querySelector(`ul[aria-label="${en.admin.templateListLabel}"]`);
/** Each entry's three values, in order: name, description, roles. */
const entries = (container: HTMLElement) => {
  const list = listElement(container);
  return list ? [...list.querySelectorAll('li')].map((li) => [...li.querySelectorAll('dd')].map((dd) => dd.textContent)) : null;
};
const entryNames = (container: HTMLElement) => entries(container)?.map((entry) => entry[0]) ?? null;

async function createOne(container: HTMLElement, name = 'SUPPORT'): Promise<void> {
  await typeInto(nameField(container), name);
  await check(container, 'USER');
  await press(createButton(container), 'Create template');
  await press(confirmButton(container), 'Create');
}

function expectFailedLine(container: HTMLElement): void {
  expect(container.textContent).toContain(en.admin.templateListFailed);
  expect(listElement(container), 'a list was shown').toBeNull();
  expect(container.textContent).not.toContain(en.admin.templateListLoading);
}

describe('adminOperation_listRoleTemplates_matchesRoleMatrix', () => {
  describe('AC1 who is offered it', () => {
    it('ADMIN: one GET /admin/role-templates on arrival; the list is labelled "All templates"', async () => {
      expect(en.admin.templateListLabel).toBe('All templates');
      const container = await adminWith([async () => templates([{ name: 'T', description: null, roleNames: ['USER'] }])]);
      expect(templateReads()).toEqual([`GET ${TEMPLATES}`]);
      expect(requests().filter((request) => request !== `GET ${ROLES}`)).toEqual([`GET ${TEMPLATES}`]);
      expect(entries(container)).toEqual([['T', en.admin.rolesNone, 'USER']]);
    });

    it('COMPLIANCE: no GET /admin/role-templates, no list', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      expect(templateReads()).toEqual([]);
      expect(listElement(container)).toBeNull();
      expect(container.textContent).not.toContain(en.admin.templateListLoading);
    });
  });

  describe('AC2 what it shows', () => {
    it('templates sorted by name in code-unit order, mixed case pinned: upper before lower', async () => {
      const container = await adminWith([async () => templates(['b', 'USER', 'a', 'B', 'ADMIN'].map((name) => ({ name, description: null, roleNames: ['USER'] })))]);
      expect(entryNames(container)).toEqual(['ADMIN', 'B', 'USER', 'a', 'b']);
    });

    it("each template's roles sorted in code-unit order and joined with a comma, whatever order the server sent", async () => {
      const container = await adminWith([async () => templates([{ name: 'T', description: null, roleNames: ['t', 'USER', 'T', 'ADMIN'] }])]);
      expect(entries(container)).toEqual([['T', en.admin.rolesNone, 'ADMIN, T, USER, t']]);
    });

    it('a description is shown as given; null, empty, absent and non-string all read "None"', async () => {
      const container = await adminWith([async () => templates([
        { name: 'A', description: 'Front desk', roleNames: ['USER'] },
        { name: 'B', description: null, roleNames: ['USER'] },
        { name: 'C', description: '', roleNames: ['USER'] },
        { name: 'D', roleNames: ['USER'] },
        { name: 'E', description: 5, roleNames: ['USER'] },
      ])]);
      expect(entries(container)?.map((entry) => entry[1]))
        .toEqual(['Front desk', en.admin.rolesNone, en.admin.rolesNone, en.admin.rolesNone, en.admin.rolesNone]);
    });

    it('a template with no roles reads "None" for its roles, and the read is not refused', async () => {
      const container = await adminWith([async () => templates([{ name: 'T', description: 'd', roleNames: [] }])]);
      expect(entries(container)).toEqual([['T', 'd', en.admin.rolesNone]]);
    });

    it('a padded template name and a padded role name are each marked in words; their trimmed twins are not', async () => {
      const mark = (name: string) => en.admin.roleNamePadded.replace('{{roleName}}', name);
      const container = await adminWith([async () => templates([
        { name: '  P  ', description: null, roleNames: [' R ', 'R'] },
        { name: 'P', description: null, roleNames: ['R'] },
      ])]);
      expect(entries(container)).toEqual([
        [mark('  P  '), en.admin.rolesNone, `${mark(' R ')}, R`],
        ['P', en.admin.rolesNone, 'R'],
      ]);
    });

    it('an empty array: "No templates.", no list, and the create form still offered', async () => {
      expect(en.admin.templateListEmpty).toBe('No templates.');
      const container = await adminWith([async () => templates([])]);
      expect(container.textContent).toContain(en.admin.templateListEmpty);
      expect(listElement(container)).toBeNull();
      expect(createButton(container)).not.toBeNull();
      expect(boxLabels(container)).toEqual(['ADMIN', 'COMPLIANCE', 'USER']);
    });
  });

  describe('AC3 loading, and what cannot be shown', () => {
    it('while the first read is out: the loading line, no list; then the list replaces it', async () => {
      const read = held();
      const container = await adminWith([() => read.promise]);
      expect(container.textContent).toContain(en.admin.templateListLoading);
      expect(listElement(container)).toBeNull();
      await act(async () => read.control.release(templates([{ name: 'T', roleNames: ['USER'] }])));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent).not.toContain(en.admin.templateListLoading);
      expect(entryNames(container)).toEqual(['T']);
    });

    it.each([
      ['403', async () => problem(403)],
      ['500', async () => problem(500)],
      ['transport failure', async () => { throw new TypeError('Failed to fetch'); }],
      ['a 202 whose body is a valid-looking array', async () => new Response(JSON.stringify([{ name: 'T', roleNames: [] }]), { status: 202, headers: JSON_HEADERS })],
      ['a body that is not an array', async () => templates({ name: 'T', roleNames: [] })],
      ['an element that is null', async () => templates([{ name: 'T', roleNames: [] }, null])],
      ['an element without a string name', async () => templates([{ name: 5, roleNames: [] }])],
      ['an element without roleNames', async () => templates([{ name: 'T' }])],
      ['roleNames that is not an array', async () => templates([{ name: 'T', roleNames: 'USER' }])],
      ['roleNames holding a non-string', async () => templates([{ name: 'T', roleNames: ['USER', 5] }])],
    ] as ReadonlyArray<[string, () => Promise<Response>]>)('%s: the could-not-load line, no list, no loading line', async (_label, reply) => {
      expect(en.admin.templateListFailed).toBe('The templates could not be loaded.');
      const container = await adminWith([reply]);
      expectFailedLine(container);
      expect(container.textContent).not.toContain('SERVER');
    });

    it('401: the session boundary takes the screen - sign-in, the session-ended line, no catalogue left', async () => {
      const container = await adminWith([async () => new Response(null, { status: 401 })]);
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(container.textContent).not.toContain(en.admin.createTemplateIntro);
    });
  });

  describe('AC4 read again where a create may have changed it', () => {
    it('after a 201: read again, and the created template appears', async () => {
      const container = await adminWith(
        [async () => templates([]), async () => templates([{ name: 'SUPPORT', roleNames: ['USER'] }])],
        { [`POST ${TEMPLATES}`]: async () => new Response(JSON.stringify({ name: 'SUPPORT', description: null, roleNames: ['USER'] }), { status: 201, headers: JSON_HEADERS }) },
      );
      await createOne(container);
      expect(templateReads()).toHaveLength(2);
      expect(entries(container)).toEqual([['SUPPORT', en.admin.rolesNone, 'USER']]);
    });

    it.each([
      ['400', 2, async () => problem(400)], ['500', 2, async () => problem(500)],
      ['202', 2, async () => new Response(null, { status: 202 })],
      ['transport failure', 2, async () => { throw new TypeError('Failed to fetch'); }],
      ['409', 1, async () => problem(409)], ['404', 1, async () => problem(404)], ['403', 1, async () => problem(403)],
    ] as ReadonlyArray<[string, number, () => Promise<Response>]>)('a create answered %s: %i template read(s) in all', async (_label, reads, reply) => {
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: reply });
      await createOne(container);
      expect(templateReads()).toHaveLength(reads);
    });

    it('during a re-read the list stays, with no loading line', async () => {
      const again = held();
      const container = await adminWith(
        [async () => templates([{ name: 'OLD', roleNames: ['USER'] }]), () => again.promise],
        { [`POST ${TEMPLATES}`]: async () => problem(500) },
      );
      await createOne(container);
      expect(templateReads()).toHaveLength(2);
      expect(entryNames(container)).toEqual(['OLD']);
      expect(container.textContent).not.toContain(en.admin.templateListLoading);
    });

    it('an older read that lands after a newer one is ignored', async () => {
      const first = held();
      const container = await adminWith(
        [() => first.promise, async () => templates([{ name: 'NEW', roleNames: ['USER'] }])],
        { [`POST ${TEMPLATES}`]: async () => problem(500) },
      );
      await createOne(container);
      expect(entryNames(container)).toEqual(['NEW']);
      await act(async () => first.control.release(templates([{ name: 'OLD', roleNames: ['USER'] }])));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(entryNames(container)).toEqual(['NEW']);
    });
  });

  describe('AC5 text, not markup', () => {
    it('a name, a description and a role holding markup render as text', async () => {
      const container = await adminWith([async () => templates([{ name: '<b>n</b>', description: '<i>d</i>', roleNames: ['<u>r</u>'] }])]);
      expect(entries(container)).toEqual([['<b>n</b>', '<i>d</i>', '<u>r</u>']]);
      expect(listElement(container)!.querySelector('b, i, u')).toBeNull();
    });
  });

  describe('AC6 whose it is', () => {
    it('no key name leaks, loaded, empty, loading or failed', async () => {
      for (const reply of [async () => templates([{ name: '  P  ', roleNames: [] }]), async () => templates([]),
        () => held().promise, async () => problem(500)]) {
        const container = await adminWith([reply]);
        expect(container.textContent).not.toMatch(/admin\./);
        await unmount();
        mockFetch.mockReset();
      }
    });

    it('still records T96 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/96\. \*\*listRoleTemplates\.\*\*/);
    });
  });
});
