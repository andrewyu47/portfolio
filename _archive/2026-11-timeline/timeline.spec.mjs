// Browser checks for /timeline, the sideways layout of the home page's story, on a
// desktop and on a phone (see playwright.config.mjs):
//   - answers 200 and loads without console errors or failed requests
//   - its stops run oldest to newest, with every title from story.md
//   - nothing spills: no sideways page scroll, the page is exactly as tall as the track,
//     and every column sits between the masthead and the year ruler
//   - with reduced motion it is a complete, still, vertical page
//   - no serious accessibility violations, still and with motion
//   - the keyboard moves along the track, and links only gather at the end

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const md = fs.readFileSync(path.join(root, 'src/content/story.md'), 'utf8');
const titleOf = (heading) => {
  const chunk = md.split(/^## /m).find((c) => c.split('\n')[0].includes(heading));
  return /^Title: (.+)$/m.exec(chunk ?? '')?.[1];
};

const STOPS = ['top', 'berkeley', 'workday', 'splunk', 'writing', 'workshop', 'pinecone', 'salesforce', 'dojo', 'more', 'end'];
const ready = (page) => expect(page.locator('html')).toHaveClass(/tl-ready/, { timeout: 8000 });

test.describe('/timeline', () => {
  test('answers and loads clean', async ({ page }) => {
    const errors = [];
    const failed = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('requestfailed', (r) => !/\.(mp3|mp4|webm|m4a)(\?|$)/.test(r.url()) && failed.push(r.url()));
    const res = await page.goto('/timeline', { waitUntil: 'load' });
    expect(res?.status(), 'HTTP status').toBe(200);
    await ready(page);
    // Travel the whole track once, so every scene gets built and drawn.
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= max; y += Math.ceil(max / 12)) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(120);
    }
    expect(errors, 'console errors').toEqual([]);
    expect(failed, 'failed requests').toEqual([]);
    await expect(page).toHaveTitle(/Timeline/);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('stops run oldest to newest, every title in its place', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/timeline');
    const ids = await page.locator('[data-stop]').evaluateAll((els) => els.map((e) => e.id));
    expect(ids).toEqual(STOPS);
    const years = await page.locator('[data-stop][data-at]').evaluateAll((els) => els.map((e) => Number(e.dataset.at)));
    expect(years.length).toBeGreaterThan(6);
    expect([...years].sort((a, b) => a - b), 'years only go forward').toEqual(years);

    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    const order = [
      "Hi, I'm Andrew.",
      'I studied English at UC Berkeley.',
      'I started writing docs at Workday in 2015,',
      titleOf('Splunk'),
      titleOf('An essay'),
      titleOf('decision-making'),
      titleOf('Pinecone'),
      titleOf('Salesforce'),
      titleOf('Claude Dojo'),
      titleOf('More things'),
      'Thanks for scrolling this far.',
    ];
    let at = 0;
    for (const t of order) {
      expect(t, 'title found in story.md').toBeTruthy();
      const i = text.indexOf(t, at);
      expect(i, `"${t}" comes after the stop before it`).toBeGreaterThan(-1);
      at = i;
    }
  });

  test('nothing spills out of the track', async ({ page }) => {
    await page.goto('/timeline');
    await ready(page);
    const deviceWidth = page.viewportSize()?.width ?? 0;
    const r = await page.evaluate((w) => {
      const tl = document.querySelector('[data-tl]');
      const pin = document.querySelector('[data-pin]');
      const track = document.querySelector('[data-track]');
      const ruler = document.querySelector('.tl-ruler').getBoundingClientRect().top;
      const cols = [...document.querySelectorAll('.tl-col')].map((c) => {
        const b = c.getBoundingClientRect();
        return { id: c.closest('[data-stop]').id, top: b.top, bottom: b.bottom };
      });
      return {
        sideways: document.documentElement.scrollWidth > w + 1,
        on: document.documentElement.classList.contains('tl-on'),
        height: tl.offsetHeight,
        expected: track.scrollWidth - document.documentElement.clientWidth + pin.offsetHeight,
        pageExtra: document.documentElement.scrollHeight - tl.offsetHeight,
        cols,
        ruler,
      };
    }, deviceWidth);
    expect(r.sideways, 'page scrolls sideways').toBe(false);
    expect(r.on, 'the sideways track is on').toBe(true);
    expect(Math.abs(r.height - r.expected), 'scroll length matches the track').toBeLessThan(3);
    expect(r.pageExtra, 'nothing else adds height').toBeLessThan(4);
    for (const c of r.cols) {
      expect(c.top, `${c.id} column clears the masthead`).toBeGreaterThan(40);
      expect(c.bottom, `${c.id} column clears the ruler`).toBeLessThanOrEqual(r.ruler + 1);
    }
  });

  test('scrolling down moves the track left, and the ruler and masthead follow', async ({ page }) => {
    await page.goto('/timeline');
    await ready(page);
    const before = await page.locator('#splunk').evaluate((e) => e.getBoundingClientRect().left);
    await page.evaluate(() => {
      const track = document.querySelector('[data-track]');
      const s = document.getElementById('splunk');
      window.scrollTo(0, s.getBoundingClientRect().left - track.getBoundingClientRect().left);
    });
    await page.waitForTimeout(500);
    const after = await page.locator('#splunk').evaluate((e) => e.getBoundingClientRect().left);
    expect(before - after).toBeGreaterThan(1000);
    await expect(page.locator('.mast__now')).toHaveText(/Splunk/);
    await expect(page.locator('.tl-tick.is-now')).toHaveText(/^20(19|20)$/);
  });

  test('keyboard: arrows step along, tabbing brings a link into view', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/timeline');
    await ready(page);
    await page.locator('body').click({ position: { x: 5, y: 400 } });
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
    await page.locator('#end a').first().focus();
    await page.waitForTimeout(400);
    const box = await page.locator('#end a').first().boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  });

  test('resume, GitHub and LinkedIn appear only at the end; the layouts link to each other', async ({ page }) => {
    await page.goto('/timeline');
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')]
        .filter((a) => /\/resume|github\.com|linkedin\.com\/in\//.test(a.href) && !a.closest('#end'))
        .map((a) => a.href),
    );
    expect(outside).toEqual([]);
    await expect(page.locator('#end a[href="/resume"]')).toHaveCount(1);
    await expect(page.locator('.tl-views a[href="/"]')).toHaveText('Story view');
    await expect(page.locator('.tl-views a[aria-current="page"]')).toHaveText('Timeline view');
  });

  test('players play in place, with captions', async ({ page }) => {
    await page.goto('/timeline');
    const videos = page.locator('main video');
    await expect(videos).toHaveCount(3);
    for (const v of await videos.all()) {
      await expect(v).toHaveAttribute('controls', '');
      await expect(v.locator('track[kind="captions"]')).toHaveCount(1);
    }
  });

  test('is complete and still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/timeline', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await expect(page.locator('html')).not.toHaveClass(/tl-on/);
    await expect(page.locator('[data-loader]')).toBeHidden();
    await expect(page.locator('canvas[data-world]')).toBeHidden();
    await expect(page.locator('.tl-ruler')).toBeHidden();
    const r = await page.evaluate(() => ({
      hidden: [...document.querySelectorAll('main p, main h1, main h2, main li')].filter((el) => getComputedStyle(el).opacity === '0').length,
      moving: document.getAnimations().filter((a) => a.playState === 'running' && (a.effect?.getTiming().duration ?? 0) > 50).length,
      sideways: document.documentElement.scrollWidth > innerWidth + 1,
      inline: document.querySelector('[data-tl]').style.height,
      // A vertical read: every stop starts below the one before it.
      tops: [...document.querySelectorAll('[data-stop]')].map((s) => s.getBoundingClientRect().top),
    }));
    expect(r.hidden, 'text left invisible').toBe(0);
    expect(r.moving, 'animations still running').toBe(0);
    expect(r.sideways, 'page scrolls sideways').toBe(false);
    expect(r.inline, 'no scroll length for a track').toBe('');
    expect([...r.tops].sort((a, b) => a - b)).toEqual(r.tops);
  });

  for (const scheme of ['light', 'dark']) {
    test(`no serious accessibility violations, still, ${scheme} system setting`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto('/timeline', { waitUntil: 'load' });
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.help} (${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target?.join(' ')})`);
      expect(serious).toEqual([]);
    });
  }

  test('no serious accessibility violations with the track and the 3D world on', async ({ page }) => {
    // Contrast is left out: the stops are see-through over the canvas, so axe would measure
    // text against the page behind the canvas, not the pixels a visitor sees.
    await page.goto('/timeline');
    await ready(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .disableRules(['color-contrast'])
      .analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  });

  test('the chart shows its values with reduced motion, for each model', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/timeline');
    const play = page.locator('[data-chart-play]');
    await expect(page.locator('[data-chart-static]')).toBeHidden();
    const shares = () =>
      play.locator('.tl-chart__bar').evaluateAll((els) => els.map((e) => Math.round((100 * e.getBoundingClientRect().width) / e.parentElement.getBoundingClientRect().width)));
    expect(await shares()).toEqual([11, 89, 18, 4]);
    await play.getByRole('radio', { name: 'Large model' }).click();
    await expect(play.locator('[data-val]')).toHaveText(['84%', '100%', '84%', '51%']);
    await page.waitForTimeout(100);
    expect(await shares()).toEqual([84, 100, 84, 51]);
  });

  test('without script the chart shows both models', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto('/timeline');
    await expect(page.locator('[data-chart-play]')).toBeHidden();
    await expect(page.locator('[data-chart-static] .tl-chart__val')).toHaveText(['11%', '89%', '18%', '4%', '84%', '100%', '84%', '51%']);
    await ctx.close();
  });

  test('the Pinecone chart plays in place: pointer and keyboard, and the track stays put', async ({ page, isMobile }) => {
    await page.goto('/timeline');
    await ready(page);
    const play = page.locator('[data-chart-play]');
    const vals = play.locator('[data-val]');
    const say = play.locator('[data-chart-say]');
    const row = (i) => play.locator(`[data-cond="${i}"]`);
    // Travel along the track until the chart is on screen.
    await page.evaluate(() => {
      const t = document.querySelector('[data-track]');
      const c = document.querySelector('.tl-col--chart');
      window.scrollTo(0, c.getBoundingClientRect().left - t.getBoundingClientRect().left - innerWidth * 0.1);
    });
    await page.waitForTimeout(600);
    await play.getByRole('radio', { name: 'Large model' }).click();
    await expect(vals).toHaveText(['84%', '100%', '84%', '51%']);
    if (isMobile) await row(0).click();
    else await row(0).hover();
    await expect(row(0)).toHaveAttribute('aria-checked', 'true');
    await expect(say).toHaveText('Large model, no docs: 84%');
    if (isMobile) return;
    await row(0).focus();
    await page.waitForTimeout(300);
    const y = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(row(3)).toBeFocused();
    await expect(say).toHaveText('Large model, through MCP: 51%');
    await page.keyboard.press('ArrowUp');
    await expect(say).toHaveText('Large model, browsing the live docs: 84%');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY), 'arrows inside the chart do not move the track').toBe(y);
  });

  test('sound is off by default, toggles, and is remembered', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/timeline');
    await ready(page);
    const sound = page.getByRole('button', { name: 'Sound' });
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveAttribute('data-live', 'true');
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= max; y += Math.ceil(max / 6)) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(150);
    }
    await page.reload();
    await ready(page);
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => localStorage.getItem('sound'))).toBe('off');
    expect(errors, 'console errors').toEqual([]);
  });

  test('the ruler always names a year, and the masthead turns with the returning paper', async ({ page }) => {
    await page.goto('/timeline');
    await ready(page);
    const at = async (sel, f) => {
      await page.evaluate(
        ([sel, f]) => {
          const t = document.querySelector('[data-track]');
          const e = document.querySelector(sel);
          const x = e.getBoundingClientRect().left - t.getBoundingClientRect().left;
          window.scrollTo(0, x + f * e.offsetWidth);
        },
        [sel, f],
      );
      await page.waitForTimeout(500);
      return page.evaluate(() => ({ year: document.querySelector('[data-year-now]').textContent, ground: document.documentElement.dataset.ground }));
    };
    expect((await at('#splunk', 0)).year).toBe('2020');
    expect((await at('#workshop', 0)).year).toBe('July 2024');
    expect((await at('#dojo', 0.5)).year).toBe('July 2026');
    expect((await at('#more', 0.5)).year).toBe('July 2026');
    // Once the paper is back over most of the screen, the masthead reads as paper.
    expect((await at('[data-gap="return"]', 0.6)).ground).toBe('paper');
  });

  test('is whole without WebGL', async ({ page }) => {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/.test(String(type)) ? null : get.call(this, type, ...rest);
      };
    });
    await page.goto('/timeline');
    await ready(page);
    await expect(page.locator('html')).toHaveClass(/tl-on/);
    await expect(page.locator('html')).not.toHaveClass(/tl-gl/);
    const bg = await page.locator('#splunk').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg, 'dusk ground is painted').not.toBe('rgba(0, 0, 0, 0)');
  });
});
