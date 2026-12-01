// Removalist Phase 7: restoring a backup with many photos (streamed: the file is read 1 MB at a time and each photo
// is written as soon as it arrives). A Home list is used because it is the quickest way to put 10 photos in.
import { test, expect, type Page } from '@playwright/test';
import { statSync } from 'node:fs';
import { needsPersistentStorage } from './env';

async function newHome(page: Page): Promise<string> {
  page.on('dialog', (d) => { void d.accept().catch(() => {}); });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('boxtap.installGuideSnoozedAt', String(Date.now())));
  await page.getByRole('button', { name: 'New to BoxTap' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  const words = (await page.getByTestId('recovery-code').getByRole('listitem').allInnerTexts()).map((x) => x.replace(/^\d+\.\s*/, '').trim());
  await page.getByRole('button', { name: "I've written it down" }).click();
  for (const label of await page.locator('label span').allInnerTexts()) {
    const n = Number(/Word (\d+)/.exec(label)?.[1]);
    await page.getByLabel(label, { exact: true }).fill(words[n - 1]!);
  }
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('heading', { name: 'My move' })).toBeVisible({ timeout: 15_000 });
  return words.join(' ');
}

/** A big, noisy photo (it doesn't shrink much), different for each box. */
async function noisyJpeg(page: Page, seed: number): Promise<Buffer> {
  const bytes = await page.evaluate(async (s) => {
    const c = document.createElement('canvas'); c.width = 1400; c.height = 1000;
    const g = c.getContext('2d')!;
    let x = (s * 2654435761) >>> 0;
    const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) & 255; };
    for (let py = 0; py < 1000; py += 5) for (let px = 0; px < 1400; px += 5) { g.fillStyle = `rgb(${rnd()},${rnd()},${rnd()})`; g.fillRect(px, py, 5, 5); }
    const b: Blob = await new Promise((r) => c.toBlob((y) => r(y!), 'image/jpeg', 0.9));
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  }, seed);
  return Buffer.from(bytes);
}

const photoFiles = (page: Page) => page.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('boxtap-photos', { create: true });
  const names: string[] = [];
  for await (const name of (d as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
  return names.length;
});

test('a backup with 10 photos restores on a fresh browser with every photo and thumbnail', async ({ page, browser, browserName }) => {
  needsPersistentStorage(browserName);
  test.setTimeout(240_000);
  await page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const code = await newHome(page);
  for (let i = 1; i <= 10; i++) {
    await page.getByRole('button', { name: 'Add box' }).click();
    await page.getByLabel('Add photo', { exact: true }).setInputFiles({ name: `p${i}.jpg`, mimeType: 'image/jpeg', buffer: await noisyJpeg(page, i) });
    await expect(page.getByRole('list', { name: 'photos' }).locator('img')).toHaveCount(1, { timeout: 15_000 });
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'My move' })).toBeVisible();
  }
  expect(await photoFiles(page)).toBe(20); // 10 photos + 10 thumbnails
  await page.getByRole('button', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Back up now' }).click();
  const file = (await (await download).path())!;
  expect(statSync(file).size).toBeGreaterThan(2 * 1024 * 1024); // several 1 MB chunks

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto('/');
  await p2.getByRole('button', { name: 'Restore from a backup file' }).click();
  await p2.getByLabel('Choose backup file').setInputFiles(file);
  await p2.getByLabel('12-word recovery code').fill(code);
  await p2.getByRole('button', { name: 'Restore' }).click();
  await expect(p2.getByRole('heading', { name: 'My move' })).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => photoFiles(p2), { timeout: 30_000 }).toBe(20);
  // Boxes show their photo again.
  for (const n of [1, 5, 10]) {
    await p2.getByRole('list', { name: 'boxes' }).getByRole('button', { name: `Box ${n} 0 items`, exact: true }).click();
    await expect(p2.getByRole('heading', { name: `Box ${n}` })).toBeVisible();
    await expect(p2.getByRole('list', { name: 'photos' }).locator('img')).toHaveCount(1, { timeout: 15_000 });
    await p2.getByRole('button', { name: 'Back' }).click();
  }
  await other.close();
});
