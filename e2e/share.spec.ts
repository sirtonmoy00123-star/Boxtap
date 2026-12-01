// Removalist Phase 6: report PDFs, sharing (and its download fallback), the job CSV, crew mode with its PIN,
// and the business logo (shown on reports only with the Pro preview build).
import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { pdfImageCount, pdfPagesText } from '../src/core/pdf/pdfText';

const PRO = process.env.PRO_E2E === '1';

async function passRecoveryCode(page: Page, lang: 'en' | 'bn') {
  const items = await page.getByTestId('recovery-code').getByRole('listitem').allInnerTexts();
  const words = items.map((x) => x.replace(/^[\d০-৯]+\.\s*/, '').trim());
  if (lang === 'en') await page.getByRole('button', { name: "I've written it down" }).click();
  else await page.locator('button').filter({ hasNotText: /প্রিন্ট|Print/ }).last().click();
  for (const label of await page.locator('label span').allInnerTexts()) {
    const digits = (/[\d০-৯]+/.exec(label)?.[0] ?? '').replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
    await page.getByLabel(label, { exact: true }).fill(words[Number(digits) - 1]!);
  }
  await page.locator('form button[type=submit]').click();
}

async function setup(page: Page, lang: 'en' | 'bn' = 'en') {
  page.on('dialog', (d) => { void d.accept().catch(() => {}); });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('boxtap.installGuideSnoozedAt', String(Date.now())));
  if (lang === 'bn') await page.getByRole('button', { name: 'বাংলা' }).click();
  await page.getByRole('button', { name: lang === 'bn' ? /BoxTap-এ নতুন|নতুন/ : 'New to BoxTap' }).first().click();
  await page.getByRole('button', { name: lang === 'bn' ? /রিমুভালিস্ট/ : /Removalist business/ }).click();
  await page.getByRole('button', { name: lang === 'bn' ? /শুরু/ : 'Start' }).first().click();
  await page.locator('input').nth(0).fill('Fast Movers');
  await page.locator('input[type=tel]').fill('0400 111 222');
  await page.locator('form button[type=submit]').click();
  await page.getByRole('button', { name: lang === 'bn' ? 'পরবর্তী' : 'Next' }).click();
  await page.getByRole('button', { name: lang === 'bn' ? 'বুঝেছি' : 'I understand' }).click();
  await passRecoveryCode(page, lang);
  await page.getByRole('button', { name: lang === 'bn' ? 'বাদ দিন, ট্রাক নেই' : 'Skip, no trucks' }).click();
}

async function newJobWithBoxes(page: Page, n: number) {
  await page.getByRole('button', { name: 'New job' }).first().click();
  await page.getByLabel('Customer name').fill('Ayesha Khan');
  await page.getByLabel('Crew leader').fill('Sam Lee');
  await page.getByRole('button', { name: 'Save job' }).click();
  await expect(page.getByRole('heading', { name: /^J-\d{4} · / })).toBeVisible();
  for (let i = 0; i < n; i++) {
    await page.getByRole('button', { name: '+ Box' }).click();
    await expect(page.getByTestId('box-context')).toBeVisible();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: /^J-\d{4} · / })).toBeVisible();
  }
}

async function drawSignature(page: Page) {
  const pad = page.getByTestId('signature-pad');
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + 20 + i * 15, box.y + box.height / 2 + (i % 2 ? -15 : 15));
  await page.mouse.up();
}

/** Clicks a share row and returns the downloaded file's bytes and name. */
async function download(page: Page, row: string | RegExp) {
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: row }).click();
  const d = await dl;
  return { name: d.suggestedFilename(), bytes: new Uint8Array(readFileSync((await d.path())!)) };
}
const pdfText = async (bytes: Uint8Array) => (await pdfPagesText(bytes)).flat().join('\n');
const noFileShare = (page: Page) => page.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });

