// Browser checks for every page, on a desktop and on a phone:
//   - answers 200, loads without console errors or failed requests
//   - has a title, a description, and exactly one h1
//   - does not scroll sideways
//   - has no serious accessibility violations (axe), with a light and a dark system setting (the page starts at night either way),
//     and in the palette (src/lib/palettes.ts) in its light and its dark mode
//   - stays complete and still with reduced motion
// Then, for the home page (the talk, src/scripts/talk): every line of story.md is there and in
// order, the opener always finishes, the page is whole without WebGL, the chart's numbers
// are story.md's, and the color and sound controls work and are remembered. The old pages
// redirect to their places on the home page, and unlisted pages stay unlisted.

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

const pages = ['/', '/lesson/agent-loop', '/resume', ...unlisted];

// The color themes, read from their source so a new theme is tested without editing this file.
const themeIds = [...fs.readFileSync(path.join(root, 'src/lib/palettes.ts'), 'utf8').matchAll(/^    id: '([a-z]+)',$/gm)].map((m) => m[1]);

// Every page the one-page story replaced, and where on it each one now lands.
const redirects = {
  '/timeline': '/',
  '/story': '/',
  '/work': '/#dojo',
  '/work/claude-dojo': '/#dojo',
  '/work/salesforce': '/#salesforce',
  '/work/the-score-that-lied': '/#pinecone',
  '/work/ix-ai-council': '/#splunk',
  '/work/sage': '/#more',
  '/teaching': '/#dojo',
  '/teaching/agent-loop': '/lesson/agent-loop',
  '/writing': '/#essay',
  '/path': '/#roots',
  '/colophon': '/#end',
  '/docs/case-studies/project-sage': '/#more',
};

/** The page sets typographer's quotes; story.md has straight ones. Compare words, not quote marks. */
const plain = (s) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
const ready = (page) => expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 20000 });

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
      await page.waitForTimeout(600);
      // No loading slide and no pinned talk: the page flows, every word in place.
      await expect(page.locator('html')).not.toHaveClass(/\btalk\b/);
      if (await page.locator('[data-loader]').count()) await expect(page.locator('[data-loader]')).toBeHidden();
      const hidden = await page.evaluate(
        () => [...document.querySelectorAll('main p, main h1, main h2, main li')].filter((el) => !el.closest('.print') && getComputedStyle(el).opacity === '0').length,
      );
      expect(hidden, 'text left invisible').toBe(0);
      const moving = await page.evaluate(
        () => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getTiming().duration ?? 0) > 50).length,
      );
      expect(moving, 'animations still running').toBe(0);
    });
  });
}

