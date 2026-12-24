/**
 * The sign-in round trip as a person makes it, shared by the browser suites (T38 D1). Moved verbatim from T134's
 * `oidcRoundTripEndToEnd.e2e.ts`, where it was first written; only `export` was added.
 */
import { createHmac } from 'node:crypto';
import { expect, type Page, type Request } from '@playwright/test';

export type Account = { email: string; password: string; totpSecret: string | null; lastTotpWindow: number | null };

export const ORIGIN = 'http://localhost:5173';
export const CALLBACK = `${ORIGIN}/app/callback`;
export const KEYS = ['themistra.auth.state', 'themistra.auth.nonce', 'themistra.auth.code_verifier', 'themistra.auth.return_to'];

/** RFC 6238, as `infra/local/bin/totp`: SHA-1, 30 s, 6 digits. */
export function totp(secret: string, window: number): string {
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
export async function freshCode(account: Account): Promise<string> {
  while (Math.floor(Date.now() / 30_000) <= (account.lastTotpWindow ?? -1)) await new Promise((r) => setTimeout(r, 1000));
  return totp(account.totpSecret!, Math.floor(Date.now() / 30_000));
}

export const base64url = (bytes: Buffer) => bytes.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const claims = (jwt: string) => JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString('utf8')) as Record<string, unknown>;

export type Trip = { authorize: URL; stored: Record<string, string | null>; token: Request; tokens: Record<string, string>; landed: URL };

/** From wherever the page is, through the hosted login page, to wherever the SPA lands. */
export async function signIn(page: Page, account: Account, code?: string): Promise<Trip> {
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
