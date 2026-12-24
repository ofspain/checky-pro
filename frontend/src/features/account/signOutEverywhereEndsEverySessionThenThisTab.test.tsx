/**
 * 2026-12-24 (owner: "add the sign out everywhere button too"). `account/sessions` had sat in the authenticated
 * route list since task 40 with no element. D-032 made `DELETE /accounts/me/sessions` end every browser sign-in
 * session of the account, this one included, so after a 204 the screen signs this tab out the normal way.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_BASENAME, appRoutes, SESSIONS_PATH } from '../../app/routes';
import { en } from '../../i18n/catalogue';
import { createI18n } from '../../i18n/i18n';
import { clearAccessToken, retainAccessToken } from '../../auth/accessToken';
import { resetTabSessionBoundary } from '../../auth/tabSession';

const endSession = vi.hoisted(() => vi.fn());
vi.mock('../../auth/endSession', () => ({ endSession }));

const TOKEN = 'a-token-this-tab-holds';
let mounted: { root: Root; container: HTMLElement } | undefined;

function installBrowserRequest(): void {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal('Request', class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, window.location.href) : input, init);
    }
  });
}

type Sent = { path: string; method: string; authorization: string | null };
function installTransport(status: number): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    sent.push({ path: new URL(request.url).pathname, method: request.method,
      authorization: request.headers.get('Authorization') });
    return new Response(null, { status });
  }));
  return sent;
}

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
  const router = createMemoryRouter(appRoutes, { basename: APP_BASENAME, initialEntries: [`${APP_BASENAME}/${path}`] });
  const root = createRoot(container);
  mounted = { root, container };
  await act(async () => {
    root.render(<I18nextProvider i18n={createI18n()}><RouterProvider router={router} /></I18nextProvider>);
  });
  await settle();
  return container;
}

const main = (container: HTMLElement) => container.querySelector('main')!;
const action = (container: HTMLElement) => main(container).querySelector<HTMLButtonElement>('button')!;
const region = (container: HTMLElement) => main(container).querySelector('[role="status"]')!;
async function press(button: HTMLButtonElement): Promise<void> {
  await act(async () => {
    button.focus();
    button.click();
  });
}

beforeEach(() => {
  installBrowserRequest();
  retainAccessToken(TOKEN);
});
afterEach(() => {
  if (mounted) act(() => mounted!.root.unmount());
  mounted?.container.remove();
  mounted = undefined;
  clearAccessToken();
  resetTabSessionBoundary();
  endSession.mockReset();
  vi.unstubAllGlobals();
});

describe('signOutEverywhereEndsEverySessionThenThisTab', () => {
  it('shows the heading, the honest explanation and one action, and sends nothing on arrival', async () => {
    const sent = installTransport(204);
    const container = await arrive(SESSIONS_PATH);

    expect(main(container).querySelector('h1')?.textContent).toBe(en.sessions.heading);
    expect(main(container).textContent).toContain(en.sessions.explanation);
    expect(main(container).querySelectorAll('button, a, input')).toHaveLength(1);
    expect(action(container).textContent).toBe(en.sessions.action);
    expect(sent).toEqual([]);
    expect(endSession).not.toHaveBeenCalled();
  });

  it('on a 204 ends every session with the bearer, then signs this tab out once', async () => {
    const sent = installTransport(204);
    const container = await arrive(SESSIONS_PATH);

    await press(action(container));
    await settleUntil(() => endSession.mock.calls.length > 0);

    expect(sent).toEqual([{ path: '/accounts/me/sessions', method: 'DELETE', authorization: `Bearer ${TOKEN}` }]);
    expect(endSession).toHaveBeenCalledTimes(1);
  });

  it('two presses in one task send one request', async () => {
    const sent = installTransport(204);
    const container = await arrive(SESSIONS_PATH);

    await act(async () => {
      action(container).click();
      action(container).click();
    });
    await settleUntil(() => endSession.mock.calls.length > 0);

    expect(sent).toHaveLength(1);
    expect(endSession).toHaveBeenCalledTimes(1);
  });

  it('announces the attempt in the live region while it is in flight', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => undefined)));
    const container = await arrive(SESSIONS_PATH);

    await press(action(container));

    expect(region(container).textContent).toBe(en.sessions.working);
    expect(action(container).getAttribute('aria-busy')).toBe('true');
  });

  it.each([[500], [503]])('on a %i it stays, says so, signs nothing out, and can be pressed again', async (status) => {
    const sent = installTransport(status);
    const container = await arrive(SESSIONS_PATH);

    await press(action(container));
    await settleUntil(() => region(container).textContent === en.sessions.failed);

    expect(region(container).textContent).toBe(en.sessions.failed);
    expect(endSession).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(action(container));

    await press(action(container));
    await settleUntil(() => sent.length === 2);
    expect(sent).toHaveLength(2);
  });

  it('a dropped connection is the same failure', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    const container = await arrive(SESSIONS_PATH);

    await press(action(container));
    await settleUntil(() => region(container).textContent === en.sessions.failed);

    expect(region(container).textContent).toBe(en.sessions.failed);
    expect(endSession).not.toHaveBeenCalled();
  });

  it('the banner links to it from every other signed-in screen', async () => {
    installTransport(204);
    const container = await arrive('home');

    const link = [...container.querySelectorAll('header a')].find((a) => a.textContent === en.shell.sessions);
    expect(link?.getAttribute('href')).toBe(`${APP_BASENAME}/${SESSIONS_PATH}`);
  });
});
