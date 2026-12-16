// Frame times of the home page talk, scene by scene, with the real animation loop running.
//
//   node scripts/talk-perf.mjs [--mobile] [--url http://localhost:4321/]
//
// Scrolls to the middle of each part, waits for its transition, then records two seconds
// of requestAnimationFrame intervals. Prints the median and 95th percentile per part, the
// pixel ratio the page settled on, and any console errors. Uses Chrome for Testing with
// Metal, so numbers are for this Mac's GPU, not a phone's; --mobile only changes the window.
import { chromium } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const mobile = !!arg('mobile', false);
const url = arg('url', 'http://localhost:4321/');
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const dir = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop() : null;
const exe = process.env.CHROME || (dir && join(cache, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'));
const browser = await chromium.launch({ executablePath: exe, headless: !process.env.HEADED, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: mobile ? 3 : 2 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => document.documentElement.classList.contains('is-ready'), null, { timeout: 30000 });
await page.waitForTimeout(6000);
const ids = await page.evaluate(() => [...document.querySelectorAll('.sc[data-scene]')].map((s) => s.id));
const rows = [];
for (const id of ids) {
  await page.evaluate((id) => { const s = document.getElementById(id); scrollTo(0, s.offsetTop + Math.min(s.offsetHeight * 0.3, innerHeight * 0.6)); }, id);
  await page.waitForTimeout(2200);
  const r = await page.evaluate(() => new Promise((done) => {
    const t = []; let last = performance.now(); const end = last + 2000;
    const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else done(t); };
    requestAnimationFrame(f);
  }));
  r.sort((a, b) => a - b);
  const q = (p) => r[Math.min(r.length - 1, Math.floor(r.length * p))].toFixed(1);
  rows.push(`${id.padEnd(11)} median ${q(0.5).padStart(5)} ms   p95 ${q(0.95).padStart(5)} ms   frames ${r.length}`);
}
const pr = await page.evaluate(() => { const c = document.querySelector('[data-gl]'); return (c.width / c.clientWidth).toFixed(2); });
console.log(`${mobile ? 'phone 390x844 @3x' : 'desktop 1440x900 @2x'}  canvas pixel ratio settled at ${pr}`);
rows.forEach((r) => console.log(r));
console.log('errors:', errs.length); errs.slice(0, 10).forEach((e) => console.log('  ', e));
await browser.close();
