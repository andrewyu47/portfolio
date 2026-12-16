/**
 * The rail's behavior (src/components/story/Rail.astro), with or without motion. main.ts
 * calls measure() whenever the layout changes and at() with the scroll position, once a
 * frame with motion and once a scroll without it. The rail never reads the layout itself
 * while you scroll.
 *
 * - The part you are in is the one under a point a third of the way down the screen (the
 *   same point the masthead's section name uses). Its dot is marked aria-current, and the
 *   line fills to it, then on through the part as you read (--p, 0 to 1).
 * - The URL's hash follows you (#pinecone), with replaceState so Back still leaves the
 *   page, and it clears on the opening. A shared link lands where you were.
 * - The rail comes in once the opening is half scrolled away.
 * - On a phone, the Timeline button opens the list; Escape, a click outside it, a
 *   choice, or scrolling away closes it.
 * The glide to a chosen part is main.ts's, shared with every other #link on the page.
 */

type Range = { id: string; top: number };

const docTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

export type Rail = { measure(): void; at(y: number, vh: number): void };

export function initRail(): Rail | null {
  const root = document.documentElement;
  const found = document.querySelector<HTMLElement>('[data-rail]');
  if (!found) return null;
  const nav: HTMLElement = found;
  const links = [...nav.querySelectorAll<HTMLAnchorElement>('[data-rail-link]')];
  const toggle = nav.querySelector<HTMLButtonElement>('[data-rail-toggle]');
  const parts = links.map((a) => document.getElementById(a.dataset.railLink!)).filter((el): el is HTMLElement => !!el);
  let ranges: Range[] = [];
  let end = 0;
  let current = -2;
  let fill = -1;
  let shown = false;
  // Where the page was when the phone's list opened: scrolling a third of a screen away
  // from there closes it, so it never rides along over the page.
  let openedAt = -1;
  let lastY = 0;
  // The hash is left alone until the page has loaded and landed: before that the browser,
  // or main.ts, is still taking you to the hash the page was opened with.
  let armed = false;
  const arm = () =>
    window.setTimeout(() => {
      armed = true;
      // Without motion nothing calls at() until the next scroll, so write it down now.
      if (current >= 0) setHash(ranges[current].id);
    }, 300);
  if (document.readyState === 'complete') arm();
  else window.addEventListener('load', arm, { once: true });

  function measure() {
    ranges = parts.map((el) => ({ id: el.id, top: docTop(el) }));
    const last = parts[parts.length - 1];
    end = last ? docTop(last) + last.offsetHeight : 0;
  }

  function setHash(id: string) {
    if (!armed || !root.classList.contains('is-ready')) return;
    const want = id ? `#${id}` : '';
    if (location.hash === want) return;
    history.replaceState(history.state, '', `${location.pathname}${location.search}${want}`);
  }

  function at(y: number, vh: number) {
    lastY = y;
    if (openedAt >= 0 && Math.abs(y - openedAt) > vh / 3) close(false);
    if (!ranges.length) return;
    const probe = y + vh * 0.35;
    let i = -1;
    for (let k = 0; k < ranges.length; k++) if (probe >= ranges[k].top) i = k;
    let p = 0;
    if (i >= 0) {
      const from = ranges[i].top;
      const to = ranges[i + 1]?.top ?? end;
      const f = Math.min(1, Math.max(0, (probe - from) / Math.max(1, to - from)));
      p = ranges.length > 1 ? Math.min(1, (i + f) / (ranges.length - 1)) : 1;
    }
    const pv = Math.round(p * 1000) / 1000;
    if (pv !== fill) {
      nav.style.setProperty('--p', String(pv));
      fill = pv;
    }
    if (i !== current) {
      current = i;
      links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
      setHash(i >= 0 ? ranges[i].id : '');
    } else if (i >= 0 && location.hash !== `#${ranges[i].id}`) {
      // The loader just finished on a part: write it down now.
      setHash(ranges[i].id);
    }
    const show = y > vh * 0.5;
    if (show !== shown) {
      shown = show;
      root.classList.toggle('rail-on', show);
      if (!show) close(false);
    }
  }

  // ---------- The phone's Timeline button ----------
  function open() {
    nav.classList.add('is-open');
    openedAt = lastY;
    toggle?.setAttribute('aria-expanded', 'true');
  }
  function close(focusToggle: boolean) {
    openedAt = -1;
    if (!nav.classList.contains('is-open')) return;
    nav.classList.remove('is-open');
    toggle?.setAttribute('aria-expanded', 'false');
    if (focusToggle) toggle?.focus();
  }
  toggle?.addEventListener('click', () => (nav.classList.contains('is-open') ? close(false) : open()));
  links.forEach((a) => a.addEventListener('click', () => close(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) close(true);
  });
  document.addEventListener('pointerdown', (e) => {
    if (nav.classList.contains('is-open') && !nav.contains(e.target as Node)) close(false);
  });

  return { measure, at };
}
