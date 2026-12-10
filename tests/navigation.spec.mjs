// Getting around the home page and the project cards, on a desktop and a phone:
//   - the rail (the vertical timeline at the right edge) lists every part of the page in
//     order, named and dated from story.md, and stays off the opening screen
//   - a dot glides there (eased, many frames, not a jump-cut), marks itself, and the hash
//     follows with replaceState (no new history entries); the hash clears at the top
//   - on a desktop the names show on hover and keyboard focus; on a phone a Timeline
//     button opens the list, a choice closes it, and so do Escape and an outside tap
//   - a URL with a part's hash lands on it after the loader, and keeps the hash
//   - the whole timeline near the end: every stop, newest first, each a link back up
//   - with reduced motion the same links jump instantly
//   - project cards link only where something public exists
//   - the agent-loop lesson works

import { test, expect } from '@playwright/test';

const RAIL = [
  ['dojo', 'Claude Dojo', 'July 2026'],
  ['salesforce', 'Salesforce', 'July 2026'],
  ['pinecone', 'Pinecone', '2026'],
  ['splunk', 'Splunk', '2020'],
  ['essay', 'Writing', '2022'],
  ['workshop', 'Workshop', 'July 2024'],
  ['livestream', 'Livestream', 'June 2023'],
  ['more', 'Side projects', ''],
  ['roots', 'Where I come from', '2014'],
];
const WHOLE = [
  ['July 2026', 'Salesforce', 'salesforce'],
  ['July 2026', 'Claude Dojo', 'dojo'],
  ['2026', 'Pinecone', 'pinecone'],
  ['July 2024', 'The workshop', 'workshop'],
  ['June 2023', 'The livestream', 'livestream'],
  ['2022', 'The essay', 'essay'],
  ['2020', 'Splunk', 'splunk'],
  ['2015', 'Workday', 'roots'],
  ['2014', 'UC Berkeley', 'roots'],
];
const ready = (page) => expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 15000 });
const idle = (page) => expect(page.locator('html')).not.toHaveClass(/lenis-scrolling/, { timeout: 8000 });
/** The part's top, from the top of the screen, and the URL's hash. */
const where = (page, id) =>
  page.evaluate((id) => ({ top: Math.round(document.getElementById(id).getBoundingClientRect().top), vh: innerHeight, hash: location.hash }), id);
const current = (page) => page.locator('.rail [aria-current]').getAttribute('data-rail-link');
/** Wait for the rail's hash, which it writes once the page has loaded and settled. */
const hashIs = (page, h) => expect.poll(() => page.evaluate(() => location.hash), { timeout: 8000 }).toBe(h);
/** Wait until the part's top has come to rest at the top of the screen. */
const lands = (page, id) => expect.poll(async () => Math.abs((await where(page, id)).top), { timeout: 8000 }).toBeLessThan(4);

