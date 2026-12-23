// Shared page shell: fonts, base styles, header, and the sight-word components every page uses.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pic } from './art.js';

const require = createRequire(import.meta.url);
const fontFace = (pkg, file, family, weight) => {
  const dir = join(dirname(require.resolve(`@fontsource/${pkg}/package.json`)), 'files');
  const b64 = readFileSync(join(dir, file)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
};
// Embedded so renders never depend on the network or the OS font set.
// Andika is designed for early readers (single-storey "a" and "g").
const FONTS = [
  ...[400, 600, 700].map((w) => fontFace('noto-sans', `noto-sans-latin-${w}-normal.woff2`, 'Noto Sans', w)),
  ...[400, 700].map((w) => fontFace('andika', `andika-latin-${w}-normal.woff2`, 'Andika', w)),
  fontFace('noto-sans-devanagari', 'noto-sans-devanagari-devanagari-600-normal.woff2', 'Deva', 600),
].join('\n');

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const BASE = (cfg) => `
${FONTS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${cfg.width}px;height:${cfg.height}px;overflow:hidden}
body{font-family:'Noto Sans',sans-serif;background:#fff;color:#000;padding:14px 22px 18px;display:flex;flex-direction:column}
body.dark{background:#000;color:#fff}
.kid{font-family:'Andika',sans-serif}
.deva{font-family:'Deva',sans-serif;font-weight:600}
.muted{color:#444}.dark .muted{color:#bbb}
.cap{font-size:12px;letter-spacing:.6px;text-transform:uppercase;color:#444}.dark .cap{color:#bbb}
.rule{border-top:1.5px solid currentColor}.thin{border-top:1px solid #777}
.box{border:2px solid currentColor;border-radius:16px}
.soft{border:1.5px solid #888;border-radius:14px}
.row{display:flex;align-items:center}
.sm{font-size:13px}
/* Header: a solid black bar across the top. The right 104px stay blank - the Kindle draws its
   (white-on-black) battery badge there. */
header{display:grid;grid-template-columns:1fr auto 104px;align-items:center;height:58px;margin:-14px -22px 0;padding:6px 22px 0;background:#000;color:#fff}
header .l{font-size:18px;font-weight:700}header .c{font-size:13px;line-height:1.35;color:#ccc;text-align:right}header .c b{font-weight:600;color:#fff}
.dark header{border-bottom:1px solid #555}
/* Grey card: groups a section without hard lines. */
.panel{background:#ececec;border-radius:16px}.dark .panel{background:#1d1d1d}
/* Sight word card */
.wcard{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:18px;background:#000;color:#fff}
.wcard .cap{color:#ccc}
.dark .wcard{background:#fff;color:#000}.dark .wcard .cap{color:#444}
.wcard .w{font-family:'Andika',sans-serif;font-weight:700;line-height:1.05}
.sent{font-family:'Andika',sans-serif;line-height:1.25;text-wrap:balance}
.sent b{font-weight:700;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{font-family:'Andika',sans-serif;font-size:22px;padding:1px 12px 3px;border:1.5px solid #555;border-radius:10px}
.dark .chip{border-color:#aaa}
`;

/* Menu card at the bottom of every page: today's and tomorrow's meals, one short line each. */
const MENU_CSS = `
.menu{margin-top:auto;padding:10px 16px 12px;display:grid;grid-template-columns:1fr 1fr;gap:18px}
.mh{font-size:13px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;padding-bottom:4px;border-bottom:1px solid #aaa}
.dark .mh{border-color:#555}
.mh span{font-weight:400;color:#444;letter-spacing:0;text-transform:none;margin-left:5px}.dark .mh span{color:#bbb}
.mi{display:flex;align-items:center;gap:7px;margin-top:7px;font-size:15px;white-space:nowrap}
.mi svg{flex:none}
.ml{width:42px;flex:none;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;color:#444}.dark .ml{color:#bbb}
.mt{overflow:hidden;text-overflow:ellipsis}
.mnone{font-size:14px;color:#555;margin-top:8px}.dark .mnone{color:#aaa}
`;

const MEAL_ICON = { Lunch: 'bowl', Dinner: 'plate', Mild: 'plate' };

const menuColumn = (title, m) => `<div style="min-width:0">
  <div class="mh">${title}<span>${esc(m.date)}</span></div>
  ${m.items.length
    ? m.items.map((i) => `<div class="mi">${pic(MEAL_ICON[i.label] ?? 'plate', 17, 1.7)}<span class="ml">${esc(i.label)}</span><span class="mt">${esc(i.text)}</span></div>`).join('')
    : '<div class="mnone">No menu yet</div>'}
</div>`;

export const menuBand = (menu) =>
  `<section class="menu panel">${menuColumn('Today', menu.today)}${menuColumn('Tomorrow', menu.tomorrow)}</section>`;

export const page = (cfg, { body, css = '', dark = false }) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${BASE(cfg)}${MENU_CSS}${css}</style></head><body class="${dark ? 'dark' : ''}">${body}</body></html>`;

// Two lines beside the title: `info`, then when the picture was drawn and when the next one is due.
// The Kindle draws the battery badge on the right, and any warning over the title (8-244 px).
export const header = (left, info, ctx) =>
  `<header><div class="l">${left}</div><div class="c"><b>${info}</b><br>Updated ${ctx.w.updated} · Next update ${ctx.next}</div><div></div></header>`;

// Font size that keeps a word inside a card of the given width.
export const wordSize = (word, scale = 1) =>
  Math.round(({ 1: 112, 2: 108, 3: 100, 4: 86, 5: 72, 6: 60 }[word.length] ?? 54) * scale);

export const sentenceHtml = (sw) => esc(sw.sentence).replace(/\{(.+?)\}/, '<b>$1</b>');

export function wordCard(sw, { width = 244, height = 172, label = sw.label ?? 'Word of the day', scale = 1 } = {}) {
  return `<div class="wcard" style="width:${width}px;height:${height}px">
    <div class="cap">${label}</div>
    <div class="w" style="font-size:${wordSize(sw.word, scale)}px">${esc(sw.word)}</div>
  </div>`;
}

export const chips = (words) => `<div class="chips">${words.map((w) => `<span class="chip">${esc(w)}</span>`).join('')}</div>`;

// Full sight-word block: card + sentence + practice chips.
export function wordSection(sw, opts = {}) {
  const review = sw.review.length
    ? `<div class="cap">Practice</div>${chips(sw.review)}`
    : `<div class="cap">Your first word!</div>`;
  return `<section class="words row" style="gap:22px;padding:${opts.pad ?? '24px 0 26px'}">
    ${wordCard(sw, opts)}
    <div style="flex:1;display:flex;flex-direction:column;gap:8px">
      <div class="sent" style="font-size:${opts.sentence ?? 30}px">${sentenceHtml(sw)}</div>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px">${review}</div>
    </div>
  </section>`;
}
