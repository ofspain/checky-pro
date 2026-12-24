/**
 * T38 - R19 (`tasks.md:66`): **after sign-out, sign-in shows the password step.**
 *
 * T35/T36's unit suite proves the SPA forgets its tokens and navigates to `/connect/logout`. Whether that ends the SAS
 * session - whether the browser's next `/oauth2/authorize` is answered with the hosted login page rather than a fresh
 * code - is decided by the auth service, so it is measured here, against the running stack, as a person signs out and
 * in. `tasks.md` tags T38 "Blocked on Q15": Q15/D-032 is revoke-all and password reset ending OTHER devices' sessions,
 * which is not built and not this task (04 OQ-T38-1). Run with `pnpm e2e`.
 */
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { type Account, base64url, CALLBACK, ORIGIN, signIn } from './support/signIn';

const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as { signOut?: Account } | null;
const SIGNED_OUT = `${ORIGIN}/app/signed-out`;

/** Every top-level navigation, as `METHOD path`, so a silent resume (no `/login`) can be seen in the order it happened. */
function navigations(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) seen.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return seen;
}

/**
 * Signs in, then presses the "Sign out" button; returns the end-session request the button made, if it made one.
 * Recorded rather than awaited (Phase 7): a sign-out that skips the endpoint must fail AC1 on its own evidence, the
 * login page, not time out here before AC1 is reached.
 */
async function signInThenOut(page: Page, account: Account) {
  await page.goto('/app/sign-in');
  const trip = await signIn(page, account);
  const logouts: URL[] = [];
  page.on('request', (request) => { if (request.url().startsWith(`${ORIGIN}/connect/logout`)) logouts.push(new URL(request.url())); });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(SIGNED_OUT);
  return { trip, logouts };
}

/** A valid authorization request, built as the SPA builds one (D3), answered without following the redirect. */
async function authorizeAnswer(page: Page): Promise<string> {
  const verifier = base64url(randomBytes(32));
  const query = new URLSearchParams({
    response_type: 'code', client_id: 'checky-spa', redirect_uri: CALLBACK, scope: 'openid',
    state: base64url(randomBytes(16)), nonce: base64url(randomBytes(16)),
    code_challenge: base64url(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
  });
  const answer = await page.request.get(`/oauth2/authorize?${query}`, { maxRedirects: 0 });
  expect(answer.status(), 'the authorize request is well-formed, so it is answered with a redirect').toBe(302);
  return answer.headers().location ?? '';
}

test.describe('signOutThenSignInRequiresCredentials', () => {
  test.skip(ACCOUNTS?.signOut === undefined, 'run through `pnpm e2e`, which makes the account');

  test('AC1, AC2, AC5 after sign-out, sign-in stops at the password step, and the step signs in', async ({ page }) => {
    const account = ACCOUNTS!.signOut!;
    const { trip, logouts } = await signInThenOut(page, account);

    // AC1: from the signed-out screen, as a person goes: its link, then the sign-in button.
    const after = navigations(page);
    await page.getByRole('link', { name: 'Sign in' }).click();
    await page.waitForURL(`${ORIGIN}/app/sign-in`);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((url) => url.pathname === '/login' || url.pathname === '/app/home');
    expect(new URL(page.url()).pathname, 'sign-in stopped at the hosted page rather than resuming').toBe('/login');
    await expect(page.getByLabel('Password'), 'the hosted page asks for the password').toBeVisible();
    expect(after.filter((step) => step.startsWith('GET /app/callback')), 'no code was issued on the way here').toEqual([]);

    // AC2: the button ended the SAS session through the end-session endpoint, with this session's ID token.
    expect(logouts.map((url) => url.pathname), 'one end-session request').toEqual(['/connect/logout']);
    expect(logouts[0]!.searchParams.get('id_token_hint')).toBe(trip.tokens.id_token);
    expect(logouts[0]!.searchParams.get('post_logout_redirect_uri')).toBe(SIGNED_OUT);

    // AC5: the step shown is a working one. signIn presses the sign-in button again, which re-enters from /login.
    await page.goto('/app/sign-in');
    const again = await signIn(page, account);
    expect(again.landed.pathname).toBe('/app/home');
    const order = after.filter((step) => /^(GET|POST) \/(login|app\/callback)$/.test(step));
    expect(order.slice(-3), 'the code came only after the password was posted').toEqual(['GET /login', 'POST /login', 'GET /app/callback']);
  });

  test('AC3 CONTROL: without sign-out, a second sign-in resumes silently, so AC1 is the sign-out\'s doing', async ({ page }) => {
    await page.goto('/app/sign-in');
    await signIn(page, ACCOUNTS!.signOut!);
    // A page load forgets the SPA's tokens (memory only), but not auth's session cookie.
    await page.goto('/app/sign-in');
    const after = navigations(page);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(`${ORIGIN}/app/home`);
    expect(after.filter((step) => step.includes('/login')), 'no login page on the way').toEqual([]);
    expect(after).toContain('GET /app/callback');
  });

  test('AC4 after sign-out the server issues no code to the same browser; before it, it does', async ({ page }) => {
    await page.goto('/app/sign-in');
    await signIn(page, ACCOUNTS!.signOut!);
    const before = await authorizeAnswer(page);
    expect(before.startsWith(`${CALLBACK}?code=`), `CONTROL: signed in, the answer is a code (${before.split('?')[0]})`).toBe(true);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL(SIGNED_OUT);
    const cookies = (await page.context().cookies()).map((cookie) => cookie.name);
    const answer = await authorizeAnswer(page);
    // Compared without its query, so a failure never prints the authorization code it was answered with.
    expect(answer.split('?')[0], `after sign-out, with cookies ${JSON.stringify(cookies)} still held, the answer is the login page`).toBe(`${ORIGIN}/login`);
  });

  test('AC6 records T38 in tasks.md', () => {
    const tasks = readFileSync(new URL('../../spec/frontend/tasks.md', import.meta.url), 'utf8');
    expect(tasks).toMatch(/38\. \*\*Sign-out then sign-in requires credentials\.\*\*[^\n]*Verifies `signOutThenSignInRequiresCredentials`/);
  });
});
