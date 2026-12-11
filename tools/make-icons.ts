// Makes the app icons in public/icons from the logo files in brand/. Run after changing the logo:
//   npx tsx tools/make-icons.ts
// If an icon's picture changes, rename the files too (here, vite.config.ts and index.html): Chrome only refreshes an
// installed app's icon when its address changes.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const app = readFileSync('brand/baksho-app-icon.svg', 'utf8');
const glyph = /<path[\s\S]*(?=<\/g>)/.exec(app)?.[0];
if (!glyph) throw new Error('brand/baksho-app-icon.svg: mark not found');

/** The mark on an edge-to-edge square, for systems that cut their own icon shape. */
const square = (scale: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="1024" height="1024"><rect width="120" height="120" fill="#0F4C5C"/><g transform="translate(60 60) scale(${scale}) translate(-60 -60)">${glyph}</g></svg>\n`;
writeFileSync('brand/baksho-icon-maskable.svg', square(0.66)); // the whole mark stays in Android's safe circle (80%)
writeFileSync('brand/baksho-apple-touch.svg', square(0.72));

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/baksho.svg', app);
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [source, name, size] of [
  ['baksho-app-icon', 'baksho-192', 192],
  ['baksho-app-icon', 'baksho-512', 512],
  ['baksho-app-icon', 'baksho-favicon-32', 32],
  ['baksho-icon-maskable', 'baksho-maskable-192', 192],
  ['baksho-icon-maskable', 'baksho-maskable-512', 512],
  ['baksho-apple-touch', 'baksho-apple-touch-180', 180],
] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${readFileSync(`brand/${source}.svg`, 'utf8')}`);
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true });
}
await browser.close();
console.log('icons written');
