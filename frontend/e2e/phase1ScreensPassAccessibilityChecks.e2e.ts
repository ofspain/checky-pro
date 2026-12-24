/**
 * T135 - L11 (`tasks.md:248`), the browser half (frozen D3, OQ-T135-1 a): every Phase 1 screen's first state, and auth's
 * hosted `/login`, against the local stack with real layout and styles. Every axe rule runs, colour contrast included -
 * the one rule jsdom cannot decide (`src/app/phase1ScreensPassAccessibilityChecks.test.tsx`) - and nothing may come back
 * undecided. The data states are the vitest suite's; here one real invoice is created so the list and the detail are
 * checked with content too. Run with `pnpm e2e`.
 */
import { createHmac } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

type Account = { email: string; password: string; totpSecret: string | null; lastTotpWindow: number | null; accessToken: string };
const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as { plain: Account; merchant: Account; admin?: Account } | null;
const ORIGIN = 'http://localhost:5173';
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** RFC 6238, as `infra/local/bin/totp`. */
function totp(secret: string, window: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(window));
  const mac = createHmac('sha1', Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)))).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function signIn(page: Page, account: Account): Promise<void> {
  await page.goto('/app/sign-in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${ORIGIN}/login`);
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  if (account.totpSecret !== null) {
    // A code is single-use, and the same account may have signed in earlier in this run (T134's suite does, as the
    // MERCHANT): so a window that begins after this call, which nothing before it can have used.
    const after = Math.max(account.lastTotpWindow ?? -1, Math.floor(Date.now() / 30_000));
    while (Math.floor(Date.now() / 30_000) <= after) await page.waitForTimeout(1000);
    await page.getByLabel('Authentication or recovery code').fill(totp(account.totpSecret, Math.floor(Date.now() / 30_000)));
  }
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL(`${ORIGIN}/app/home`);
}

/** Within the SPA, as a link would: a document load would drop the in-memory session (L3). */
async function within(page: Page, path: string): Promise<void> {
  await page.evaluate((to) => {
    history.pushState({}, '', to);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
  await page.waitForURL(`${ORIGIN}${path}`);
}

type Verdict = { violations: string[]; undecided: string[]; contrastChecked: number };
async function check(page: Page): Promise<Verdict> {
  await page.waitForTimeout(500);
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  return page.evaluate(async (tags) => {
    const result = await (window as unknown as { axe: { run: (c: Document, o: object) => Promise<any> } }).axe.run(document, { runOnly: { type: 'tag', values: tags } });
    const at = (rule: any) => `${rule.id} at ${rule.nodes.map((node: any) => node.target.join(' ')).join(', ')}`;
    return {
      violations: result.violations.map(at),
      undecided: result.incomplete.map(at),
      contrastChecked: result.passes.find((rule: any) => rule.id === 'color-contrast')?.nodes.length ?? 0,
    };
  }, TAGS);
}

async function expectClean(page: Page, where: string): Promise<void> {
  await expect(page.locator('main h1'), `REACHED: ${where} has rendered`).toBeVisible();
  const verdict = await check(page);
  expect(verdict.violations, where).toEqual([]);
  expect(verdict.undecided, `${where}: nothing undecided, contrast included`).toEqual([]);
  expect(verdict.contrastChecked, `${where}: contrast was measured over real text`).toBeGreaterThan(0);
}

const PUBLIC = ['/app/sign-in', '/app/signed-out', '/app/register', '/app/register/sent', '/app/verify', '/app/resend-verification', '/app/reset/request', '/app/reset?token=t'];
const SIGNED_IN = ['/app/home', '/app/account', '/app/account/mfa', '/app/notifications'];
const MERCHANT_ONLY = ['/app/api-keys', '/app/invoices'];

test.describe('phase1ScreensPassAccessibilityChecks', () => {
  test.skip(ACCOUNTS === null || ACCOUNTS.admin === undefined, 'run through `pnpm e2e`, which makes the accounts');
  test.setTimeout(120_000);

  test('the public screens and the hosted login page', async ({ page }) => {
    for (const path of PUBLIC) {
      await page.goto(path);
      await expectClean(page, path);
    }
    await page.goto('/app/sign-in');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(`${ORIGIN}/login`);
    await expectClean(page, 'the hosted /login');
  });

  test('a MERCHANT\'s screens, with a real invoice in the list and the detail', async ({ page }) => {
    const merchant = ACCOUNTS!.merchant;
    const made = await page.request.post(`${ORIGIN}/api/v1/invoices`, {
      headers: { authorization: `Bearer ${merchant.accessToken}` },
      data: { chain: 'ETHEREUM', tokenContractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3', tokenDecimals: 6, amount: '1000000', payToAddress: '0x27218C7f7AF647fB4f2d8cE65Bb6E0B3a64C6465', reference: 't135' },
    });
    expect(made.status(), 'the invoice was created').toBe(201);
    const invoiceUuid = ((await made.json()) as { invoiceUuid: string }).invoiceUuid;
    await signIn(page, merchant);
    for (const path of [...SIGNED_IN, ...MERCHANT_ONLY, `/app/invoices/${invoiceUuid}`]) {
      await within(page, path);
      await expectClean(page, path);
      // REACHED, not merely rendered: a role the screen refuses lands on home, which has a heading too (Phase 10).
      expect(new URL(page.url()).pathname, `${path} was still the screen checked`).toBe(path);
    }
    await within(page, `/app/invoices/${invoiceUuid}`);
    // "No invoice was found." has the same heading; the reference is what only the loaded invoice shows (Phase 10).
    await expect(page.locator('main').getByText('t135').first(), 'REACHED: the detail shows the invoice').toBeVisible();
    await within(page, '/app/invoices');
    await expect(page.locator('main').getByText('t135').first(), 'REACHED: the list shows the invoice').toBeVisible();
  });

  test('an ADMIN\'s administration screen', async ({ page }) => {
    await signIn(page, ACCOUNTS!.admin!);
    await within(page, '/app/admin');
    await expectClean(page, '/app/admin');
    expect(new URL(page.url()).pathname, 'the admin screen was still the screen checked').toBe('/app/admin');
    await expect(page.locator('main h1')).toHaveText('Administration');
  });

  test('PINNED GAP (FU-T135-1): a path with no screen fails exactly the two page rules', async ({ page }) => {
    await signIn(page, ACCOUNTS!.plain);
    await within(page, '/app/payments');
    await expect(page.locator('header')).toBeVisible();
    const verdict = await check(page);
    expect(verdict.violations.map((v) => v.split(' ')[0])).toEqual(['landmark-one-main', 'page-has-heading-one']);
  });

  test('CONTROL: faint text planted on a screen is a contrast violation', async ({ page }) => {
    await page.goto('/app/sign-in');
    await expect(page.locator('main h1')).toBeVisible();
    await page.locator('main').evaluate((main) => main.insertAdjacentHTML('beforeend', '<p style="color:#aaa">faint</p>'));
    expect((await check(page)).violations.map((v) => v.split(' ')[0])).toEqual(['color-contrast']);
  });
});
