/**
 * T82 - R27, D-033: **"An ADMIN can look an account up by UUID and see its state."** (`tasks.md:154`)
 *
 * The lookup lives inside the admin area (T81). COMPLIANCE reaches the shell but not this operation.
 * The SPA validates the UUID, calls `GET /admin/accounts/{accountUuid}`, and renders the account or a
 * neutral outcome line that names the UUID. Server problem titles/details are never shown.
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

/** T88: a successful lookup now also reads the account's roles; these cases count the LOOKUPS. */
const lookups = () => mockFetch.mock.calls.filter(([request]) => !pathnameOf(request as Request).endsWith('/roles'));

function input(container: HTMLElement): HTMLInputElement | null {
  return container.querySelector('input[type="text"]');
}

/** The lookup's own button. Since T85, COMPLIANCE has an ID field too (its ID-only form), so a field proves nothing. */
function lookupButton(container: HTMLElement): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.lookupAction) ?? null;
}

/** T85: COMPLIANCE's ID-only form, there to prove the screen rendered past the shell before an absence is read. */
function complianceForm(container: HTMLElement): HTMLButtonElement | null {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === en.admin.suspendAction) ?? null;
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

function accountBody(status: string, uuid: string = TEST_UUID): string {
  return JSON.stringify({
    accountUuid: uuid,
    email: 'a@example.com',
    emailVerified: true,
    status,
    createdAt: '2026-01-01T00:00:00Z',
  });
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

describe('adminOperation_adminGetAccount_matchesRoleMatrix', () => {
  describe('AC1 role matrix', () => {
    it('ADMIN sees the lookup form and button', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      expect(container.textContent).toContain(en.admin.heading);
      expect(input(container)).not.toBeNull();
      expect(submitButton(container)?.textContent).toBe(en.admin.lookupAction);
    });

    it('COMPLIANCE sees the shell but no lookup and sends no request', async () => {
      retainAccessToken(jwt({ roles: ['COMPLIANCE'] }));
      const container = await arrive(ADMIN_ROUTE);

      expect(container.textContent).toContain(en.admin.heading);
      // T85: COMPLIANCE now has its own ID-only form, so "no field" became false; what it must not have is the LOOKUP.
      expect(complianceForm(container), 'probe: the COMPLIANCE form rendered').not.toBeNull();
      expect(lookupButton(container)).toBeNull();
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('AC2 UUID validation', () => {
    const VALID_CASES: ReadonlyArray<[string, string]> = [
      ['lowercase', TEST_UUID],
      ['uppercase', TEST_UUID.toUpperCase()],
      ['mixed', '550E8400-e29b-41D4-A716-446655440000'],
      ['trimmed spaces', `  ${TEST_UUID}  `],
    ];

    it.each(VALID_CASES)('accepts a valid UUID (%s)', async (_label, value) => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request).toLowerCase() === `${ACCOUNT_PATH}/${TEST_UUID.toLowerCase()}`) {
          return new Response(accountBody('ACTIVE'), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, value);
      await submit(container);

      expect(lookups()).toHaveLength(1);
      const request = mockFetch.mock.calls[0]![0] as Request;
      expect(request.method).toBe('GET');
      expect(pathnameOf(request).toLowerCase()).toBe(`${ACCOUNT_PATH}/${TEST_UUID.toLowerCase()}`);
    });

    const INVALID_CASES: ReadonlyArray<[string, string]> = [
      ['empty', ''],
      ['not a uuid', 'not-a-uuid'],
      ['wrong version nibble', '550e8400-e29b-01d4-a716-446655440000'],
      ['wrong variant', '550e8400-e29b-41d4-c716-446655440000'],
      ['too short', '123'],
    ];

    it.each(INVALID_CASES)('rejects an invalid UUID (%s)', async (_label, value) => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, value);
      await submit(container);

      expect(mockFetch).not.toHaveBeenCalled();
      expect(container.textContent).toContain(en.admin.enterAccountId);
    });
  });

  describe('AC3 status and email-verified mapping', () => {
    const STATUSES: ReadonlyArray<[string, string]> = [
      ['PENDING_VERIFICATION', en.admin.statusPendingVerification],
      ['ACTIVE', en.admin.statusActive],
      ['LOCKED', en.admin.statusLocked],
      ['SUSPENDED', en.admin.statusSuspended],
      ['DELETED', en.admin.statusDeleted],
    ];

    it.each(STATUSES)('renders status %s as its catalogue word', async (status, word) => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(accountBody(status), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(word);
    });

    it('renders an unknown status as Unknown, never the raw string', async () => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(accountBody('GONE'), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(en.admin.statusUnknown);
      expect(container.textContent).not.toContain('GONE');
    });

    it('maps emailVerified true and false to their catalogue words', async () => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          const body = JSON.stringify({
            accountUuid: TEST_UUID,
            email: 'a@example.com',
            emailVerified: false,
            status: 'ACTIVE',
            createdAt: '2026-01-01T00:00:00Z',
          });
          return new Response(body, { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(en.admin.emailNotVerified);
      expect(container.textContent).not.toContain(en.admin.emailVerified);
    });
  });

  describe('AC4 outcome lines name the UUID and never echo server text', () => {
    it('404 shows the not-found line with the UUID, not the server title/detail', async () => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(JSON.stringify({ title: 'Not Found', detail: 'server-side detail' }), {
            status: 404,
            headers: { 'content-type': 'application/problem+json' },
          });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(
        en.admin.accountNotFoundMessage.replace('{{accountUuid}}', TEST_UUID),
      );
      expect(container.textContent).not.toContain('Not Found');
      expect(container.textContent).not.toContain('server-side detail');
    });

    it('403 shows the forbidden line with the UUID, not the server title/detail', async () => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(JSON.stringify({ title: 'Forbidden', detail: 'server-side denial' }), {
            status: 403,
            headers: { 'content-type': 'application/problem+json' },
          });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(
        en.admin.accountForbiddenMessage.replace('{{accountUuid}}', TEST_UUID),
      );
      expect(container.textContent).not.toContain('Forbidden');
      expect(container.textContent).not.toContain('server-side denial');
    });

    it('500 shows the failed line with the UUID, not the server title/detail', async () => {
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(JSON.stringify({ title: 'Internal Server Error', detail: 'broken' }), {
            status: 500,
            headers: { 'content-type': 'application/problem+json' },
          });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(
        en.admin.accountLookupFailedMessage.replace('{{accountUuid}}', TEST_UUID),
      );
      expect(container.textContent).not.toContain('Internal Server Error');
      expect(container.textContent).not.toContain('broken');
    });

    it('transport failure shows the failed line with the UUID', async () => {
      mockFetch.mockImplementation(async () => {
        throw new TypeError('Failed to fetch');
      });
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(
        en.admin.accountLookupFailedMessage.replace('{{accountUuid}}', TEST_UUID),
      );
    });
  });

  describe('AC5 a second lookup supersedes the first', () => {
    it('keeps the newer result when an older response arrives later', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      let firstRelease: (() => void) | undefined;
      const firstHold = new Promise<void>((resolve) => { firstRelease = resolve; });

      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        const path = pathnameOf(request);
        if (path === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          await firstHold;
          return new Response(accountBody('ACTIVE', TEST_UUID), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        if (path === `${ACCOUNT_PATH}/${OTHER_UUID}`) {
          return new Response(accountBody('SUSPENDED', OTHER_UUID), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });

      await typeValue(container, TEST_UUID);
      await submit(container);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      await typeValue(container, OTHER_UUID);
      await submit(container);
      expect(lookups()).toHaveLength(2);

      // Second response resolved before first because first is held.
      expect(container.textContent).toContain(en.admin.statusSuspended);
      expect(container.textContent).toContain(OTHER_UUID);

      // Release first response.
      firstRelease!();
      for (let i = 0; i < 10; i += 1) await settle();

      expect(container.textContent).toContain(en.admin.statusSuspended);
      expect(container.textContent).not.toContain(en.admin.statusActive);
      expect(container.textContent).not.toContain(TEST_UUID);
    });
  });

  describe('AC7 (Phase 4 review) what the lookup announces, and what it leaves alone', () => {
    const json = { 'content-type': 'application/json' };

    it('an invalid entry made while a lookup is in flight is not overwritten by that lookup', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      let release: (() => void) | undefined;
      const hold = new Promise<void>((resolve) => { release = resolve; });
      mockFetch.mockImplementation(async () => {
        await hold;
        return new Response(accountBody('ACTIVE'), { status: 200, headers: json });
      });
      await typeValue(container, TEST_UUID);
      await submit(container);
      await typeValue(container, 'not-a-uuid');
      await submit(container);
      expect(mockFetch, 'the invalid entry sent a request').toHaveBeenCalledTimes(1);
      expect(container.textContent, 'the validation line is not shown').toContain(en.admin.enterAccountId);
      release!();
      for (let i = 0; i < 10; i += 1) await settle();
      expect(container.textContent, 'the stale lookup replaced the validation line').toContain(en.admin.enterAccountId);
      expect(container.textContent, 'the stale result was rendered').not.toContain(en.admin.statusActive);
    });

    it('announces a found account in the live region, naming it', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(async () => new Response(accountBody('ACTIVE'), { status: 200, headers: json }));
      await typeValue(container, TEST_UUID);
      await submit(container);
      expect(container.textContent, 'the result did not render').toContain(en.admin.statusActive);
      const region = container.querySelector('[role="status"]');
      expect(region, 'no live region').not.toBeNull();
      expect(region!.textContent, 'the found account was not announced')
        .toBe(en.admin.accountFoundMessage.replace('{{accountUuid}}', TEST_UUID));
    });

    it('leaves a 401 to the session boundary: no lookup line, the tab signs out', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(async () => new Response(null, { status: 401 }));
      await typeValue(container, TEST_UUID);
      await submit(container);
      for (let i = 0; i < 30 && !(container.textContent ?? '').includes(en.signIn.sessionEnded); i += 1) {
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
      }
      expect(container.textContent, 'the boundary did not sign the tab out').toContain(en.signIn.sessionEnded);
      for (const line of [en.admin.accountLookupFailedMessage, en.admin.accountForbiddenMessage]) {
        expect(container.textContent).not.toContain(line.replace('{{accountUuid}}', TEST_UUID));
      }
    });
  });

  describe('AC8 (Phase 7 survivors) the result, field by field, and the in-flight state', () => {
    const json = { 'content-type': 'application/json' };
    /** The result as label -> cell, read off the `<dl>` the way a reader pairs them. */
    const fields = (container: HTMLElement) => {
      const list = container.querySelector('dl');
      const pairs = new Map<string, Element>();
      if (!list) return pairs;
      const terms = [...list.querySelectorAll('dt')];
      for (const term of terms) {
        const cell = term.nextElementSibling;
        if (cell?.tagName === 'DD') pairs.set(term.textContent ?? '', cell);
      }
      return pairs;
    };

    it('pairs every label with its own value, and the time is a <time> carrying the instant', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(async () => new Response(JSON.stringify({
        accountUuid: TEST_UUID, email: 'owner@example.com', emailVerified: false, status: 'LOCKED',
        createdAt: '2026-01-02T03:04:05Z',
      }), { status: 200, headers: json }));
      await typeValue(container, TEST_UUID);
      await submit(container);
      const got = fields(container);
      expect([...got.keys()], 'the labels, in order').toEqual([
        en.admin.accountUuidLabel, en.admin.emailLabel, en.admin.emailVerifiedLabel, en.admin.statusLabel,
        en.admin.createdAtLabel, en.admin.rolesLabel,
      ]);
      expect(got.get(en.admin.accountUuidLabel)?.textContent).toBe(TEST_UUID);
      expect(got.get(en.admin.emailLabel)?.textContent).toBe('owner@example.com');
      expect(got.get(en.admin.emailVerifiedLabel)?.textContent).toBe(en.admin.emailNotVerified);
      expect(got.get(en.admin.statusLabel)?.textContent).toBe(en.admin.statusLocked);
      const time = got.get(en.admin.createdAtLabel)?.querySelector('time');
      expect(time, 'the creation time is not a <time>').not.toBeNull();
      expect(time!.getAttribute('dateTime')).toBe('2026-01-02T03:04:05Z');
      expect(time!.textContent, 'the instant was shown raw, not formatted').not.toBe('2026-01-02T03:04:05Z');
    });

    it('says it is looking up, on the button, while the request is in flight', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(() => new Promise<Response>(() => undefined));
      expect(submitButton(container)?.textContent).toBe(en.admin.lookupAction);
      await typeValue(container, TEST_UUID);
      await submit(container);
      expect(submitButton(container)?.textContent).toBe(en.admin.lookupSubmitting);
    });

    it('announces that it is looking up, inside the live region, while the request is in flight', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(() => new Promise<Response>(() => undefined));
      await typeValue(container, TEST_UUID);
      await submit(container);
      const region = container.querySelector('[role="status"]');
      expect(region, 'no live region on the screen').not.toBeNull();
      expect(region!.textContent).toBe(en.admin.lookupSubmitting);
    });

    it('clears the previous result while the next lookup is in flight', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementationOnce(async () => new Response(accountBody('ACTIVE'), { status: 200, headers: json }));
      await typeValue(container, TEST_UUID);
      await submit(container);
      expect(fields(container).get(en.admin.statusLabel)?.textContent, 'the first result did not render')
        .toBe(en.admin.statusActive);
      mockFetch.mockImplementationOnce(() => new Promise<Response>(() => undefined));
      await typeValue(container, OTHER_UUID);
      await submit(container);
      expect(container.querySelector('dl'), 'the previous account is still shown under a new lookup').toBeNull();
      expect(container.textContent).not.toContain(TEST_UUID);
    });
  });

  describe('AC6 catalogue and census', () => {
    it('renders every new admin catalogue key through t()', async () => {
      retainAccessToken(jwt({ roles: ['ADMIN'] }));
      const container = await arrive(ADMIN_ROUTE);
      mockFetch.mockImplementation(async (input) => { const request = input as Request;
        if (pathnameOf(request) === `${ACCOUNT_PATH}/${TEST_UUID}`) {
          return new Response(accountBody('ACTIVE'), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        throw new Error(`unexpected request: ${request.method} ${request.url}`);
      });

      expect(container.textContent).toContain(en.admin.accountUuidLabel);
      expect(submitButton(container)?.textContent).toBe(en.admin.lookupAction);

      await typeValue(container, TEST_UUID);
      await submit(container);

      expect(container.textContent).toContain(en.admin.emailLabel);
      expect(container.textContent).toContain(en.admin.emailVerifiedLabel);
      expect(container.textContent).toContain(en.admin.statusLabel);
      expect(container.textContent).toContain(en.admin.createdAtLabel);
      expect(container.textContent).toContain(en.admin.statusActive);
      expect(container.textContent).toContain(en.admin.emailVerified);
    });

    it('still records T82 in tasks.md', async () => {
      const tasks = await readFile(join(srcDir, '..', '..', 'spec', 'frontend', 'tasks.md'), 'utf8');
      expect(tasks).toMatch(/T82|adminGetAccount/);
    });
  });
});
