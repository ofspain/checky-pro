/**
 * T134 - L1, L3 (`tasks.md:246`): **the full sign-in round trip passes end to end against a faithful identity provider.**
 *
 * A real browser, the real auth service (Spring Authorization Server) behind the edge, and nothing stubbed. Each case
 * signs in as a person does: the sign-in button, the hosted login page, typing into the fields it offers. Run with
 * `pnpm e2e` against the local stack; it is not part of `pnpm test`. Frozen D1-D3 (`04-frozen-task-brief.md`).
 */
import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page, type Request } from '@playwright/test';

type Account = { email: string; password: string; totpSecret: string | null; lastTotpWindow: number | null };
const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as { plain: Account; merchant: Account } | null;

const ORIGIN = 'http://localhost:5173';
const CALLBACK = `${ORIGIN}/app/callback`;
const KEYS = ['themistra.auth.state', 'themistra.auth.nonce', 'themistra.auth.code_verifier', 'themistra.auth.return_to'];

/** RFC 6238, as `infra/local/bin/totp`: SHA-1, 30 s, 6 digits. */
function totp(secret: string, window: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(window));
  const mac = createHmac('sha1', key).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** A code from a window after `used`: a code is single-use, and dev-account signed in with the last one. */
async function freshCode(account: Account): Promise<string> {
  while (Math.floor(Date.now() / 30_000) <= (account.lastTotpWindow ?? -1)) await new Promise((r) => setTimeout(r, 1000));
  return totp(account.totpSecret!, Math.floor(Date.now() / 30_000));
}

const base64url = (bytes: Buffer) => bytes.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString('utf8')) as Record<string, unknown>;

type Trip = { authorize: URL; stored: Record<string, string | null>; token: Request; tokens: Record<string, string>; landed: URL };

/** From wherever the page is, through the hosted login page, to wherever the SPA lands. */
async function signIn(page: Page, account: Account, code?: string): Promise<Trip> {
  const authorize = page.waitForRequest((request) => request.url().startsWith(`${ORIGIN}/oauth2/authorize`));
  await page.getByRole('button', { name: 'Sign in' }).click();
  const authorizeUrl = new URL((await authorize).url());
  await page.waitForURL(`${ORIGIN}/login`);
  // The login page is the SPA's origin (L9), so what the SPA stored before leaving is readable here.
  const stored = await page.evaluate((keys) => Object.fromEntries(keys.map((key) => [key, sessionStorage.getItem(key)])), KEYS);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  if (code !== undefined) await page.getByLabel('Authentication or recovery code').fill(code);
  const token = page.waitForRequest((request) => request.url() === `${ORIGIN}/oauth2/token` && request.method() === 'POST');
  const tokenResponse = page.waitForResponse((response) => response.url() === `${ORIGIN}/oauth2/token`);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const tokens = (await (await tokenResponse).json()) as Record<string, string>;
  await page.waitForURL((url) => url.pathname !== '/app/callback' && url.pathname.startsWith('/app/'));
  await expect(page.locator('main h1')).toBeVisible();
  return { authorize: authorizeUrl, stored, token: await token, tokens, landed: new URL(page.url()) };
}

