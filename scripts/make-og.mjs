// Renders the social card, public/og.png (1200 x 630).
//
//   node scripts/make-og.mjs
//
// The card is a small HTML page in the site's one visual system: warm paper, Literata,
// amber ink, and the dotted path that runs down the home page and ends in the lamplight dot.
// The words are the home page's own: the name and the opening line, read from
// src/content/story.md, so the card cannot drift from the page. Fonts are read from
// node_modules/@fontsource-variable/ and inlined, so the render needs no server.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const story = fs.readFileSync(path.join(root, 'src/content/story.md'), 'utf8');
const opening = story.split(/^## /m).find((s) => s.startsWith('Opening'));
const lines = opening.split('\n').slice(1).map((l) => l.trim()).filter((l) => l && l !== '---');
const [, line] = lines; // "Hi, I'm Andrew." then the line this card carries.

const font = (pkg, file) =>
  `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'node_modules/@fontsource-variable', pkg, 'files', file)).toString('base64')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Same values as src/styles/story.css.
const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Literata'; src: url(${font('literata', 'literata-latin-standard-normal.woff2')}) format('woff2'); font-weight: 200 900; }
@font-face { font-family: 'Literata'; font-style: italic; src: url(${font('literata', 'literata-latin-standard-italic.woff2')}) format('woff2'); font-weight: 200 900; }
:root { --paper:#eee8dc; --ink:#221e2b; --amber:#e7a33e; --amber-ink:#8a4f0f; }
* { box-sizing: border-box; margin: 0; }
html, body { width: 1200px; height: 630px; }
body { background: var(--paper); color: var(--ink); position: relative; overflow: hidden; padding: 84px 96px; font-family: 'Literata', Georgia, serif; }
.name { font-weight: 300; font-style: italic; font-size: 132px; line-height: 0.95; letter-spacing: -0.035em; color: var(--amber-ink); }
.line { margin-top: 48px; max-width: 780px; text-wrap: balance; font-weight: 340; font-size: 44px; line-height: 1.22; letter-spacing: -0.01em; }
svg { position: absolute; inset: 0; }
path { fill: none; stroke: var(--amber-ink); stroke-width: 2; stroke-dasharray: 6 9; stroke-linecap: round; }
.dot { position: absolute; left: 1004px; top: 452px; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: var(--amber); box-shadow: 0 0 0 2.5px var(--amber-ink); }
</style></head>
<body>
  <svg width="1200" height="630" viewBox="0 0 1200 630"><path d="M1004 0 C 1110 120, 900 250, 1004 330 S 1004 420, 1004 452" /></svg>
  <span class="dot"></span>
  <p class="name">Andrew Yu</p>
  <p class="line">${esc(line)}</p>
</body></html>`;

const out = path.join(root, 'public/og.png');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: out, type: 'png' });
  console.log(`wrote ${path.relative(root, out)}`);
} finally {
  await browser.close();
}
