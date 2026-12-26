/**
 * 2026-12-24 (owner): "add the become a merchant request and admin email search". A user without MERCHANT asks on
 * the merchant-access screen and sees where the request stands; an ADMIN sees the pending requests and approves or declines
 * each; the admin lookup finds an account by its email as well as by its ID.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_PATH, APP_BASENAME, appRoutes, MERCHANT_ACCESS_PATH, MERCHANT_REQUESTS_PATH } from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';

function segment(value: unknown): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const jwt = (roles: string[]) => `${segment({ alg: 'RS256', kid: 'k' })}.${segment({ sub: 'the-subject', roles })}.signature`;

const ASKER = '3f1c2d4e-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const ASKER_EMAIL = 'asker-sentinel@example.com';
const REQUESTED_AT = '2026-12-24T09:00:00Z';
const ACCOUNT = {
  accountUuid: ASKER, email: ASKER_EMAIL, emailVerified: true, status: 'ACTIVE', createdAt: '2026-12-01T00:00:00Z',
};

let mounted: { root: Root; container: HTMLElement } | undefined;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { method: string; path: string; search: string };
type Answer = { status: number; body?: unknown };
/** Answers by "METHOD path"; anything unlisted is a 500, so a screen's other reads fail quietly. */
function installTransport(answers: Record<string, Answer | Answer[]>): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    sent.push({ method: request.method, path: url.pathname, search: url.search });
    const listed = answers[`${request.method} ${url.pathname}`];
    const answer = Array.isArray(listed) ? (listed.length > 1 ? listed.shift()! : listed[0]) : listed;
    if (!answer) return new Response(null, { status: 500 });
    return answer.body === undefined
      ? new Response(null, { status: answer.status })
      : new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json' } });
  }));
  return sent;
}

const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});
const settleLong = async () => {
  for (let i = 0; i < 12; i += 1) await settle();
};

async function arrive(path: string): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  await settleLong();
  return container;
}

const main = (container: HTMLElement) => container.querySelector('main')!;
const buttonNamed = (container: HTMLElement, name: string) =>
  [...main(container).querySelectorAll('button')].find((button) => button.textContent === name) ?? null;
const regions = (container: HTMLElement) => [...main(container).querySelectorAll('[role="status"]')].map((r) => r.textContent);
async function press(button: HTMLButtonElement | null): Promise<void> {
  expect(button, 'the button is missing').not.toBeNull();
  await act(async () => {
    button!.focus();
    button!.click();
  });
  await settleLong();
}

beforeEach(() => {
  installBrowserRequest();
});
afterEach(() => {
  if (mounted) act(() => mounted!.root.unmount());
  mounted?.container.remove();
  mounted = undefined;
  clearAccessToken();
  resetTabSessionBoundary();
  vi.unstubAllGlobals();
});

