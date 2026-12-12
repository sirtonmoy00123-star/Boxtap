import { test, expect, type Page } from '@playwright/test';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

async function openHowTo(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('boxtap.installGuideSnoozedAt', String(Date.now())));
  await page.getByRole('button', { name: 'New to Baksho' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'My move' })).toBeVisible({ timeout: 15_000 });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'How to use Baksho' }).click();
  await expect(page.getByRole('heading', { name: 'How to use Baksho' })).toBeVisible();
}

test.describe('How to use: iPhone', () => {
  test.use({ userAgent: IPHONE, viewport: { width: 390, height: 844 } });
  test('shows the iPhone steps first, with the keep-the-icon warning', async ({ page }) => {
    await openHowTo(page);
    const sections = page.locator('[data-testid^=help-]');
    await expect(sections.first()).toHaveAttribute('data-testid', 'help-ios');
    await expect(page.getByTestId('help-ios')).toContainText('Add to Home Screen');
    await expect(page.getByTestId('help-ios')).toContainText('Open as Web App');
    await expect(page.getByTestId('help-ios')).toContainText("Don't delete the Baksho icon");
    await expect(page.getByTestId('help-android')).toBeVisible();
    if (process.env.HOWTO_SHOTS) await page.screenshot({ path: `${process.env.HOWTO_SHOTS}/howto-iphone.png`, fullPage: true });
  });
});

test.describe('How to use: Android', () => {
  test.use({ userAgent: ANDROID, viewport: { width: 412, height: 915 } });
  test('shows the Android steps first', async ({ page }) => {
    await openHowTo(page);
    await expect(page.locator('[data-testid^=help-]').first()).toHaveAttribute('data-testid', 'help-android');
    await expect(page.getByTestId('help-android')).toContainText('Install app');
    if (process.env.HOWTO_SHOTS) await page.screenshot({ path: `${process.env.HOWTO_SHOTS}/howto-android.png`, fullPage: true });
  });
});

test.describe('How to use: already installed', () => {
  test.use({ userAgent: IPHONE, viewport: { width: 390, height: 844 } });
  test('hides the steps when Baksho runs from its icon', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    await openHowTo(page);
    await expect(page.getByTestId('help-installed')).toContainText("You're all set");
    await expect(page.getByTestId('help-ios')).toHaveCount(0);
    await expect(page.getByTestId('help-android')).toHaveCount(0);
    if (process.env.HOWTO_SHOTS) await page.screenshot({ path: `${process.env.HOWTO_SHOTS}/howto-installed.png`, fullPage: true });
  });
});