test.describe('the rail', () => {
  test('lists every part in scroll order, dated from story.md, and stays off the opening', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const nav = page.locator('nav.rail');
    await expect(nav).toHaveAttribute('aria-label', 'Timeline');
    const links = nav.locator('[data-rail-link]');
    await expect(links).toHaveCount(RAIL.length);
    for (const [i, [id, name, when]] of RAIL.entries()) {
      const a = links.nth(i);
      await expect(a).toHaveAttribute('href', `#${id}`);
      await expect(a.locator('.rail__name')).toHaveText(name);
      await expect(a.locator('.rail__when')).toHaveText(when);
    }
    // Every target exists, in the same order down the page.
    const tops = await page.evaluate((ids) => ids.map((id) => document.getElementById(id).getBoundingClientRect().top + scrollY), RAIL.map((r) => r[0]));
    expect([...tops].sort((a, b) => a - b)).toEqual(tops);
    await expect(page.locator('html')).not.toHaveClass(/rail-on/);
    await expect(nav).toBeHidden();
    await page.evaluate(() => scrollBy(0, innerHeight));
    await expect(page.locator('html')).toHaveClass(/rail-on/, { timeout: 4000 });
  });

  test('a dot glides there, eased, marks itself, and the hash follows without adding history', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the phone opens the list first; covered below');
    await page.goto('/');
    await ready(page);
    await page.evaluate(() => scrollTo(0, innerHeight * 1.2));
    await expect(page.locator('html')).toHaveClass(/rail-on/, { timeout: 4000 });
    await idle(page);
    const length = await page.evaluate(() => history.length);
    const samples = page.evaluate(
      () =>
        new Promise((done) => {
          const ys = [];
          const t0 = performance.now();
          const step = () => {
            ys.push(scrollY);
            if (performance.now() - t0 < 3000) requestAnimationFrame(step);
            else done(ys);
          };
          requestAnimationFrame(step);
        }),
    );
    await page.locator('[data-rail-link="essay"]').click();
    const ys = await samples;
    await lands(page, 'essay');
    await hashIs(page, '#essay');
    expect(await current(page)).toBe('essay');
    await expect(page.locator('.mast__now')).toHaveText('Writing');
    const moving = ys.filter((y, i) => i > 0 && y !== ys[i - 1]).length;
    // A glide, not a cut (a cut moves in one or two frames). The test machine renders the
    // world without a graphics card, with the whole suite running at once, so it can manage
    // only a handful of frames in the glide's second or two; a visitor's browser runs far more.
    expect(moving, 'frames in motion').toBeGreaterThan(4);
    expect([...ys].sort((a, b) => a - b), 'only forward').toEqual(ys);
    const steps = ys.map((y, i) => (i ? y - ys[i - 1] : 0)).filter((d) => d > 0);
    const biggest = Math.max(...steps);
    expect(steps[0]).toBeLessThan(biggest / 2);
    expect(steps[steps.length - 1]).toBeLessThan(biggest / 2);
    // Back up through the page by scrolling: the mark and the hash follow, no new entries.
    await page.locator('[data-rail-link="salesforce"]').click();
    await lands(page, 'salesforce');
    await hashIs(page, '#salesforce');
    expect(await page.evaluate(() => history.length)).toBe(length);
    await page.evaluate(() => scrollTo(0, 0));
    await hashIs(page, '');
  });

  test('on a desktop the names show on hover and on keyboard focus', async ({ page, isMobile }) => {
    test.skip(isMobile, 'hover and keyboard');
    await page.goto('/');
    await ready(page);
    await page.evaluate(() => scrollTo(0, innerHeight * 1.2));
    await expect(page.locator('html')).toHaveClass(/rail-on/, { timeout: 4000 });
    const label = page.locator('[data-rail-link="pinecone"] .rail__label');
    const shown = () => label.evaluate((e) => Number(getComputedStyle(e).opacity));
    expect(await shown()).toBe(0);
    await page.locator('[data-rail-link="pinecone"] .rail__dot').hover();
    await expect.poll(shown).toBe(1);
    await page.mouse.move(900, 450);
    await expect.poll(shown).toBe(0);
    await page.locator('[data-rail-link="dojo"]').focus();
    await expect.poll(shown).toBe(1);
    await page.keyboard.press('Enter');
    await lands(page, 'dojo');
  });

  test('on a phone the Timeline button opens the list; a choice, Escape, or an outside tap closes it', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone');
    await page.goto('/#splunk');
    await ready(page);
    const toggle = page.getByRole('button', { name: 'Timeline' });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const list = page.locator('#rail-list');
    await expect(list).toBeHidden();
    await toggle.tap();
    await expect(list).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await current(page)).toBe('splunk');
    // Targets big enough for a thumb.
    const h = await page.locator('[data-rail-link="workshop"]').evaluate((e) => e.getBoundingClientRect().height);
    expect(h).toBeGreaterThanOrEqual(44);
    await page.locator('[data-rail-link="workshop"]').tap();
    await expect(list).toBeHidden();
    await lands(page, 'workshop');
    await hashIs(page, '#workshop');
    await toggle.tap();
    await expect(list).toBeVisible();
    await page.mouse.click(300, 200);
    await expect(list).toBeHidden();
    // Scrolling away closes it too.
    await toggle.tap();
    await expect(list).toBeVisible();
    await page.evaluate(() => scrollBy(0, innerHeight));
    await expect(list).toBeHidden();
  });

  test('Escape closes the phone list and puts focus back on the button', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone');
    await page.goto('/#pinecone');
    await ready(page);
    const toggle = page.getByRole('button', { name: 'Timeline' });
    await toggle.tap();
    await expect(page.locator('#rail-list')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#rail-list')).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('a URL with a part\'s hash lands there after the loader and keeps the hash', async ({ page }) => {
    for (const id of ['pinecone', 'workshop', 'roots']) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      await ready(page);
      await page.waitForTimeout(700);
      const r = await where(page, id);
      expect(Math.abs(r.top), `#${id} lands at the top`).toBeLessThan(4);
      expect(r.hash).toBe(`#${id}`);
      expect(await current(page)).toBe(id);
    }
  });

  test('with reduced motion the same links jump, and the rail still follows', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await ready(page);
    await page.evaluate(() => document.getElementById('pinecone').scrollIntoView());
    await expect(page.locator('html')).toHaveClass(/rail-on/, { timeout: 4000 });
    await expect.poll(() => current(page)).toBe('pinecone');
    await hashIs(page, '#pinecone');
    await page.evaluate(() => document.querySelector('[data-rail-link="splunk"]').click());
    await lands(page, 'splunk');
    await expect.poll(() => current(page)).toBe('splunk');
  });
});

