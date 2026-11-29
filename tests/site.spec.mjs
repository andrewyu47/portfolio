// Browser checks for every page, on a desktop and on a phone:
//   - answers 200, loads without console errors or failed requests
//   - has a title, a description, and exactly one h1
//   - does not scroll sideways
//   - has no serious accessibility violations (axe), with a light and a dark system setting,
//     and in every color theme (src/lib/palettes.ts) in its light and its dark mode
//   - stays complete and still with reduced motion
// Then, for the home page: the story is all there and in order, the loader always
// finishes, the page is whole without WebGL, and the color control works and is remembered. The old pages redirect to their places
// on the home page, and unlisted pages stay unlisted.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exists = (rel) => fs.existsSync(path.join(root, rel));

// Unlisted pages are built from private data (see src/lib/unlisted.ts). When that data
// is on this machine, the pages it makes get the same checks as every other page.
const unlisted = exists('private/unlisted.json')
  ? JSON.parse(fs.readFileSync(path.join(root, 'private/unlisted.json'), 'utf8')).map((p) => `/for/${p.slug}`)
  : [];

const pages = ['/', '/resume', ...unlisted];

// The color themes, read from their source so a new theme is tested without editing this file.
const themeIds = [...fs.readFileSync(path.join(root, 'src/lib/palettes.ts'), 'utf8').matchAll(/^    id: '([a-z]+)',$/gm)].map((m) => m[1]);

// Every page the one-page story replaced, and where on it each one now lands.
const redirects = {
  '/work': '/#dojo',
  '/work/claude-dojo': '/#dojo',
  '/work/salesforce': '/#salesforce',
  '/work/the-score-that-lied': '/#pinecone',
  '/work/ix-ai-council': '/#splunk',
  '/work/sage': '/#more',
  '/teaching': '/#dojo',
  '/teaching/agent-loop': '/#more',
  '/writing': '/#roots',
  '/path': '/#roots',
  '/colophon': '/#end',
  '/docs/case-studies/project-sage': '/#more',
};

