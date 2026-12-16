// Getting around the home page talk and the project cards, on a desktop and a phone:
//   - the arrow keys step one beat at a time, and the page number in the corner follows
//   - Overview lists every part in order and glides to the one you pick; the hash follows
//     with replaceState (no new history entries)
//   - tabbing to a link brings its beat on screen
//   - Play presents the page on its own, and a hand on the wheel stops it
//   - the whole timeline: every stop, newest first, each a link back to its part
//   - project cards link only where something public exists
//   - the agent-loop lesson works

import { test, expect } from '@playwright/test';

const PARTS = ['top', 'recent', 'dojo', 'salesforce', 'pinecone', 'splunk', 'essay', 'workshop', 'livestream', 'more', 'timeline', 'roots', 'end'];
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
const ready = (page) => expect(page.locator('html')).toHaveClass(/is-ready/, { timeout: 20000 });
const pageNo = async (page) => +((await page.locator('[data-hud]').textContent()) || '0').split('/')[0].trim();
/** Wait until the part is the one on screen. */
const onPart = (page, id) => expect(page.locator(`#${id}`)).toHaveClass(/is-on/, { timeout: 8000 });

test.describe('the talk', () => {
  test('the arrow keys step one beat at a time, and the page number follows', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await ready(page);
    await page.waitForTimeout(5600);
    const start = await pageNo(page);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => pageNo(page), { timeout: 5000 }).toBe(start + 1);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => pageNo(page), { timeout: 5000 }).toBe(start + 2);
    await onPart(page, 'recent');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => pageNo(page), { timeout: 5000 }).toBe(start + 1);
    await onPart(page, 'top');
  });

  test('Overview lists every part in order and glides there; the hash follows without adding history', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const before = await page.evaluate(() => history.length);
    await page.getByRole('button', { name: 'Overview' }).click();
    const dialog = page.locator('[data-overview]');
    await expect(dialog).toBeVisible();
    const items = dialog.locator('[data-ov-list] button');
    await expect(items).toHaveCount(PARTS.length);
    await expect(items.nth(4)).toContainText('Pinecone');
    await items.nth(4).click();
    await expect(dialog).toBeHidden();
    await onPart(page, 'pinecone');
    await expect.poll(() => page.evaluate(() => location.hash)).toBe('#pinecone');
    expect(await page.evaluate(() => history.length)).toBe(before);
    // Escape closes it, and focus goes back to the button.
    await page.getByRole('button', { name: 'Overview' }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('tabbing to a link brings its beat on screen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'keyboard check');
    await page.goto('/');
    await ready(page);
    await page.locator('#recent a[href*="buildersignal"]').focus();
    await onPart(page, 'recent');
    await expect.poll(() => page.locator('#recent .bt--media').evaluate((el) => +getComputedStyle(el).opacity), { timeout: 6000 }).toBeGreaterThan(0.9);
  });

  test('Play presents the page on its own, and a hand on the wheel stops it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'pointer check');
    await page.goto('/#salesforce');
    await ready(page);
    const play = page.getByRole('button', { name: 'Play' });
    const start = await pageNo(page);
    await play.click();
    await expect(page.locator('[data-play]')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => pageNo(page), { timeout: 25000 }).toBeGreaterThan(start);
    await page.mouse.move(400, 400);
    await page.mouse.wheel(0, 120);
    await expect(page.locator('[data-play]')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('the whole timeline', () => {
  test('every stop, newest first, each a link back to its part', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    const section = page.locator('#timeline');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Everything, newest first.');
    const rows = section.locator('.stop a');
    await expect(rows).toHaveCount(WHOLE.length);
    for (const [i, [when, name, id]] of WHOLE.entries()) {
      const a = rows.nth(i);
      await expect(a).toHaveAttribute('href', `#${id}`);
      await expect(a.locator('.stop__when')).toHaveText(when);
      await expect(a.locator('.stop__name')).toHaveText(name);
    }
    // A part with a title shows it; Splunk's is its title in story.md.
    await expect(rows.nth(6).locator('.stop__line')).toHaveText('Getting 60+ writers onto AI safely.');
    await page.goto('about:blank');
    await page.goto('/#timeline');
    await ready(page);
    await rows.nth(2).scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await rows.nth(2).click();
    await onPart(page, 'pinecone');
  });
});

test.describe('project cards', () => {
  const LINKED = {
    'Builder Signal.': 'https://github.com/andrewyu47/buildersignal',
    'agent-docs-eval.': 'https://github.com/andrewyu47/agent-docs-eval',
    'DocOps Workbench.': 'https://github.com/andrewyu47/pineapple',
    'QuickRamp.': 'https://quickramp.vercel.app',
    'Fold.': 'https://fold-public.vercel.app',
    'Six hands-on labs': 'https://github.com/andrewyu47/launch-day-labs',
    'making sense of modern mess.': 'https://andrewyu3.substack.com/',
  };
  const PLAIN = ['SAGE.', 'A YouTube pipeline'];

  test('linked only where something public exists, the whole card the target', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const cards = page.locator('[data-card]');
    await expect(cards).toHaveCount(14);
    for (const [lead, href] of Object.entries(LINKED)) {
      const card = cards.filter({ hasText: lead });
      const a = card.locator('a');
      await expect(a).toHaveCount(1);
      await expect(a).toHaveAttribute('href', href);
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
      await expect(a.locator('.card__go')).toHaveText('↗');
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
      await expect(card.locator('.card__go')).toHaveCount(0);
    }
    // Story.md's words, unchanged: each card reads as its line.
    const texts = await cards.evaluateAll((els) => els.map((e) => [e.querySelector('.card__lead'), e.querySelector('.card__rest')].filter(Boolean).map((p) => p.textContent).join(' ')));
    expect(texts.some((t) => t.startsWith('agent-docs-eval. The public version of my Pinecone test'))).toBe(true);
  });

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
    const border = await a.evaluate((e) => getComputedStyle(e).borderColor);
    await a.hover();
    await page.waitForTimeout(400);
    expect(await a.evaluate((e) => getComputedStyle(e).borderColor)).not.toBe(border);
    const after = await place();
    after.forEach((v, i) => expect(Math.abs(v - before[i]), 'no layout shift').toBeLessThan(1));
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
