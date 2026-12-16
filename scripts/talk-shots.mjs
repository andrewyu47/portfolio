// Screenshot every beat of the home page talk, with the clock stepped, not timed.
//
//   node scripts/talk-shots.mjs --out <dir> [--scenes opener,dojo] [--beats 0,2] [--w 1440 --h 900]
//                               [--mobile] [--day] [--secs 6] [--url http://localhost:4321/]
//
// Opens the page with ?render=1 (no animation loop), then for each beat asks the page to
// run `secs` seconds of its clock (window.__talk.shot) and captures the window. Prints
// console errors and how long each scene took to build. Needs a GPU-backed Chrome: it uses
// Playwright's Chrome for Testing with Metal.
import { chromium } from '@playwright/test';
import { mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true; };
const out = arg('out', '/tmp/talk-shots');
const only = arg('scenes', '') ? String(arg('scenes')).split(',') : [];
const beatsOnly = arg('beats', '') ? String(arg('beats')).split(',').map(Number) : null;
const mobile = !!arg('mobile', false);
const W = +arg('w', mobile ? 390 : 1440), H = +arg('h', mobile ? 844 : 900);
const secs = arg('secs', null);
const url = arg('url', 'http://localhost:4321/');
mkdirSync(out, { recursive: true });

// The newest cached Chrome for Testing that Playwright downloaded.
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const dir = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().pop() : null;
const exe = process.env.CHROME || (dir && join(cache, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'));

const browser = await chromium.launch({ executablePath: exe, headless: !process.env.HEADED, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: 'dark' });
if (arg('day', false)) await ctx.addInitScript(() => { try { localStorage.setItem('mode', 'light'); } catch {} });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(url + (url.includes('?') ? '&' : '?') + 'render=1', { waitUntil: 'load' });
await page.waitForFunction('window.ready === true', null, { timeout: 90000 }).catch((e) => errs.push('never ready: ' + e.message));
const gpu = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const d = c && c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
console.log('GPU:', gpu, ` ${W}x${H}${mobile ? ' mobile' : ''}${arg('day', false) ? ' day' : ''}`);
const built = await page.evaluate(() => window.__talk.build());
console.log('build ms:', built.map((b) => `${b.id} ${b.ms}`).join(', '));
const tl = await page.evaluate(() => window.__talk.timeline());
for (const s of tl) {
  if (only.length && !only.includes(s.id)) continue;
  for (let b = 0; b < s.beats.length; b++) {
    if (beatsOnly && !beatsOnly.includes(b)) continue;
    // --times 0.5,2,4 shoots one beat at several moments of its clock (file names get -t<sec>).
    const times = arg('times', '') ? String(arg('times')).split(',').map(Number) : [secs != null ? +secs : Math.min(s.beats[b], 8)];
    for (const sec of times) {
      const t0 = Date.now();
      try { await page.evaluate(([id, b, sec]) => window.__talk.shot(id, b, sec), [s.id, b, sec]); } catch (e) { errs.push(`${s.id}-${b}: ${e.message}`); }
      await page.waitForTimeout(60);
      const name = times.length > 1 ? `${s.id}-${b}-t${sec}` : `${s.id}-${b}`;
      await page.screenshot({ path: join(out, name + '.jpg'), type: 'jpeg', quality: 78 });
      process.stdout.write(`${name} ${Date.now() - t0}ms  `);
    }
  }
}
console.log('\nerrors:', errs.length);
errs.slice(0, 40).forEach((e) => console.log('  ', e));
await browser.close();