test.describe('home page talk', () => {
  test('tells every line of story.md, in order', async ({ page }) => {
    const md = fs.readFileSync(path.join(root, 'src/content/story.md'), 'utf8');
    // Every paragraph and title that speaks to the reader (story.ts drops directions and fields).
    // The loading screen's words are on the opener slide, outside <main>.
    const body = md.split(/^## /m).slice(1).filter((chunk) => !chunk.startsWith('Loading screen')).flatMap((chunk) =>
      chunk.split('\n').slice(1).map((l) => l.trim()).filter((l) => l && l !== '---' && !/^\(.*\)$/.test(l) && !/^(Eyebrow|Numbers|Media|Links \(|Chart data|Stops \(|Short cards|Two short|One short|- )/.test(l)).map((l) => l.replace(/^Title: /, '')),
    );
    expect(body.length).toBeGreaterThan(30);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // What a reader sees: leave out notes written only for screen readers ("opens in a new tab").
    // Blocks are separated by a space, as a reader sees them.
    const text = plain(await page.locator('main').evaluate((m) => {
      const c = m.cloneNode(true);
      c.querySelectorAll('.sr-only').forEach((n) => n.remove());
      c.querySelectorAll('p, h1, h2, h3, li, dt, dd, figcaption, caption, th, td, div').forEach((n) => n.after(' '));
      return c.textContent;
    }));
    let at = 0;
    for (const line of body) {
      // A paragraph may be cut across beats at a sentence; its sentences still come in order.
      for (const sentence of plain(line).split(/(?<=[.!?”"])\s+(?=[A-Z“"])/)) {
        const i = text.indexOf(sentence, at);
        expect(i, `"${sentence.slice(0, 60)}" appears after the line before it`).toBeGreaterThan(-1);
        at = i;
      }
    }
    const ids = ['top', 'recent', 'dojo', 'salesforce', 'pinecone', 'splunk', 'essay', 'workshop', 'livestream', 'more', 'timeline', 'roots', 'end'];
    const order = await page.evaluate((list) => list.map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? NaN), ids);
    expect(order.every((v) => !Number.isNaN(v)), 'every part is on the page').toBe(true);
    expect([...order].sort((a, b) => a - b), 'parts in page order').toEqual(order);
    await expect(page.locator('#essay a[href*="linkedin.com/pulse/"]')).toContainText('Read the essay on LinkedIn');
  });

  test('one palette: night first for everyone, the day switch works live and is remembered, and there is no theme picker', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    // Even with a light system setting, a first visit starts at night (Andrew).
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await ready(page);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-palette', themeIds[0]);
    await expect(html).toHaveAttribute('data-mode', 'dark');
    await expect(page.locator('input[name="palette"]')).toHaveCount(0);
    // Into the world, so the switch recolors a running scene.
    await page.evaluate(() => window.scrollTo(0, document.getElementById('pinecone').offsetTop));
    await page.waitForTimeout(500);
    const night = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim());
    const toggle = page.getByRole('button', { name: 'Dark mode' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(html).toHaveAttribute('data-mode', 'light');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(html).toHaveAttribute('data-mode', 'light');
    const day = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim());
    expect(day, 'day paper differs from night').not.toBe(night);
    expect(errors, 'console errors').toEqual([]);
  });

  test('the color control works from the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await ready(page);
    const toggle = page.getByRole('button', { name: 'Dark mode' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('sound is off until clicked, toggles, and is remembered', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/');
    await ready(page);
    const sound = page.getByRole('button', { name: 'Sound' });
    await expect(sound).toBeVisible();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('sound'))).toBeNull();
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveAttribute('data-live', 'true');
    // Through a scene change with sound on.
    await page.evaluate(() => window.scrollTo(0, document.getElementById('pinecone').offsetTop));
    await page.waitForTimeout(600);
    await page.reload();
    await ready(page);
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    // Remembered as on, but it never starts on its own: only after a gesture on the page.
    await expect(sound).not.toHaveAttribute('data-live', 'true');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('sound'))).toBeNull();
    expect(errors, 'console errors').toEqual([]);
  });

  test('sound works from the keyboard', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await ready(page);
    await page.getByRole('button', { name: 'Dark mode' }).focus();
    await page.keyboard.press('Tab');
    const sound = page.getByRole('button', { name: 'Sound' });
    await expect(sound).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  });

  test('the Pinecone chart carries story.md\'s numbers, in a table a screen reader can read', async ({ page }) => {
    const md = fs.readFileSync(path.join(root, 'src/content/story.md'), 'utf8');
    const series = [...md.matchAll(/^- (Small|Large) model: (.+)$/gm)].map((m) => m[2].split(' · ').map((p) => /(\d+)%$/.exec(p)[1] + '%'));
    expect(series).toHaveLength(2);
    await page.goto('/');
    const table = page.locator('#pinecone table.chart');
    await expect(table).toHaveCount(1);
    await expect(table.locator('caption')).toHaveText('Share of tasks finished');
    const cols = await table.locator('tbody tr').evaluateAll((rows) => [1, 2].map((c) => rows.map((r) => r.children[c].textContent.trim())));
    expect(cols).toEqual(series);
  });

  test('the opener finishes and hello shows', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    await expect(page.locator('[data-loader]')).toHaveClass(/is-gone/);
    await expect(page.locator('#hello')).toBeVisible();
    await expect.poll(() => page.locator('.bt--hello').evaluate((el) => +getComputedStyle(el).opacity), { timeout: 12000 }).toBeGreaterThan(0.9);
  });

  test('players play in place, with captions', async ({ page }) => {
    await page.goto('/');
    const videos = page.locator('main video');
    await expect(videos).toHaveCount(4);
    for (const v of await videos.all()) {
      await expect(v).toHaveAttribute('controls', '');
      await expect(v.locator('track[kind="captions"]')).toHaveCount(1);
    }
  });

  test('an old link lands on its part with motion on', async ({ page }) => {
    for (const id of ['pinecone', 'dojo', 'splunk', 'more']) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      await ready(page);
      await expect(page.locator(`#${id}`)).toHaveClass(/is-on/, { timeout: 6000 });
      await expect(page.locator('[data-loader]')).toHaveClass(/is-gone/);
      expect(await page.evaluate(() => location.hash)).toBe(`#${id}`);
    }
  });

  test('the skip link moves focus into the page with motion on', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await ready(page);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('no serious accessibility violations with motion and the 3D world on', async ({ page }) => {
    // Contrast is left out here: the words sit over the canvas, so axe would measure them
    // against the page ground behind the canvas, not the pixels a visitor sees.
    await page.goto('/');
    await ready(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target?.join(' ')}`);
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
      // No WebGL at all, as on a browser without it.
      delete window.WebGLRenderingContext;
    });
    await page.goto('/');
    await ready(page);
    await expect(page.locator('html')).not.toHaveClass(/\btalk\b/);
    await expect(page.locator('[data-gl]')).toBeHidden();
    await expect(page.locator('#dojo-h')).toBeVisible();
    await expect(page.locator('#dojo [data-print="dojo-group"] img')).toBeVisible();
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