test.describe('the thread', () => {
  test('its head stays on screen from the Dojo to the whole timeline', async ({ page }) => {
    // Reads the world's own numbers, which only the dev server exposes.
    test.skip(!!process.env.SITE_URL, 'needs the dev server');
    test.setTimeout(300000);
    await page.goto('/');
    await ready(page);
    await page.waitForTimeout(800);
    const L = await page.evaluate(() => window.__story.layout);
    let checked = 0;
    const off = [];
    for (let y = L.breakTop + L.breakH; y < L.overview.top; y += L.vh * 0.15) {
      await page.evaluate((y) => window.__story.lenis.scrollTo(y, { immediate: true, force: true }), y);
      // The cursor glides to its place over a few frames; measure it once it has arrived.
      await page.waitForTimeout(450);
      const h = await page.evaluate(() => window.__story.world.headScreen());
      // The pen fades out at the workshop and the line ends at the compass, so past there
      // it is not drawn and not checked.
      if (!h.shown) continue;
      checked++;
      if (!h.front || Math.abs(h.x) > 1 || Math.abs(h.y) > 1) off.push(Math.round(y));
    }
    expect(checked).toBeGreaterThan(20);
    // A moment at a set's light, while the last of its words is read, may sit just past an edge.
    expect(off.length, `off screen at ${off.join(', ')}`).toBeLessThanOrEqual(Math.ceil(checked * 0.04));
  });
});

test.describe('the whole timeline', () => {
  test('every stop, newest first, each a link back up to its part', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const section = page.locator('#timeline');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('All of it, newest first.');
    const rows = section.locator('.whole__stop a');
    await expect(rows).toHaveCount(WHOLE.length);
    for (const [i, [when, name, id]] of WHOLE.entries()) {
      const a = rows.nth(i);
      await expect(a).toHaveAttribute('href', `#${id}`);
      await expect(a.locator('.whole__when')).toHaveText(when);
      await expect(a.locator('.whole__name')).toHaveText(name);
    }
    // A part with a title shows it; Splunk's is its title in story.md.
    await expect(rows.nth(6).locator('.whole__line')).toHaveText('Getting 60+ writers onto AI, safely.');
    await page.goto('about:blank');
    await page.goto('/#timeline');
    await ready(page);
    await page.waitForTimeout(600);
    await rows.nth(2).click();
    await lands(page, 'pinecone');
  });
});

