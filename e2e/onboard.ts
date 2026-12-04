// Shared first-launch steps (usability review 2026-12-04): Start creates the list straight away, and the 12-word
// recovery code is set up later from Settings (the code banner, or "Back up now").
import { expect, type Page } from '@playwright/test';

const bnToAscii = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

/** On the recovery code screen: read the 12 words, then type back the ones asked for. Returns the code. */
export async function passCodeQuiz(page: Page, lang: 'en' | 'bn' = 'en'): Promise<string> {
  await expect(page.getByTestId('recovery-code').getByRole('listitem')).toHaveCount(12);
  const items = await page.getByTestId('recovery-code').getByRole('listitem').allInnerTexts();
  const words = items.map((x) => x.replace(/^[\d০-৯]+\.\s*/, '').trim());
  if (lang === 'en') await page.getByRole('button', { name: "I've written it down" }).click();
  else await page.locator('button').filter({ hasNotText: /প্রিন্ট|Print|এখন না|Not now/ }).last().click();
  for (const label of await page.locator('label span').allInnerTexts()) {
    const n = Number(bnToAscii(/[\d০-৯]+/.exec(label)?.[0] ?? ''));
    await page.getByLabel(label, { exact: true }).fill(words[n - 1]!);
  }
  await page.locator('form button[type=submit]').click();
  return words.join(' ');
}

/** Sets up the recovery code from Settings, then goes back to `backTo`. Returns the code. */
export async function setUpCode(page: Page, lang: 'en' | 'bn' = 'en', backTo = '/'): Promise<string> {
  await page.goto('/settings?setup=1');
  const code = await passCodeQuiz(page, lang);
  await expect(page.getByTestId('recovery-code')).toHaveCount(0);
  await page.goto(backTo);
  return code;
}

/** The one-screen removalist setup: business name, phone, then Start. */
export async function fillRemovalistSetup(page: Page, lang: 'en' | 'bn' = 'en', opts: { country?: 'AU' | 'BD'; unit?: 'm3' | 'ft3' } = {}) {
  await page.locator('input[autocomplete=organization]').fill('Fast Movers');
  await page.locator('input[type=tel]').fill('0400 111 222');
  if (opts.country) await page.getByRole('button', { name: opts.country === 'AU' ? /Australia|অস্ট্রেলিয়া/ : /Bangladesh|বাংলাদেশ/ }).click();
  if (opts.unit) await page.getByRole('button', { name: opts.unit === 'ft3' ? /ft³/ : /m³/ }).first().click();
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: lang === 'bn' ? /কাজ/ : 'Jobs' })).toBeVisible({ timeout: 15_000 });
}

/** Adds trucks in Settings (they are no longer part of setup). Sizes in the business's unit. */
export async function addTrucks(page: Page, sizes: number[], backTo: string) {
  await page.goto('/trucks');
  for (const [i, s] of sizes.entries()) {
    await page.getByLabel('Truck name').last().fill(`Truck ${i + 1}`);
    await page.getByLabel(/Capacity/).last().fill(String(s));
    await page.getByRole('button', { name: 'Add truck' }).click();
    await expect(page.getByRole('list', { name: 'Trucks' }).getByRole('listitem')).toHaveCount(i + 1);
  }
  await page.goto(backTo);
}
