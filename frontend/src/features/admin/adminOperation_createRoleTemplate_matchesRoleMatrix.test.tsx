/**
 * T95 - R27: **ADMIN is offered `createRoleTemplate`; COMPLIANCE is not.** (`tasks.md:167`)
 *
 * The template catalogue (`TemplateCatalogue.tsx`) sits under the role list and chooses its roles from it, by checkbox:
 * a typed role name 404s on case, padding or a typo (measured). Frozen D1-D8 (`04-human-approval.md`).
 *
 * Unlike T89-T94's suites, `GET /admin/roles` is NOT routed apart here: the roles offered are this suite's subject, so
 * every read goes through `mockFetch` and is counted.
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
const roleReads = () => requests().filter((request) => request === `GET ${ROLES}`);
const templatePosts = () => requests().filter((request) => request === `POST ${TEMPLATES}`);

/** `GET /admin/roles` answers from `reads` in turn, the last one repeated; `others` answers everything else. */
async function adminWith(
  reads: Array<() => Promise<Response>> = [async () => names(THREE)],
  others: Record<string, () => Promise<Response>> = {},
): Promise<HTMLElement> {
  let next = 0;
  serve({
    // TASK 96: the template list's read, answered empty; T96's suite is the one that reads it.
    [`GET ${TEMPLATES}`]: async () => names([]),
    ...others,
    [`GET ${ROLES}`]: () => reads[Math.min(next++, reads.length - 1)]!(),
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
const descriptionField = (container: HTMLElement) => labelled(container, en.admin.createTemplateDescriptionLabel);
const box = (container: HTMLElement, label: string) => labelled(container, label);
const boxes = (container: HTMLElement) => [...container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
const boxLabels = (container: HTMLElement) => boxes(container).map((each) => each.closest('label')?.textContent);
const checkedLabels = (container: HTMLElement) => boxes(container).filter((each) => each.checked)
  .map((each) => each.closest('label')?.textContent);
const createButton = (container: HTMLElement) => buttonNamed(container, en.admin.createTemplateAction);
const stepButton = (container: HTMLElement, name: string) => [...container.querySelectorAll('button')]
  .find((button) => button.textContent === name
    && button.getAttribute('aria-describedby') === 'admin-create-template-message') ?? null;
const confirmButton = (container: HTMLElement) => stepButton(container, en.admin.createTemplateConfirmAction);
const cancelButton = (container: HTMLElement) => stepButton(container, en.admin.createTemplateCancelAction);
const stepRoles = (container: HTMLElement) => {
  const list = container.querySelector(`ul[aria-label="${en.admin.createTemplateRolesListLabel}"]`);
  return list ? [...list.querySelectorAll('li')].map((li) => li.textContent) : null;
};
const line = (template: string, name: string) => template.replace('{{templateName}}', name);

async function check(container: HTMLElement, label: string): Promise<void> {
  await press(box(container, label), `the ${label} box`);
}

/** The template catalogue's own live region: the third on ADMIN's screen, after the lookup's and the role catalogue's. */
function templateRegion(container: HTMLElement): Element {
  const all = container.querySelectorAll('[role="status"]');
  // TASK 97: and the audit log's, the fourth and last; index 2 still names this region.
  expect(all, 'ADMIN does not have exactly the lookup, role-catalogue, template-catalogue and audit regions').toHaveLength(4);
  return all[2]!;
}

function expectTemplateLine(container: HTMLElement, text: string): void {
  const live = templateRegion(container);
  expect(live.textContent).toContain(text);
  const focused = document.activeElement;
  expect(focused && live.contains(focused) ? focused.textContent : '(focus is outside the region)').toBe(text);
}

/** The JSON body of every `POST /admin/role-templates`, in order. */
async function templateBodies(): Promise<unknown[]> {
  const sent = mockFetch.mock.calls.map((call) => call[0] as Request)
    .filter((request) => request.method === 'POST' && pathnameOf(request) === TEMPLATES);
  return Promise.all(sent.map(async (request) => JSON.parse(await request.clone().text()) as unknown));
}

async function fill(container: HTMLElement, name: string, checks: string[], description = ''): Promise<void> {
  await typeInto(nameField(container), name);
  await typeInto(descriptionField(container), description);
  for (const each of checks) await check(container, each);
}

async function createWith(reply: () => Promise<Response>, reads?: Array<() => Promise<Response>>): Promise<HTMLElement> {
  const container = await adminWith(reads, { [`POST ${TEMPLATES}`]: reply });
  await fill(container, 'SUPPORT', ['USER', 'COMPLIANCE'], 'Front desk');
  await press(createButton(container), 'Create template');
  await press(confirmButton(container), 'Create');
  return container;
}

function expectKept(container: HTMLElement): void {
  expect(nameField(container)!.value).toBe('SUPPORT');
  expect(descriptionField(container)!.value).toBe('Front desk');
  expect(checkedLabels(container)).toEqual(['COMPLIANCE', 'USER']);
}

describe('adminOperation_createRoleTemplate_matchesRoleMatrix', () => {
  describe('AC1 who is offered it, and what it offers', () => {
    it('ADMIN: the section, its two fields, one unchecked box per listed role in the list\'s order; nothing sent', async () => {
      const container = await adminWith([async () => names([
        { name: 'b' }, { name: 'USER' }, { name: 'ADMIN' }, { name: 'a' }, { name: 'B' },
      ])]);
      expect(container.textContent).toContain(en.admin.createTemplateIntro);
      expect(nameField(container), 'no template name field').not.toBeNull();
      expect(descriptionField(container), 'no template description field').not.toBeNull();
      expect(container.textContent).toContain(en.admin.createTemplateRolesIntro);
      expect(boxLabels(container)).toEqual(['ADMIN', 'B', 'USER', 'a', 'b']);
      expect(checkedLabels(container)).toEqual([]);
      expect(createButton(container), 'no Create template').not.toBeNull();
      expect(templatePosts()).toEqual([]);
    });

    it('COMPLIANCE: no section, no box, no POST', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);
      expect(container.textContent, "COMPLIANCE's form did not render").toContain(en.admin.complianceExplanation);
      expect(container.textContent).not.toContain(en.admin.createTemplateIntro);
      expect(createButton(container)).toBeNull();
      expect(boxes(container)).toEqual([]);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('a role name with spaces around it is offered, marked in words, and sent as it is', async () => {
      expect(en.admin.roleNamePadded).toBe('“{{roleName}}” (with spaces before or after it)');
      const container = await adminWith([async () => names([{ name: '  P  ' }, { name: 'P' }])],
        { [`POST ${TEMPLATES}`]: created });
      const marked = en.admin.roleNamePadded.replace('{{roleName}}', '  P  ');
      expect(boxLabels(container)).toEqual([marked, 'P']);
      await fill(container, 'T', [marked]);
      await press(createButton(container), 'Create template');
      expect(stepRoles(container)).toEqual([marked]);
      await press(confirmButton(container), 'Create');
      expect(await templateBodies()).toEqual([{ name: 'T', roleNames: ['  P  '] }]);
    });

    it('a role name holding markup is a label of text, not markup', async () => {
      const container = await adminWith([async () => names([{ name: '<b>x</b>' }])]);
      expect(boxLabels(container)).toEqual(['<b>x</b>']);
      expect(container.querySelector('label b')).toBeNull();
    });
  });

  describe('AC2 the step, and what Confirm sends', () => {
    it('names the template, lists the checked roles in code-unit order, says it cannot be undone; focus on Cancel; nothing sent', async () => {
      expect(en.admin.createTemplateConfirmMessage)
        .toBe('Create the template {{templateName}} with the roles below? It cannot be changed or removed.');
      const container = await adminWith([async () => names([...THREE, { name: 'b' }])]);
      await fill(container, '  SUPPORT  ', ['b', 'USER', 'ADMIN']);
      await press(createButton(container), 'Create template');
      expect(container.querySelector('#admin-create-template-message')?.textContent)
        .toBe(line(en.admin.createTemplateConfirmMessage, 'SUPPORT'));
      expect(stepRoles(container)).toEqual(['ADMIN', 'USER', 'b']);
      expect(document.activeElement, 'focus is not on Cancel').toBe(cancelButton(container));
      expect(templatePosts()).toEqual([]);
    });

    it('Confirm sends one POST: the trimmed name and the checked roles in code-unit order, no description when blank', async () => {
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: created });
      await fill(container, '  SUPPORT  ', ['USER', 'ADMIN'], '   ');
      await press(createButton(container), 'Create template');
      await press(confirmButton(container), 'Create');
      expect(templatePosts()).toHaveLength(1);
      expect(await templateBodies()).toEqual([{ name: 'SUPPORT', roleNames: ['ADMIN', 'USER'] }]);
    });

    it('a description is sent trimmed', async () => {
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: created });
      await fill(container, 'SUPPORT', ['USER'], '  Front desk  ');
      await press(createButton(container), 'Create template');
      await press(confirmButton(container), 'Create');
      expect(await templateBodies()).toEqual([{ name: 'SUPPORT', description: 'Front desk', roleNames: ['USER'] }]);
    });

    it('what is sent is what the step showed, whatever is edited while it is open', async () => {
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: created });
      await fill(container, 'SUPPORT', ['USER', 'ADMIN']);
      await press(createButton(container), 'Create template');
      await typeInto(nameField(container), 'OTHER');
      await check(container, 'USER');
      await check(container, 'COMPLIANCE');
      await press(confirmButton(container), 'Create');
      expect(await templateBodies()).toEqual([{ name: 'SUPPORT', roleNames: ['ADMIN', 'USER'] }]);
      // Phase 7 (row 37): the outcome names the template that was SENT, not the field as it now reads.
      expectTemplateLine(container, line(en.admin.createTemplateSucceededMessage, 'SUPPORT'));
    });

    it('Cancel: nothing sent, the step gone, focus on Create template, everything kept', async () => {
      const container = await adminWith();
      await fill(container, 'SUPPORT', ['USER', 'COMPLIANCE'], 'Front desk');
      await press(createButton(container), 'Create template');
      await press(cancelButton(container), 'Cancel');
      expect(templatePosts()).toEqual([]);
      expect(stepRoles(container)).toBeNull();
      expect(document.activeElement, 'focus is not on Create template').toBe(createButton(container));
      expectKept(container);
    });
  });

  describe('AC3 the 201', () => {
    it('the created line, announced and focused in its own region; name, description and checks cleared; no role re-read', async () => {
      expect(en.admin.createTemplateSucceededMessage).toBe('Template {{templateName}} was created.');
      const container = await createWith(created);
      expectTemplateLine(container, line(en.admin.createTemplateSucceededMessage, 'SUPPORT'));
      expect(nameField(container)!.value).toBe('');
      expect(descriptionField(container)!.value).toBe('');
      expect(checkedLabels(container)).toEqual([]);
      expect(roleReads()).toHaveLength(1);
    });
  });

  describe('AC4 every other answer', () => {
    it.each([
      ['409', en.admin.createTemplateConflictMessage, async () => problem(409)],
      ['403', en.admin.createTemplateForbiddenMessage, async () => problem(403)],
      ['400', en.admin.createTemplateFailedMessage, async () => problem(400)],
      ['500', en.admin.createTemplateFailedMessage, async () => problem(500)],
      ['202', en.admin.createTemplateFailedMessage, async () => new Response(null, { status: 202 })],
      ['transport failure', en.admin.createTemplateFailedMessage, async () => { throw new TypeError('Failed to fetch'); }],
    ] as ReadonlyArray<[string, string, () => Promise<Response>]>)(
      '%s: its own line, announced and focused; everything kept; no server text; no role re-read',
      async (_label, message, reply) => {
        const container = await createWith(reply);
        expectTemplateLine(container, line(message, 'SUPPORT'));
        expectKept(container);
        expect(container.textContent).not.toContain('SERVER');
        expect(roleReads()).toHaveLength(1);
      },
    );

    it('404: the not-found line, and the roles are read again; checks on roles still listed are kept', async () => {
      expect(en.admin.createTemplateNotFoundMessage).not.toMatch(/no longer exists/);
      const container = await createWith(async () => problem(404), [
        async () => names(THREE), async () => names([{ name: 'USER' }, { name: 'ADMIN' }]),
      ]);
      expectTemplateLine(container, line(en.admin.createTemplateNotFoundMessage, 'SUPPORT'));
      expect(roleReads()).toHaveLength(2);
      expect(boxLabels(container)).toEqual(['ADMIN', 'USER']);
      expect(checkedLabels(container)).toEqual(['USER']);
      expect(container.textContent).not.toContain('SERVER');
      // Phase 7 (row 5): COMPLIANCE was checked and is no longer listed; the next attempt sends only what is offered.
      await press(createButton(container), 'Create template');
      expect(stepRoles(container)).toEqual(['USER']);
      await press(confirmButton(container), 'Create');
      expect(await templateBodies()).toEqual([
        { name: 'SUPPORT', description: 'Front desk', roleNames: ['COMPLIANCE', 'USER'] },
        { name: 'SUPPORT', description: 'Front desk', roleNames: ['USER'] },
      ]);
    });

    it('401: the session boundary takes the screen - sign-in, the session-ended line, no catalogue left', async () => {
      const container = await createWith(async () => new Response(null, { status: 401 }));
      expect(container.textContent).toContain(en.signIn.sessionEnded);
      expect(container.textContent).not.toContain(en.admin.createTemplateIntro);
    });

    it('while it is out: Create template is busy, the submitting line shows, and nothing opens or is sent again', async () => {
      const out = held();
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: () => out.promise });
      await fill(container, 'SUPPORT', ['USER']);
      await press(createButton(container), 'Create template');
      await press(confirmButton(container), 'Create');
      expect(createButton(container)!.getAttribute('aria-busy')).toBe('true');
      expect(document.activeElement, 'focus is not on Create template').toBe(createButton(container));
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateSubmitting);
      await press(createButton(container), 'Create template');
      expect(stepRoles(container), 'a step opened while one was out').toBeNull();
      expect(templatePosts()).toHaveLength(1);
      await act(async () => out.control.release(await created()));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(createButton(container)!.getAttribute('aria-busy')).toBe('false');
      expectTemplateLine(container, line(en.admin.createTemplateSucceededMessage, 'SUPPORT'));
    });

    it('a role being created does not block it, and its outcome lands in its own region only', async () => {
      const roleOut = held();
      const container = await adminWith(undefined, {
        [`POST ${ROLES}`]: () => roleOut.promise, [`POST ${TEMPLATES}`]: created,
      });
      await typeInto(labelled(container, en.admin.createRoleNameLabel), 'NEWROLE');
      await press(buttonNamed(container, en.admin.createRoleAction), 'Create role');
      await press([...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.createRoleConfirmAction
        && b.getAttribute('aria-describedby') === 'admin-create-role-message') ?? null, 'the role step\'s Create');
      await fill(container, 'SUPPORT', ['USER']);
      await press(createButton(container), 'Create template');
      await press(confirmButton(container), 'Create');
      expect(templatePosts()).toHaveLength(1);
      expectTemplateLine(container, line(en.admin.createTemplateSucceededMessage, 'SUPPORT'));
      expect(container.querySelectorAll('[role="status"]')[1]!.textContent)
        .not.toContain(line(en.admin.createTemplateSucceededMessage, 'SUPPORT'));
    });
  });

  describe('AC5 refused before anything is sent', () => {
    it.each([
      ['empty', ''], ['blank', '   '], ['a slash', 'A/B'], ['a backslash', 'A\\B'], ['a percent', 'A%B'],
      ['a semicolon', 'A;B'], ['a dot', '.'], ['two dots', '..'], ['65 characters', 'T'.repeat(65)],
    ])('a name that is %s: the name line, only the name field marked, no step, nothing sent', async (_label, name) => {
      const container = await adminWith();
      await fill(container, name, ['USER']);
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateNameRefused);
      expect(nameField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(descriptionField(container)!.getAttribute('aria-invalid')).not.toBe('true');
      expect(templateRegion(container).textContent).not.toContain(en.admin.createTemplateRolesRefused);
      expect(stepRoles(container)).toBeNull();
      expect(templatePosts()).toEqual([]);
    });

    it('64 characters, and a name trimmed to a sendable one, are not refused', async () => {
      for (const name of ['T'.repeat(64), '  SUPPORT  ']) {
        const container = await adminWith();
        await fill(container, name, ['USER']);
        await press(createButton(container), 'Create template');
        expect(templateRegion(container).textContent).not.toContain(en.admin.createTemplateNameRefused);
        expect(stepRoles(container)).toEqual(['USER']);
        await unmount();
        mockFetch.mockReset();
      }
    });

    it('a description over 255 UTF-16 units: the description line, only it marked; 255 passes', async () => {
      const container = await adminWith();
      await fill(container, 'SUPPORT', ['USER'], 'd'.repeat(256));
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateDescriptionRefused);
      expect(descriptionField(container)!.getAttribute('aria-invalid')).toBe('true');
      expect(nameField(container)!.getAttribute('aria-invalid')).not.toBe('true');
      expect(stepRoles(container)).toBeNull();
      await typeInto(descriptionField(container), '😀'.repeat(127) + 'd');
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).not.toContain(en.admin.createTemplateDescriptionRefused);
      expect(stepRoles(container)).toEqual(['USER']);
    });

    it('no role checked: the roles line, no field marked, no step, nothing sent', async () => {
      expect(en.admin.createTemplateRolesRefused).toBe('Choose at least one role.');
      const container = await adminWith();
      await fill(container, 'SUPPORT', []);
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateRolesRefused);
      expect(nameField(container)!.getAttribute('aria-invalid')).not.toBe('true');
      expect(descriptionField(container)!.getAttribute('aria-invalid')).not.toBe('true');
      expect(stepRoles(container)).toBeNull();
      expect(templatePosts()).toEqual([]);
    });

    it('a box checked and unchecked again counts as none', async () => {
      const container = await adminWith();
      await fill(container, 'SUPPORT', ['USER', 'USER']);
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateRolesRefused);
      expect(stepRoles(container)).toBeNull();
    });

    it('a refused attempt takes the last outcome away (Phase 7, row 35)', async () => {
      const container = await createWith(async () => problem(409));
      expectTemplateLine(container, line(en.admin.createTemplateConflictMessage, 'SUPPORT'));
      await typeInto(nameField(container), '');
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateNameRefused);
      expect(templateRegion(container).textContent).not.toContain(line(en.admin.createTemplateConflictMessage, 'SUPPORT'));
    });

    it('all three at once: all three lines; a corrected attempt clears them', async () => {
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: created });
      await fill(container, '', [], 'd'.repeat(256));
      await press(createButton(container), 'Create template');
      const text = templateRegion(container).textContent;
      for (const refused of [en.admin.createTemplateNameRefused, en.admin.createTemplateDescriptionRefused,
        en.admin.createTemplateRolesRefused]) expect(text).toContain(refused);
      await fill(container, 'SUPPORT', ['USER'], '');
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).not.toMatch(/Enter a|Choose at least/);
      expect(stepRoles(container)).toEqual(['USER']);
    });
  });

  describe('AC6 when there is nothing to choose from', () => {
    it('while the roles load: the waiting line, no box, Create template refused; then the boxes replace the line', async () => {
      expect(en.admin.createTemplateRolesWaiting).toBe('A template can be made once the roles have loaded.');
      const read = held();
      const container = await adminWith([() => read.promise]);
      expect(container.textContent).toContain(en.admin.createTemplateRolesWaiting);
      expect(boxes(container)).toEqual([]);
      await typeInto(nameField(container), 'SUPPORT');
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateRolesRefused);
      expect(templatePosts()).toEqual([]);
      await act(async () => read.control.release(names(THREE)));
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent).not.toContain(en.admin.createTemplateRolesWaiting);
      expect(boxLabels(container)).toEqual(['ADMIN', 'COMPLIANCE', 'USER']);
    });

    it('the roles could not be read: the waiting line, no box', async () => {
      const container = await adminWith([async () => problem(500)]);
      expect(container.textContent).toContain(en.admin.roleListFailed);
      expect(container.textContent).toContain(en.admin.createTemplateRolesWaiting);
      expect(boxes(container)).toEqual([]);
    });

    it('no roles: its own line, no box, Create template refused', async () => {
      expect(en.admin.createTemplateRolesNone).toBe('There are no roles to put in a template.');
      const container = await adminWith([async () => names([])]);
      expect(container.textContent).toContain(en.admin.createTemplateRolesNone);
      expect(container.textContent).not.toContain(en.admin.createTemplateRolesWaiting);
      expect(container.textContent).not.toContain(en.admin.createTemplateRolesIntro);
      expect(boxes(container)).toEqual([]);
      await typeInto(nameField(container), 'SUPPORT');
      await press(createButton(container), 'Create template');
      expect(templateRegion(container).textContent).toContain(en.admin.createTemplateRolesRefused);
      expect(templatePosts()).toEqual([]);
    });

    it('a role created meanwhile joins the boxes unchecked; what was checked stays checked', async () => {
      const container = await adminWith([async () => names(THREE), async () => names([...THREE, { name: 'NEWROLE' }])], {
        [`POST ${ROLES}`]: async () => new Response(JSON.stringify({ name: 'NEWROLE', description: null }), { status: 201, headers: JSON_HEADERS }),
      });
      await check(container, 'USER');
      await typeInto(labelled(container, en.admin.createRoleNameLabel), 'NEWROLE');
      await press(buttonNamed(container, en.admin.createRoleAction), 'Create role');
      await press([...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.createRoleConfirmAction
        && b.getAttribute('aria-describedby') === 'admin-create-role-message') ?? null, 'the role step\'s Create');
      expect(roleReads()).toHaveLength(2);
      expect(boxLabels(container)).toEqual(['ADMIN', 'COMPLIANCE', 'NEWROLE', 'USER']);
      expect(checkedLabels(container)).toEqual(['USER']);
    });
  });

  describe('AC7 whose it is', () => {
    it('no key name leaks: loaded, loading, failed, empty, the step, and an outcome', async () => {
      for (const reads of [[async () => names(THREE)], [() => held().promise], [async () => problem(500)], [async () => names([])]]) {
        const container = await adminWith(reads);
        expect(container.textContent).not.toMatch(/admin\./);
        await unmount();
        mockFetch.mockReset();
      }
      const container = await adminWith(undefined, { [`POST ${TEMPLATES}`]: async () => problem(404) });
      await fill(container, 'SUPPORT', ['USER']);
      await press(createButton(container), 'Create template');
      expect(container.textContent).not.toMatch(/admin\./);
      await press(confirmButton(container), 'Create');
      expect(container.textContent).not.toMatch(/admin\./);
    });

    it('still records T95 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/95\. \*\*createRoleTemplate\.\*\*/);
    });
  });
});