test('pickup and delivery PDFs download; the delivery PDF shows the change; Send to customer now', async ({ page }) => {
  test.setTimeout(90_000);
  await noFileShare(page);
  await setup(page);
  await newJobWithBoxes(page, 2);

  await page.getByRole('button', { name: /^Pickup condition/ }).click();
  await page.getByRole('button', { name: 'Start: first piece not recorded' }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByRole('button', { name: 'Next piece' }).click();
  await page.getByRole('button', { name: 'Scratched' }).click();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByRole('button', { name: 'Sign off Pickup' }).click();
  await expect(page.getByTestId('disclaimer')).toBeVisible();
  await drawSignature(page);
  await page.getByRole('button', { name: 'Next: crew leader' }).click();
  await expect(page.getByLabel('Name (Crew leader)')).toHaveValue('Sam Lee');
  await drawSignature(page);
  await page.getByRole('button', { name: 'Sign and lock' }).click();
  await expect(page.getByTestId('stage-locked')).toBeVisible();

  // Offered straight after the sign-off. No file sharing here, so it downloads and says so.
  const sent = await download(page, 'Send to customer now');
  expect(sent.name).toMatch(/^BoxTap-J-\d{4}-condition-pickup\.pdf$/);
  await expect(page.getByRole('status').filter({ hasText: 'Saved — attach it in WhatsApp or email' })).toBeVisible();
  const pickup = await pdfText(sent.bytes);
  expect(pickup).toContain('Condition report · Pickup');
  expect(pickup).toContain('Scratched');
  expect(pickup).toContain('Customer');
  expect(pickup).toMatch(/Report hash: [0-9a-f]{12}\.\.\.[0-9a-f]{4}/);
  expect(pickup).toContain('It is not legal advice.');
  expect(pickup).toMatch(/Page 1 of \d/);

  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: /^Delivery condition/ }).click();
  await page.getByRole('button', { name: 'Start: first piece not recorded' }).click();
  await page.getByRole('button', { name: 'Dented' }).click();
  await page.getByRole('button', { name: 'Next piece' }).click();
  await page.getByRole('button', { name: 'Scratched' }).click();
  await page.getByRole('button', { name: 'Back to the list' }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  const delivery = await download(page, 'Condition report · Delivery (PDF)');
  const text = await pdfText(delivery.bytes);
  expect(text.indexOf('Changes since pickup')).toBeLessThan(text.indexOf('Box 2'));
  expect(text).toContain('Box 1: OK at pickup -> Dented at delivery');
  expect(text).not.toContain('Box 2: ');
  expect(text).toContain('Not signed yet.');

  for (const [row, part] of [['Box list (PDF)', 'box-list'], ['Load and unload summary (PDF)', 'load-unload'], ['Volume summary (PDF)', 'volume']] as const) {
    const f = await download(page, row);
    expect(f.name).toMatch(new RegExp(`-${part}\\.pdf$`));
    expect(Buffer.from(f.bytes.slice(0, 5)).toString()).toBe('%PDF-');
  }
  const csv = await download(page, 'Job spreadsheet (CSV)');
  expect(csv.name).toMatch(/^BoxTap-J-\d{4}\.csv$/);
  expect(new TextDecoder().decode(csv.bytes)).toContain('job,customer,kind,number');
});

test('sharing uses the share sheet with the file and a short message when the phone can share files', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __shared: { names: string[]; text: string }[] };
    w.__shared = [];
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async (d: { files: File[]; text: string }) => { w.__shared.push({ names: d.files.map((f) => f.name), text: d.text }); } });
  });
  await setup(page);
  await newJobWithBoxes(page, 1);
  await page.getByRole('button', { name: 'Job spreadsheet (CSV)' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1);
  const shared = await page.evaluate(() => (window as unknown as { __shared: { names: string[]; text: string }[] }).__shared[0]!);
  expect(shared.names[0]).toMatch(/^BoxTap-J-\d{4}\.csv$/);
  expect(shared.text).toMatch(/^J-\d{4} · Job spreadsheet \(CSV\) from Fast Movers$/);
});

test('PDFs generate with the Bangla UI (Bangla lines drawn as pictures)', async ({ page }) => {
  test.setTimeout(60_000);
  await noFileShare(page);
  await setup(page, 'bn');
  await expect(page.getByRole('heading', { name: 'কাজ' })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'নতুন কাজ' }).first().click();
  await page.getByLabel('গ্রাহকের নাম').fill('আয়েশা খান');
  await page.getByRole('button', { name: 'কাজ সংরক্ষণ করুন' }).click();
  await page.getByRole('button', { name: '+ বাক্স' }).click();
  await expect(page.getByTestId('box-context')).toBeVisible();
  await page.getByRole('button', { name: 'পেছনে', exact: true }).click();
  for (const row of ['বাক্সের তালিকা (PDF)', 'অবস্থার রিপোর্ট · মাল তোলা (PDF)']) {
    const f = await download(page, row);
    expect(Buffer.from(f.bytes.slice(0, 5)).toString()).toBe('%PDF-');
    expect(await pdfImageCount(f.bytes)).toBeGreaterThan(3);
    await expect(page.getByRole('status').filter({ hasText: 'সংরক্ষিত — হোয়াটসঅ্যাপ বা ইমেইলে সংযুক্ত করুন' })).toBeVisible();
  }
});