for (const url of pages) {
  test.describe(url, () => {
    test('loads clean and is well formed', async ({ page }) => {
      const errors = [];
      const failed = [];
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', (e) => errors.push(String(e.message)));
      // A browser cancels the range request for audio or video it decides not to buffer yet.
      page.on('requestfailed', (r) => !/\.(mp3|mp4|webm|m4a)(\?|$)/.test(r.url()) && failed.push(r.url()));

      const res = await page.goto(url, { waitUntil: 'load' });
      expect(res?.status(), 'HTTP status').toBe(200);
      await page.waitForTimeout(1600);

      expect(errors, 'console errors').toEqual([]);
      expect(failed, 'failed requests').toEqual([]);
      await expect(page).toHaveTitle(/.+/);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description?.length ?? 0, 'meta description length').toBeGreaterThan(40);
      await expect(page.locator('h1'), 'exactly one h1').toHaveCount(1);

      // Compare against the device width: on a phone the layout viewport grows with
      // overflowing content, so window.innerWidth would hide the problem.
      const deviceWidth = page.viewportSize()?.width ?? 0;
      const sideways = await page.evaluate((w) => document.documentElement.scrollWidth > w + 1, deviceWidth);
      expect(sideways, 'page scrolls sideways').toBe(false);
    });

    for (const scheme of ['light', 'dark']) {
      test(`no serious accessibility violations, ${scheme} system setting`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto(url, { waitUntil: 'load' });
        await page.waitForTimeout(400);
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        const serious = results.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id}: ${v.help} (${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target?.join(' ')})`);
        expect(serious).toEqual([]);
      });
    }

    for (const theme of themeIds) {
      for (const mode of ['light', 'dark']) {
        test(`no serious accessibility violations, ${theme} theme, ${mode} mode`, async ({ page }) => {
          await page.addInitScript(
            ([t, m]) => {
              localStorage.setItem('palette', t);
              localStorage.setItem('mode', m);
            },
            [theme, mode],
          );
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto(url, { waitUntil: 'load' });
          await expect(page.locator('html')).toHaveAttribute('data-palette', theme);
          await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
          await page.waitForTimeout(300);
          const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          const serious = results.violations
            .filter((v) => v.impact === 'serious' || v.impact === 'critical')
            .map((v) => `${v.id}: ${v.help} (${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target?.join(' ')})`);
          expect(serious).toEqual([]);
        });
      }
    }

    test('is complete and still with reduced motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      // No loader, no 3D world, nothing waiting to be revealed.
      await expect(page.locator('html')).not.toHaveClass(/\bgl\b/);
      if (await page.locator('[data-loader]').count()) await expect(page.locator('[data-loader]')).toBeHidden();
      if (await page.locator('canvas[data-world]').count()) await expect(page.locator('canvas[data-world]')).toBeHidden();
      const hidden = await page.evaluate(
        () => [...document.querySelectorAll('main p, main h1, main h2, main li')].filter((el) => getComputedStyle(el).opacity === '0').length,
      );
      expect(hidden, 'text left invisible').toBe(0);
      const moving = await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getTiming().duration ?? 0) > 50).length,
      );
      expect(moving, 'animations still running').toBe(0);
    });
  });
}

test.describe('home page story', () => {
  test('tells every section of story.md, in order', async ({ page }) => {
    const md = fs.readFileSync(path.join(root, 'src/content/story.md'), 'utf8');
    const titles = [...md.matchAll(/^Title: (.+)$/gm)].map((m) => m[1]);
    expect(titles.length).toBeGreaterThan(5);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    let at = 0;
    for (const t of ['Hi, I\'m Andrew.', ...titles, 'Thanks for scrolling this far.']) {
      const i = text.indexOf(t, at);
      expect(i, `"${t}" appears after the previous section`).toBeGreaterThan(-1);
      at = i;
    }
    const ids = ['dojo', 'salesforce', 'pinecone', 'splunk', 'essay', 'workshop', 'more', 'roots', 'end'];
    for (const id of ids) await expect(page.locator(`#${id}`)).toHaveCount(1);
    // The essay comes right after Splunk, and its link goes to the essay itself.
    const order = await page.evaluate((list) => list.map((id) => document.getElementById(id).getBoundingClientRect().top), ids);
    expect([...order].sort((a, b) => a - b), 'sections in page order').toEqual(order);
    await expect(page.locator('#essay a[href*="linkedin.com/pulse/"]')).toHaveText('Read the essay on LinkedIn');
  });

  test('the color control switches theme and mode, live and remembered', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-palette', themeIds[0]);
    await expect(html).toHaveAttribute('data-mode', 'light');
    await expect(page.locator('[data-loader]')).toHaveCount(0, { timeout: 4000 });
    // Into the world, so the switch recolors a running scene.
    await page.evaluate(() => window.scrollTo(0, document.getElementById('pinecone').offsetTop));
    await page.waitForTimeout(400);
    const swatch = page.getByRole('radio', { name: 'Morning' });
    await swatch.check();
    await expect(html).toHaveAttribute('data-palette', 'morning');
    const toggle = page.getByRole('button', { name: 'Dark mode' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await toggle.click();
    await expect(html).toHaveAttribute('data-mode', 'dark');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const paper = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.reload();
    await expect(html).toHaveAttribute('data-palette', 'morning');
    await expect(html).toHaveAttribute('data-mode', 'dark');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim())).not.toBe('');
    expect(paper).not.toBe('rgb(238, 232, 220)');
    expect(errors, 'console errors').toEqual([]);
  });

  test('the color control works from the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    await page.getByRole('radio', { name: 'Dusk' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-palette', themeIds[1]);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Dark mode' })).toBeFocused();
  });

  test('sound is off until clicked, toggles, and is remembered', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    const sound = page.getByRole('button', { name: 'Sound' });
    await expect(sound).toBeVisible();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('sound'))).toBeNull();
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveAttribute('data-live', 'true');
    // Playing through the world: scroll down to Pinecone and back, with sound on.
    await page.evaluate(() => window.scrollTo(0, document.getElementById('pinecone').offsetTop));
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    // Remembered as on, but it never starts on its own: only after a click on the page.
    await expect(sound).not.toHaveAttribute('data-live', 'true');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('sound'))).toBe('off');
    expect(errors, 'console errors').toEqual([]);
  });

  test('sound works from the keyboard, and with reduced motion', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Dark mode' }).focus();
    await page.keyboard.press('Tab');
    const sound = page.getByRole('button', { name: 'Sound' });
    await expect(sound).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveAttribute('data-live', 'true');
    await page.keyboard.press('Space');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  });

  test('the Pinecone chart plays: the model switch and each condition, by pointer and keyboard', async ({ page, isMobile }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    const play = page.locator('#pinecone [data-chart-play]');
    await expect(play).toBeVisible();
    await expect(page.locator('#pinecone [data-chart-static]')).toBeHidden();
    await play.scrollIntoViewIfNeeded();
    const vals = play.locator('[data-val]');
    const say = play.locator('[data-chart-say]');
    const row = (i) => play.locator(`[data-cond="${i}"]`);
    await expect(vals).toHaveText(['11%', '89%', '18%', '4%']);
    await expect(row(1)).toHaveAttribute('aria-checked', 'true');

    // Pointer: the switch, then a condition (hover with a mouse, a tap on a phone).
    await play.getByRole('radio', { name: 'Large model' }).click();
    await expect(play.getByRole('radio', { name: 'Large model' })).toHaveAttribute('aria-checked', 'true');
    await expect(vals).toHaveText(['84%', '100%', '84%', '51%']);
    const v = await play.locator('[data-bar]').evaluateAll((els) => els.map((e) => Math.round(100 * Number(e.style.getPropertyValue('--v')))));
    expect(v).toEqual([84, 100, 84, 51]);
    if (isMobile) await row(3).click();
    else await row(3).hover();
    await expect(row(3)).toHaveAttribute('aria-checked', 'true');
    await expect(row(1)).toHaveAttribute('aria-checked', 'false');
    await expect(say).toHaveText('Large model, through MCP: 51%');

    // Keyboard: arrows move along the rows and across the switch, and the page stays put.
    if (!isMobile) {
      await row(3).focus();
      const y = await page.evaluate(() => window.scrollY);
      await page.keyboard.press('ArrowUp');
      await expect(row(2)).toBeFocused();
      await expect(row(2)).toHaveAttribute('aria-checked', 'true');
      await expect(say).toHaveText('Large model, browsing the live docs: 84%');
      await play.getByRole('radio', { name: 'Large model' }).focus();
      await page.keyboard.press('ArrowLeft');
      await expect(play.getByRole('radio', { name: 'Small model' })).toBeFocused();
      await expect(vals).toHaveText(['11%', '89%', '18%', '4%']);
      await expect(say).toHaveText('Small model, browsing the live docs: 18%');
      // One tab stop per group: Tab goes from the chosen model straight to the chosen row.
      await page.keyboard.press('Tab');
      await expect(row(2)).toBeFocused();
      await page.keyboard.press('Home');
      await expect(row(0)).toBeFocused();
      await expect(say).toHaveText('Small model, no docs: 11%');
      expect(await play.locator('[tabindex="0"]').count(), 'one tab stop per group').toBe(2);
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - y), 'page did not scroll').toBeLessThan(400);
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[data-chart-play]')), 'Tab leaves the chart').toBe(false);
    }
  });

  test('the playable chart shows its values with reduced motion and without WebGL', async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/.test(String(type)) ? null : get.call(this, type, ...rest);
      };
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const play = page.locator('#pinecone [data-chart-play]');
    const shares = () =>
      play.locator('.chart__bar').evaluateAll((els) => els.map((e) => Math.round((100 * e.getBoundingClientRect().width) / e.parentElement.getBoundingClientRect().width)));
    expect(await shares()).toEqual([11, 89, 18, 4]);
    await play.getByRole('radio', { name: 'Large model' }).click();
    await expect(play.locator('[data-val]')).toHaveText(['84%', '100%', '84%', '51%']);
    await page.waitForTimeout(100);
    expect(await shares()).toEqual([84, 100, 84, 51]);
  });

  test('links to the timeline view, and marks itself as the story view', async ({ page }) => {
    await page.goto('/');
    const views = page.locator('.tl-views');
    await expect(views.locator('a[href="/timeline"]')).toHaveText('Timeline view');
    await expect(views.locator('a[aria-current="page"]')).toHaveText('Story view');
    await expect(views).toBeVisible();
    await views.locator('a[href="/timeline"]').click();
    await expect(page).toHaveURL(/\/timeline$/);
  });

  test('the view links never cover the section name or the color control, at any laptop width', async ({ page, isMobile }) => {
    test.skip(isMobile, 'widths are set here; the phone layout is covered by the page checks');
    test.setTimeout(120_000);
    for (const path of ['/', '/timeline']) {
      for (const width of [800, 1024, 1180, 1380, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await page.waitForTimeout(600);
        const overlaps = await page.evaluate(async (tl) => {
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const box = (s) => {
            const r = document.querySelector(s)?.getBoundingClientRect();
            return r && r.width ? r : null;
          };
          const hit = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const track = document.querySelector('[data-track]');
          const spots = [...document.querySelectorAll(tl ? '[data-stop]' : 'section[data-now]')].map((el) =>
            tl ? el.getBoundingClientRect().left - track.getBoundingClientRect().left : el.getBoundingClientRect().top + scrollY + innerHeight * 0.2,
          );
          const found = [];
          for (const y of [0, ...spots]) {
            scrollTo(0, y);
            await sleep(250);
            const v = box('.tl-views');
            const now = box('.mast__now');
            const tone = box('.tone');
            const name = box('.mast__name');
            if (hit(v, now) || hit(v, tone) || hit(v, name) || hit(now, tone)) found.push(document.querySelector('.mast__now')?.textContent || String(y));
          }
          return found;
        }, path === '/timeline');
        expect(overlaps, `${path} at ${width}px`).toEqual([]);
      }
    }
  });

  test('the pad never slides a pitch while it can be heard', async ({ page, isMobile }) => {
    // Renders the sound engine offline from its source, which only the dev server serves.
    test.skip(isMobile || !!process.env.SITE_URL, 'needs the dev server');
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const m = await import('/src/scripts/sound.ts');
      const sr = 16000;
      const ctx = new OfflineAudioContext(1, sr * 3, sr);
      const e = new m.Engine(false, ctx);
      const at = (name) => m.SCENES.indexOf(name);
      // Held at Dojo, then a jump straight to Splunk (a nav link), then a fast flick
      // Splunk, essay, Dojo while banks are still sounding.
      const plan = [
        [0.0, 'dojo'],
        [1.0, 'splunk'],
        [1.8, 'essay'],
        [1.86, 'splunk'],
        [1.92, 'dojo'],
      ];
      const q = 128 / sr;
      const samples = [];
      let next = 0;
      for (let i = 1; i * q < 2.95; i++) {
        const t = i * q;
        ctx.suspend(t).then(() => {
          while (next < plan.length && plan[next][0] <= t) {
            const s = at(plan[next][1]);
            e.mix(s, s, 0);
            next++;
          }
          e.settle();
          samples.push({ t, banks: e.banks.map((b) => ({ g: b.gain.gain.value, f: b.oscs.map((o) => o.frequency.value) })) });
          ctx.resume();
        });
      }
      await ctx.startRendering();
      clearTimeout(e.timer);
      const slides = [];
      for (let i = 1; i < samples.length; i++) {
        samples[i].banks.forEach((b, k) => {
          const was = samples[i - 1].banks[k];
          const moved = b.f.some((f, j) => Math.abs(f - was.f[j]) > 0.01);
          // A jump lands between two samples; the gain there lies between theirs (it moves smoothly).
          if (moved && Math.min(b.g, was.g) > 0.01) slides.push({ t: samples[i].t, bank: k, gain: Math.min(b.g, was.g) });
        });
      }
      const end = samples[samples.length - 1].banks;
      const dojo = m.SCENES.indexOf('dojo');
      return { slides, loudest: Math.max(...end.map((b) => b.g)), heldScene: e.banks.find((b) => b.gain.gain.value > 0.3)?.scene, dojo };
    });
    expect(result.slides, 'no oscillator moves while its bank is above 0.01').toEqual([]);
    // And the flick still ends on Dojo's chord, at full level.
    expect(result.loudest).toBeGreaterThan(0.5);
    expect(result.heldScene).toBe(result.dojo);
  });

  test('the loader finishes and the page shows', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    await expect(page.locator('#hello')).toBeVisible();
  });

  test('players play in place, with captions', async ({ page }) => {
    await page.goto('/');
    const videos = page.locator('main video');
    await expect(videos).toHaveCount(3);
    for (const v of await videos.all()) {
      await expect(v).toHaveAttribute('controls', '');
      await expect(v.locator('track[kind="captions"]')).toHaveCount(1);
    }
  });

  test('an old link lands on its section with motion on', async ({ page }) => {
    for (const id of ['pinecone', 'dojo', 'splunk', 'more']) {
      await page.goto(`/#${id}`);
      await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
      await page.waitForTimeout(200);
      const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
      expect(top, `#${id} top`).toBeGreaterThan(-2);
      expect(top, `#${id} top`).toBeLessThan(80);
    }
  });

  test('the skip link moves focus into the page with motion on', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('no serious accessibility violations with motion and the 3D world on', async ({ page }) => {
    // Contrast is left out here: the sections are see-through over the canvas, so axe would
    // measure text against the paper behind the canvas, not the dusk pixels a visitor sees.
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
    expect(serious).toEqual([]);
  });

  test('llms.txt points only at real pages, never at a redirect', async ({ request }) => {
    const txt = await (await request.get('/llms.txt')).text();
    const urls = [...new Set([...txt.matchAll(/\(https:\/\/andrewyu\.app([^)#]*)/g)].map((m) => m[1] || '/'))];
    expect(urls.length).toBeGreaterThan(2);
    for (const u of urls) {
      const res = await request.get(u, { maxRedirects: 0 });
      expect(res.status(), u).toBe(200);
    }
  });

  test('is whole without WebGL', async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/.test(String(type)) ? null : get.call(this, type, ...rest);
      };
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 7000 });
    await expect(page.locator('html')).not.toHaveClass(/\bgl\b/);
    await expect(page.locator('#dojo-h')).toBeVisible();
    const bg = await page.locator('#dojo').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg, 'dusk ground is painted').not.toBe('rgba(0, 0, 0, 0)');
  });
});

test.describe('redirects', () => {
  for (const [from, to] of Object.entries(redirects)) {
    test(`${from} goes to ${to}`, async ({ request }) => {
      const res = await request.get(from, { maxRedirects: 0 });
      expect([301, 308]).toContain(res.status());
      expect(res.headers()['location']).toBe(to);
    });
  }

  test('pages that stay still answer', async ({ request }) => {
    for (const url of ['/resume', '/resume/andrew-yu-resume.pdf', '/llms.txt', '/llms-full.txt', '/media/claude-terms-rap.vtt']) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
    }
    const missing = await request.get('/no-such-page');
    expect(missing.status()).toBe(404);
  });
});

test('unlisted pages stay unlisted', async ({ page, request }) => {
  test.skip(unlisted.length === 0, 'no unlisted page in this build');
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  for (const url of unlisted) {
    await page.goto(url);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    expect(sitemap.includes(url), `${url} is in the sitemap`).toBe(false);
    for (const from of ['/', '/resume']) {
      const html = await (await request.get(from)).text();
      expect(html.includes(`href="${url}"`), `${from} links to ${url}`).toBe(false);
    }
  }
});