describe('the merchant-access screen offers it to a user who lacks it', () => {
  it('a user who never asked sees the requirement and the button; asking sends one POST and announces it pending', async () => {
    retainAccessToken(jwt([]));
    const sent = installTransport({
      'GET /accounts/me/merchant-request': { status: 404 },
      'POST /accounts/me/merchant-request': { status: 200, body: { status: 'PENDING', requestedAt: REQUESTED_AT, decidedAt: null } },
    });
    const container = await arrive(MERCHANT_ACCESS_PATH);
    expect(main(container).textContent).toContain(en.merchantAccess.requirement);
    const action = buttonNamed(container, en.merchantAccess.action);

    await press(action);

    expect(sent.filter((s) => s.method === 'POST' && s.path === '/accounts/me/merchant-request')).toHaveLength(1);
    expect(regions(container)).toContain(en.merchantAccess.pending);
    expect(buttonNamed(container, en.merchantAccess.action), 'a pending request is not asked again').toBeNull();
  });

  it.each([
    ['PENDING', en.merchantAccess.pending, false],
    ['APPROVED', en.merchantAccess.approved, false],
    ['DECLINED', en.merchantAccess.declined, true],
  ] as const)('a %s request is announced, and only a declined one can be asked again', async (status, line, canAsk) => {
    retainAccessToken(jwt([]));
    installTransport({
      'GET /accounts/me/merchant-request': { status: 200, body: { status, requestedAt: REQUESTED_AT, decidedAt: null } },
    });
    const container = await arrive(MERCHANT_ACCESS_PATH);
    expect(regions(container)).toContain(line);
    expect(buttonNamed(container, en.merchantAccess.action) !== null).toBe(canAsk);
  });

  it('a refused ask (409) says the account is already a merchant; a failed one says to try again', async () => {
    retainAccessToken(jwt([]));
    installTransport({
      'GET /accounts/me/merchant-request': { status: 404 },
      'POST /accounts/me/merchant-request': [{ status: 500 }, { status: 409 }],
    });
    const container = await arrive(MERCHANT_ACCESS_PATH);
    await press(buttonNamed(container, en.merchantAccess.action));
    expect(regions(container)).toContain(en.merchantAccess.failed);
    await press(buttonNamed(container, en.merchantAccess.action));
    expect(regions(container)).toContain(en.merchantAccess.alreadyMerchant);
  });

  it('a merchant is told they hold it, is offered nothing, and nothing is read', async () => {
    retainAccessToken(jwt(['MERCHANT']));
    const sent = installTransport({});
    const container = await arrive(MERCHANT_ACCESS_PATH);
    expect(main(container).textContent).toContain(en.merchantAccess.held);
    expect(main(container).textContent).not.toContain(en.merchantAccess.intro);
    expect(sent.filter((s) => s.path === '/accounts/me/merchant-request')).toHaveLength(0);
  });
});

describe('an admin decides merchant requests', () => {
  const pending = [{ accountUuid: ASKER, email: ASKER_EMAIL, requestedAt: REQUESTED_AT }];

  it('lists each pending request by email; Approve grants it, announces it and reloads the list', async () => {
    retainAccessToken(jwt(['ADMIN']));
    const sent = installTransport({
      'GET /admin/merchant-requests': [{ status: 200, body: pending }, { status: 200, body: [] }],
      [`POST /admin/merchant-requests/${ASKER}/approve`]: { status: 200, body: { status: 'APPROVED', requestedAt: REQUESTED_AT, decidedAt: REQUESTED_AT } },
    });
    const container = await arrive(MERCHANT_REQUESTS_PATH);
    const list = main(container).querySelector(`ul[aria-label="${en.merchantRequests.listLabel}"]`);
    expect(list?.textContent).toContain(ASKER_EMAIL);

    await press(buttonNamed(container, `Approve ${ASKER_EMAIL}`));

    expect(sent.filter((s) => s.method === 'POST')).toEqual([
      { method: 'POST', path: `/admin/merchant-requests/${ASKER}/approve`, search: '' },
    ]);
    expect(regions(container).join(' ')).toContain(en.merchantRequests.approved.replace('{{email}}', ASKER_EMAIL));
    expect(main(container).textContent).toContain(en.merchantRequests.empty);
  });

  it('an approval refused for want of two-step sign-in (409) says so and the request stays listed', async () => {
    retainAccessToken(jwt(['ADMIN']));
    installTransport({
      'GET /admin/merchant-requests': { status: 200, body: pending },
      [`POST /admin/merchant-requests/${ASKER}/approve`]: { status: 409 },
    });
    const container = await arrive(MERCHANT_REQUESTS_PATH);
    await press(buttonNamed(container, `Approve ${ASKER_EMAIL}`));
    expect(regions(container).join(' ')).toContain(en.merchantRequests.needsTwoStep.replace('{{email}}', ASKER_EMAIL));
    expect(buttonNamed(container, `Approve ${ASKER_EMAIL}`)).not.toBeNull();
  });

  it('Decline sends the decline, not the approval', async () => {
    retainAccessToken(jwt(['ADMIN']));
    const sent = installTransport({
      'GET /admin/merchant-requests': [{ status: 200, body: pending }, { status: 200, body: [] }],
      [`POST /admin/merchant-requests/${ASKER}/decline`]: { status: 200, body: { status: 'DECLINED', requestedAt: REQUESTED_AT, decidedAt: REQUESTED_AT } },
    });
    const container = await arrive(MERCHANT_REQUESTS_PATH);
    await press(buttonNamed(container, `Decline ${ASKER_EMAIL}`));
    expect(sent.filter((s) => s.method === 'POST').map((s) => s.path)).toEqual([`/admin/merchant-requests/${ASKER}/decline`]);
    expect(regions(container).join(' ')).toContain(en.merchantRequests.declined.replace('{{email}}', ASKER_EMAIL));
  });

  it('the admin screen links ADMIN to the requests, and COMPLIANCE not', async () => {
    const href = `${APP_BASENAME}/${MERCHANT_REQUESTS_PATH}`;
    retainAccessToken(jwt(['ADMIN']));
    installTransport({});
    let container = await arrive(ADMIN_PATH);
    expect([...main(container).querySelectorAll('a')].filter((a) => a.getAttribute('href') === href)
      .map((a) => a.textContent)).toEqual([en.merchantRequests.link]);
    act(() => mounted!.root.unmount());
    mounted!.container.remove();
    mounted = undefined;
    retainAccessToken(jwt(['COMPLIANCE']));
    container = await arrive(ADMIN_PATH);
    expect(main(container).textContent).toContain(en.admin.heading);
    expect([...container.querySelectorAll('a')].filter((a) => a.getAttribute('href') === href)).toEqual([]);
  });

  it('a compliance officer is sent home and reads no requests', async () => {
    retainAccessToken(jwt(['COMPLIANCE']));
    const sent = installTransport({});
    const container = await arrive(MERCHANT_REQUESTS_PATH);
    expect(main(container).textContent).toContain(en.home.heading);
    expect(sent.filter((s) => s.path === '/admin/merchant-requests')).toHaveLength(0);
  });
});

