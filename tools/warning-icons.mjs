// Pre-renders the "picture is out of date" warnings, one per reason. The Kindle can't render
// fonts nicely itself, so dash.sh draws the matching PNG over the page title in the header.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import sharp from 'sharp';

const W = 236, H = 44;
export const REASONS = {
  'no-wifi': 'No Wi-Fi',
  'key-expired': 'GitHub key expired',
  'github-down': 'GitHub not responding',
  'not-ready': 'Picture not ready',
  'download-failed': 'Download failed',
};

const fontDir = join(dirname(createRequire(import.meta.url).resolve('@fontsource/noto-sans/package.json')), 'files');
const font = (weight) => `@font-face{font-family:'Noto Sans';font-weight:${weight};src:url(data:font/woff2;base64,${
  readFileSync(join(fontDir, `noto-sans-latin-${weight}-normal.woff2`)).toString('base64')}) format('woff2');}`;

const html = (reason) => `<!doctype html><style>${font(400)}${font(700)}
html,body{margin:0;background:#000}
div{box-sizing:border-box;width:${W}px;height:${H}px;background:#fff;border-radius:6px;display:flex;align-items:center;gap:8px;padding:0 8px;font-family:'Noto Sans';line-height:1.2;white-space:nowrap}
b{display:block;font-size:15.5px}span{font-size:12px}
</style><div><svg style="flex:none" width="28" height="26" viewBox="0 0 28 26"><path d="M14 2 26 24H2Z" stroke="#000" stroke-width="3" stroke-linejoin="round"/><path d="M14 9v7" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="20.5" r="1.7" fill="#fff"/></svg>
<p style="margin:0"><b>${reason}</b><span>This picture is out of date</span></p></div>`;

const out = fileURLToPath(new URL('../kindle/weatherdash/warnings/', import.meta.url));
mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  for (const [name, text] of Object.entries(REASONS)) {
    await page.setContent(html(text), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await sharp(await page.screenshot({ type: 'png' })).grayscale().toColourspace('b-w')
      .png({ compressionLevel: 9 }).toFile(join(out, `${name}.png`));
  }
} finally {
  await browser.close();
}
console.log(`Rendered ${Object.keys(REASONS).length} warnings`);