test('crew mode: big buttons only, deleting is out of reach, the PIN is needed to leave, and it survives a reload', async ({ page, browserName }) => {
  test.setTimeout(60_000);
  await setup(page);
  await newJobWithBoxes(page, 1);
  const jobUrl = new URL(page.url()).pathname;
  await page.getByRole('button', { name: 'Turn on crew mode' }).click();
  // First time: set a PIN.
  await page.getByLabel('New 4-digit PIN').fill('1234');
  await page.getByLabel('Type the PIN again').fill('1243');
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByRole('alert')).toHaveText('The two PINs are different.');
  await page.getByLabel('Type the PIN again').fill('1234');
  await page.getByRole('button', { name: 'Save PIN' }).click();

  await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible();
  const actions = page.getByTestId('crew-actions');
  for (const name of ['Load', 'Unload', 'Condition · Pickup', 'Sign · Pickup', 'Call office']) {
    const el = actions.getByRole(name === 'Call office' ? 'link' : 'button', { name, exact: true });
    await expect(el).toBeVisible();
    expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(56);
  }
  await expect(actions.getByRole('link', { name: 'Call office' })).toHaveAttribute('href', 'tel:0400111222');
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Move job to Bin' })).toHaveCount(0);

  // The job screen, Settings and the Bin all show the crew screen instead.
  const go = (path: string) => page.evaluate((p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path);
  for (const path of [jobUrl, '/settings', '/bin']) {
    await go(path);
    await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Move job to Bin|Erase all data|Delete/ })).toHaveCount(0);
  }
  // The crew's own work still opens.
  await actions.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Loading · J-\d{4}$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible();

  // One tap to Bangla and back.
  await page.getByRole('button', { name: /^বাংলা/ }).click();
  await expect(page.getByTestId('crew-actions').getByRole('button', { name: 'মাল তোলা', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^English/ }).click();
  await expect(page.getByTestId('crew-actions').getByRole('button', { name: 'Load', exact: true })).toBeVisible();

  if (!(browserName === 'webkit' && process.platform === 'win32')) {
    await page.reload();
    await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible({ timeout: 15_000 });
  }

  await page.getByRole('button', { name: 'Leave crew mode' }).click();
  await page.getByLabel('Crew PIN', { exact: true }).fill('9999');
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Wrong PIN.');
  await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible();
  await page.getByLabel('Crew PIN', { exact: true }).fill('1234');
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^J-\d{4} · / })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Move job to Bin' })).toBeVisible();
});

test('accessibility: the crew screen has no axe violations', async ({ page }) => {
  await setup(page);
  await newJobWithBoxes(page, 1);
  await page.getByRole('button', { name: 'Turn on crew mode' }).click();
  await page.getByLabel('New 4-digit PIN').fill('1234');
  await page.getByLabel('Type the PIN again').fill('1234');
  await page.getByRole('button', { name: 'Save PIN' }).click();
  await expect(page.getByRole('heading', { name: /^Crew · J-\d{4}$/ })).toBeVisible();
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target.join(' ')).join(', '))).toEqual([]);
});

/** A small PNG made in the page, as a picked image file. */
async function logoFile(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 240; c.height = 80;
    const g = c.getContext('2d')!; g.fillStyle = '#c33'; g.fillRect(0, 0, 240, 80); g.fillStyle = '#fff'; g.fillRect(20, 20, 60, 40);
    const b: Blob = await new Promise((r) => c.toBlob((x) => r(x!), 'image/png'));
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  });
  return Buffer.from(bytes);
}

async function addLogoAndOpenJob(page: Page) {
  await noFileShare(page);
  await setup(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Business details' }).click();
  await expect(page.getByText('No logo yet.')).toBeVisible();
  await page.getByLabel('Add logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await logoFile(page) });
  await expect(page.getByTestId('logo-preview')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible();
  const plan = await page.getByTestId('logo-plan').innerText();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Jobs' }).click();
  await newJobWithBoxes(page, 1);
  return plan;
}

test('the logo can be added, but reports show it only with Pro (Free shows the business name)', async ({ page }) => {
  test.skip(PRO, 'this build has paid plans unlocked');
  test.setTimeout(60_000);
  const plan = await addLogoAndOpenJob(page);
  expect(plan).toBe('With Removalist Pro, your logo shows on labels and reports. On Free, they show the business name.');
  const f = await download(page, 'Box list (PDF)');
  expect(await pdfImageCount(f.bytes)).toBe(0);
  expect((await pdfPagesText(f.bytes))[0]).toContain('Fast Movers');
});

test('Pro preview: the logo shows on reports instead of the business name', async ({ page }) => {
  test.skip(!PRO, 'needs a VITE_PREVIEW_PAID_PLANS=1 build');
  test.setTimeout(60_000);
  const plan = await addLogoAndOpenJob(page);
  expect(plan).toBe('Shown on labels and reports.');
  const f = await download(page, 'Box list (PDF)');
  expect(await pdfImageCount(f.bytes)).toBe(1);
  expect((await pdfPagesText(f.bytes))[0]).not.toContain('Fast Movers');
});