describe('the admin lookup takes an email', () => {
  it('an email is searched by query, and the roles are then read by the ID it found', async () => {
    retainAccessToken(jwt(['ADMIN']));
    const sent = installTransport({
      'GET /admin/accounts': { status: 200, body: ACCOUNT },
      [`GET /admin/accounts/${ASKER}/roles`]: { status: 200, body: ['USER'] },
    });
    const container = await arrive(ADMIN_PATH);
    const label = [...main(container).querySelectorAll('label')].find((l) => l.textContent?.includes(en.admin.lookupLabel));
    const field = (label?.control ?? label?.querySelector('input')) as HTMLInputElement | null;
    expect(field, 'the lookup field is missing').not.toBeNull();
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field!, ` ${ASKER_EMAIL} `);
      field!.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(field!.form!.querySelector<HTMLButtonElement>('button[type="submit"]'));

    const search = sent.find((s) => s.path === '/admin/accounts');
    expect(search?.search).toBe(`?email=${encodeURIComponent(ASKER_EMAIL)}`);
    expect(sent.some((s) => s.path === `/admin/accounts/${ASKER}/roles`)).toBe(true);
    expect(regions(container).join(' ')).toContain(en.admin.accountFoundMessage.replace('{{accountUuid}}', ASKER));
  });

  it('neither an email nor an ID is refused before anything is sent', async () => {
    retainAccessToken(jwt(['ADMIN']));
    const sent = installTransport({});
    const container = await arrive(ADMIN_PATH);
    const label = [...main(container).querySelectorAll('label')].find((l) => l.textContent?.includes(en.admin.lookupLabel));
    const field = (label?.control ?? label?.querySelector('input')) as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, 'not-an-id');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press(field.form!.querySelector<HTMLButtonElement>('button[type="submit"]'));
    expect(sent.filter((s) => s.path.startsWith('/admin/accounts'))).toHaveLength(0);
    expect(regions(container).join(' ')).toContain(en.admin.enterAccountId);
  });
});