test.describe('oidcRoundTripEndToEnd', () => {
  test.skip(ACCOUNTS === null, 'run through `pnpm e2e`, which makes the accounts');

  test('AC1-AC3 an account without MFA signs in, through PKCE, and keeps no token anywhere but memory', async ({ page }) => {
    await page.goto('/app/sign-in');
    const trip = await signIn(page, ACCOUNTS!.plain);

    // AC1: landed home, signed in.
    expect(trip.landed.pathname).toBe('/app/home');
    await expect(page.locator('main h1')).toHaveText('Home');

    // AC2: L1 on the wire. The authorize request ...
    const q = trip.authorize.searchParams;
    expect(Object.fromEntries(['response_type', 'client_id', 'redirect_uri', 'code_challenge_method'].map((k) => [k, q.get(k)])))
      .toEqual({ response_type: 'code', client_id: 'checky-spa', redirect_uri: CALLBACK, code_challenge_method: 'S256' });
    expect(q.get('scope')?.split(' ')).toContain('openid');
    expect(q.get('state'), 'the state sent is the one stored').toBe(trip.stored['themistra.auth.state']);
    expect(q.get('nonce'), 'the nonce sent is the one stored').toBe(trip.stored['themistra.auth.nonce']);
    const verifier = trip.stored['themistra.auth.code_verifier']!;
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]{43,128}$/);
    expect(q.get('code_challenge'), 'S256 of the stored verifier').toBe(base64url(createHash('sha256').update(verifier).digest()));
    // ... the token request: the verifier, the same redirect, no secret in the body or a Basic header ...
    const form = new URLSearchParams(trip.token.postData() ?? '');
    expect(Object.fromEntries(['grant_type', 'client_id', 'redirect_uri', 'code_verifier'].map((k) => [k, form.get(k)])))
      .toEqual({ grant_type: 'authorization_code', client_id: 'checky-spa', redirect_uri: CALLBACK, code_verifier: verifier });
    expect(form.has('client_secret')).toBe(false);
    expect(await trip.token.headerValue('authorization')).toBeNull();
    // ... and the ID token carries the nonce that was sent.
    expect(claims(trip.tokens.id_token!).nonce).toBe(trip.stored['themistra.auth.nonce']);

    // AC3: L3 after it. No token in storage, a readable cookie or the URL; the sign-in items are gone.
    const after = await page.evaluate((keys) => ({
      values: [...Object.keys(localStorage).map((k) => localStorage.getItem(k)), ...Object.keys(sessionStorage).map((k) => sessionStorage.getItem(k))],
      left: keys.filter((key) => sessionStorage.getItem(key) !== null || localStorage.getItem(key) !== null),
      cookie: document.cookie,
      url: location.href,
    }), KEYS);
    expect(after.left).toEqual([]);
    expect(after.cookie, 'the SPA sets no cookie; auth\'s session cookie is HttpOnly').toBe('');
    for (const secret of [trip.tokens.access_token!, trip.tokens.id_token!]) {
      expect(after.values.some((value) => value?.includes(secret)), 'a token sits in storage').toBe(false);
      expect(after.url.includes(secret)).toBe(false);
    }
    expect(new URL(after.url).search).toBe('');
  });

  test('AC4 an allowlisted route the visitor arrived at is where they land', async ({ page }) => {
    await page.goto('/app/account');
    await page.waitForURL(`${ORIGIN}/app/sign-in`);
    const trip = await signIn(page, ACCOUNTS!.plain);
    expect(trip.stored['themistra.auth.return_to'], 'remembered before leaving, router-relative').toBe('/account');
    expect(trip.landed.pathname).toBe('/app/account');
    expect(await page.evaluate(() => sessionStorage.getItem('themistra.auth.return_to')), 'and gone after').toBeNull();
  });

  test('AC4 a route off the allowlist falls back to home', async ({ page }) => {
    await page.goto('/app/invoices/00000000-0000-4000-8000-000000000000');
    await page.waitForURL(`${ORIGIN}/app/sign-in`);
    const trip = await signIn(page, ACCOUNTS!.plain);
    expect(trip.stored['themistra.auth.return_to'], 'L16: an off-list target is never stored').toBeNull();
    expect(trip.landed.pathname).toBe('/app/home');
  });

  test('AC5 a MERCHANT with TOTP signs in the same way, typing its code where the page asks', async ({ page }) => {
    await page.goto('/app/sign-in');
    const trip = await signIn(page, ACCOUNTS!.merchant, await freshCode(ACCOUNTS!.merchant));
    expect(trip.landed.pathname).toBe('/app/home');
    expect(claims(trip.tokens.access_token!).roles).toContain('MERCHANT');
  });

  test('AC6 records T134 in tasks.md', () => {
    const tasks = readFileSync(new URL('../../spec/frontend/tasks.md', import.meta.url), 'utf8');
    expect(tasks).toMatch(/134\. \*\*OIDC round trip\.\*\*[^\n]*Verifies `oidcRoundTripEndToEnd`/);
  });
});
