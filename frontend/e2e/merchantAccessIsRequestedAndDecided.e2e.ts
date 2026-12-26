/**
 * 2026-12-24 (owner): "add the become a merchant request and admin email search", in a real browser against the
 * local stack. A plain user finds the way in from the banner and asks; an ADMIN finds them by email, follows the
 * admin screen's link to the requests, is refused the approval because the user has no two-step sign-in (D-031),
 * and declines; the user then sees the decline and may ask again. The approval with two-step sign-in is measured
 * against the running server by the integration suites and the live check, not here: it needs the user's TOTP.
 */
import { expect, test } from '@playwright/test';
import { type Account, freshCode, signIn } from './support/signIn';

const ACCOUNTS = JSON.parse(process.env.E2E_ACCOUNTS ?? 'null') as { seller: Account; decider: Account } | null;

test.describe('merchantAccessIsRequestedAndDecided', () => {
  test.skip(ACCOUNTS?.seller === undefined, 'run through `pnpm e2e`, which makes the accounts');

  test('a user asks from the banner; an admin finds them by email and decides', async ({ browser }) => {
    // Two sign-ins, one of which waits up to a TOTP window (30 s) for a code dev-account has not spent.
    test.setTimeout(120_000);
    const { seller, decider } = ACCOUNTS!;

    const asker = await (await browser.newContext()).newPage();
    await asker.goto('/app/sign-in');
    await signIn(asker, seller);
    await asker.getByRole('banner').getByRole('link', { name: 'Start selling' }).click();
    await expect(asker.locator('main h1')).toHaveText('Merchant access');
    await expect(asker.locator('main')).toContainText('Set up two-step sign-in first');
    await asker.getByRole('button', { name: 'Request merchant access' }).click();
    await expect(asker.getByRole('status')).toHaveText('Your request for merchant access is waiting for an administrator.');
    await expect(asker.getByRole('button', { name: 'Request merchant access' })).toHaveCount(0);

    const admin = await (await browser.newContext()).newPage();
    await admin.goto('/app/sign-in');
    await signIn(admin, decider, await freshCode(decider));
    await admin.getByRole('banner').getByRole('link', { name: 'Admin' }).click();
    await expect(admin.locator('main h1')).toHaveText('Administration');

    // The lookup by email, typed as nobody stores it.
    await admin.getByLabel('Account ID or email').fill(`  ${seller.email.toUpperCase()} `);
    await admin.getByRole('button', { name: 'Look up' }).click();
    await expect(admin.locator('main dl, main').first()).toContainText(seller.email);
    await expect(admin.locator('main')).toContainText('Active');

    await admin.locator('main').getByRole('link', { name: 'Merchant requests' }).click();
    await expect(admin.locator('main h1')).toHaveText('Merchant requests');
    await expect(admin.getByRole('list', { name: 'Pending merchant requests' })).toContainText(seller.email);

    await admin.getByRole('button', { name: `Approve ${seller.email}` }).click();
    await expect(admin.getByRole('status'))
      .toHaveText(`${seller.email} must set up two-step sign-in before merchant access can be granted.`);
    await admin.getByRole('button', { name: `Decline ${seller.email}` }).click();
    await expect(admin.getByRole('status')).toHaveText(`The request from ${seller.email} was declined.`);
    await expect(admin.getByRole('button', { name: `Decline ${seller.email}` })).toHaveCount(0);

    // A reload ends this tab's sign-in (tokens live in memory), so the asker goes back through the banner.
    await asker.getByRole('banner').getByRole('link', { name: 'Home' }).click();
    await asker.getByRole('banner').getByRole('link', { name: 'Start selling' }).click();
    await expect(asker.getByRole('status')).toHaveText('Your last request was declined. You can ask again.');
    await expect(asker.getByRole('button', { name: 'Request merchant access' })).toBeVisible();
  });
});
