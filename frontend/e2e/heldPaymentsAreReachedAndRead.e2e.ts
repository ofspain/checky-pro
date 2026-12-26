/**
 * 2026-12-26 (owner): "build the held payment release", in a real browser against the local stack. COMPLIANCE and
 * ADMIN each reach the hold queue by its link on the admin screen; every hold COMPLIANCE sees carries its two
 * controls, and ADMIN sees the same queue with none. The decisions themselves need a held payment of known cause,
 * which needs the chain: they are measured by the payment suite (Testcontainers) and the live check, not here.
 */
import { expect, test } from '@playwright/test';
import { type Account, freshCode, signIn } from './support/signIn';

const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as { officer: Account; reader: Account } | null;

test.describe('heldPaymentsAreReachedAndRead', () => {
  test.skip(ACCOUNTS?.officer === undefined, 'run through `pnpm e2e`, which makes the accounts');

  test('COMPLIANCE reaches the queue with its controls; ADMIN reaches it read-only', async ({ browser }) => {
    test.setTimeout(120_000);
    const { officer, reader } = ACCOUNTS!;

    const decides = await (await browser.newContext()).newPage();
    await decides.goto('/app/sign-in');
    await signIn(decides, officer, await freshCode(officer));
    await decides.getByRole('banner').getByRole('link', { name: 'Admin' }).click();
    await decides.locator('main').getByRole('link', { name: 'Held payments' }).click();
    await expect(decides.locator('main h1')).toHaveText('Held payments');
    await expect(decides.locator('main')).toContainText('Close a hold for good with a reason.');
    // The first read after the services restart was measured at 6.3 s once (0.02-0.45 s after it), hence 15 s.
    await expect(decides.locator('main').getByText(/^(No payments are held\.|Blocked by screening|Transaction )/).first())
      .toBeVisible({ timeout: 15_000 });
    const entries = decides.getByRole('list', { name: 'Held payments' }).getByRole('listitem');
    const closes = decides.getByRole('button', { name: /^Close the hold on / });
    const rechecks = decides.getByRole('button', { name: /^(Screen .* again|Check .* on the chain again)$/ });
    const shown = await closes.count();
    expect(await rechecks.count(), 'every hold has its re-check').toBe(shown);
    if (shown > 0) {
      await expect(entries.first()).toBeVisible();
      await closes.first().click();
      await expect(decides.getByLabel(/^Why the hold on .* is closed for good$/)).toBeVisible();
      await decides.getByRole('button', { name: 'Close the hold', exact: true }).click();
      await expect(decides.getByRole('status')).toContainText('Give a reason before closing the hold on');
      await decides.getByRole('button', { name: 'Keep it open', exact: true }).click();
      await expect(decides.getByRole('button', { name: 'Close the hold', exact: true })).toHaveCount(0);
    }

    const reads = await (await browser.newContext()).newPage();
    await reads.goto('/app/sign-in');
    await signIn(reads, reader, await freshCode(reader));
    await reads.getByRole('banner').getByRole('link', { name: 'Admin' }).click();
    await reads.locator('main').getByRole('link', { name: 'Held payments' }).click();
    await expect(reads.locator('main h1')).toHaveText('Held payments');
    await expect(reads.locator('main')).toContainText('Only a compliance officer can decide them.');
    await expect(reads.locator('main').getByText(/^(No payments are held\.|Blocked by screening|Transaction )/).first())
      .toBeVisible({ timeout: 15_000 });
    await expect(reads.locator('main button')).toHaveCount(0);
  });
});
