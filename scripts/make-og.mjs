// Renders the social card, public/og.png (1200 x 630), from the talk itself: the opener's
// last frame, where the slide stands in the dusk landscape and hello has risen.
//
//   node scripts/make-og.mjs [--url http://localhost:4321/]
//
// Needs the dev server (or any server for the site) and a GPU-backed Chrome: it uses
// Playwright's Chrome for Testing with Metal, like scripts/talk-shots.mjs. The masthead and
// the page number are hidden for the card. The words are the page's own (story.md).
import { chromium } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--url');
const url = i > 0 ? process.argv[i + 1] : 'http://localhost:4321/';
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const dir = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop() : null;
const exe = process.env.CHROME || (dir && join(cache, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'));
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(url + '?render=1', { waitUntil: 'load' });
await page.waitForFunction('window.ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '.mast,.hud,.cue{display:none!important}' });
await page.evaluate(() => window.__talk.shot('opener', 0, 8.5));
await page.waitForTimeout(300);
await page.screenshot({ path: join(root, 'public/og.png'), type: 'png' });
await browser.close();
console.log('wrote public/og.png');