test.describe('project cards', () => {
  const LINKED = {
    'Builder Signal.': 'https://github.com/andrewyu47/buildersignal',
    'agent-docs-eval.': 'https://github.com/andrewyu47/agent-docs-eval',
    'DocOps Workbench.': 'https://github.com/andrewyu47/pineapple',
    'QuickRamp.': 'https://quickramp.vercel.app',
    'Fold.': 'https://fold-public.vercel.app',
  };
  LINKED['Six hands-on labs'] = 'https://github.com/andrewyu47/launch-day-labs';
  LINKED['making sense of modern mess.'] = 'https://andrewyu3.substack.com/';
  const PLAIN = ['SAGE.', 'A YouTube pipeline'];
  const prefix = 'card';

  {
    test('linked only where something public exists, the whole card the target', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const cards = page.locator('[data-card]');
      await expect(cards).toHaveCount(12);
      for (const [lead, href] of Object.entries(LINKED)) {
        const card = cards.filter({ hasText: lead });
        const a = card.locator('a');
        await expect(a).toHaveCount(1);
        await expect(a).toHaveAttribute('href', href);
        await expect(a).toHaveAttribute('target', '_blank');
        await expect(a).toHaveAttribute('rel', /noopener/);
        await expect(a.locator(`.${prefix}__go`)).toHaveText('↗');
        // The whole card: the link fills it.
        const [cb, ab] = [await card.boundingBox(), await a.boundingBox()];
        expect(Math.abs(cb.width - ab.width)).toBeLessThan(2);
        expect(Math.abs(cb.height - ab.height)).toBeLessThan(2);
      }
      const lesson = cards.filter({ hasText: 'An interactive lesson' }).locator('a');
      await expect(lesson).toHaveAttribute('href', '/lesson/agent-loop');
      await expect(cards.filter({ hasText: 'A launch-day demo of MCP' }).locator('a')).toHaveAttribute('href', '/demo/mcp-skills-tasks');
      expect(await lesson.getAttribute('target')).toBeNull();
      for (const lead of PLAIN) {
        const card = cards.filter({ hasText: lead });
        await expect(card.locator('a')).toHaveCount(0);
        await expect(card.locator(`.${prefix}__go`)).toHaveCount(0);
      }
      // Story.md's words, unchanged: each card reads as its line.
      const texts = await cards.evaluateAll((els) => els.map((e) => [...e.querySelectorAll('p')].map((p) => p.textContent).join(' ')));
      expect(texts.some((t) => t.startsWith('agent-docs-eval. The public version of my Pinecone test.'))).toBe(true);
    });
  }

  test('a linked card shows hover and focus without moving anything', async ({ page, isMobile }) => {
    test.skip(isMobile, 'hover check');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const a = page.locator('[data-card] a').first();
    await a.scrollIntoViewIfNeeded();
    const place = () => a.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return [r.left + scrollX, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10);
    });
    const before = await place();
    const bg = await a.evaluate((e) => getComputedStyle(e).backgroundColor);
    await a.hover();
    await page.waitForTimeout(300);
    expect(await a.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(bg);
    const after = await place();
    after.forEach((v, i) => expect(Math.abs(v - before[i]), 'no layout shift').toBeLessThan(1));
    await a.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    expect(await a.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  });
});

test.describe('/lesson/agent-loop', () => {
  test('steps through a recorded run, switches runs, and checks an answer', async ({ page }) => {
    await page.goto('/lesson/agent-loop');
    await expect(page.locator('h1')).toHaveText('How an agent actually works.');
    const fig = page.locator('figure.al');
    await fig.scrollIntoViewIfNeeded();
    // The figure is an island: wait for it to hydrate before clicking.
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0, { timeout: 10000 });
    const next = fig.locator('[data-next]');
    await expect(next).toBeEnabled({ timeout: 8000 });
    await expect(fig.locator('.al-cap.is-on .al-cap__n')).toHaveText('Step 1 of 6');
    await next.click();
    await next.click();
    await expect(fig.locator('.al-cap.is-on .al-cap__n')).toHaveText('Step 3 of 6');
    await expect(fig.locator('.al-prov')).toContainText('Recorded from the Claude API');
    await fig.getByRole('button', { name: /No (tool )?call/ }).click();
    await expect(fig.locator('.al-cap.is-on .al-cap__n')).toHaveText(/Step 1 of \d/);
    const check = page.locator('[data-ck]').first();
    await check.getByRole('button', { name: 'All three' }).click();
    await expect(check).toHaveAttribute('data-state', 'right');
    await expect(check.locator('[data-when="right"]')).toBeVisible();
    await expect(page.locator('a[href="/#more"]')).toHaveCount(1);
  });
});
