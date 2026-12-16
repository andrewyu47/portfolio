/**
 * The home page's motion: the loader, smooth scrolling, reveals, the sideways cards,
 * the masthead's section name, and the 3D world.
 *
 * With reduced motion this only marks everything as revealed and returns: no loader,
 * no Lenis, no WebGL. If WebGL is missing or the world fails to build, the page keeps
 * its still grounds (paper, dusk, paper) and everything else still works.
 */
import Lenis from 'lenis';
import { initRail } from './rail';
import type { Layout, World } from './world';
import { currentVariant } from '../../lib/palettes';
import { initSound, SceneTrack, type Scene } from '../sound';
import { initPineChart, pineTag } from '../pine';

const TIMEOUT = 4500;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const docTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

export function start() {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const reveals = [...document.querySelectorAll<HTMLElement>('.reveal, .act__title')];
  const acts = [...document.querySelectorAll<HTMLElement>('.act')];
  // The vertical timeline at the right edge (rail.ts): measured with the layout, told the scroll.
  const timeline = initRail();

  // ---------- Sound and the playable chart (with or without motion) ----------
  // Each scene of the world has its own sound; the page's own parts, in order, say which
  // one plays where. The paper parts (the opening, where I come from, the end) share one.
  const sound = initSound();
  const soundTrack = new SceneTrack();
  function measureSound() {
    const vh = window.innerHeight;
    const parts = [...document.querySelectorAll<HTMLElement>('main > [data-scene], main > section[data-ground="paper"]')]
      .map((el) => ({ scene: (el.dataset.scene ?? 'paper') as Scene, start: docTop(el), end: docTop(el) + el.offsetHeight }))
      .sort((a, b) => a.start - b.start);
    soundTrack.set(parts, vh * 0.2, vh * 0.6);
  }
  let world: World | null = null;
  const chart = initPineChart((s, value, hover) => {
    world?.setPine(s.model, s.cond);
    // A mouse sweeping across rows or bars plays one note where it rests, not one per row.
    sound.tone(value, hover);
  });

  if (!motion) {
    reveals.forEach((el) => el.classList.add('in'));
    acts.forEach((el) => el.classList.add('is-on'));
    root.classList.add('is-ready');
    // Still page, but the masthead still follows the ground under it and names the section.
    const nowLabel = document.querySelector<HTMLElement>('.mast__now');
    const sections = [...document.querySelectorAll<HTMLElement>('section[data-now]')];
    const papers = [...document.querySelectorAll<HTMLElement>('[data-ground="paper"]')].filter((el) => el !== root);
    let busy = false;
    const update = () => {
      busy = false;
      const y = window.scrollY;
      const probe = y + window.innerHeight * 0.35;
      const now = sections.find((s) => probe >= docTop(s) && probe < docTop(s) + s.offsetHeight)?.dataset.now ?? '';
      if (nowLabel && nowLabel.textContent !== now) nowLabel.textContent = now;
      const mastY = y + 30;
      const ground = papers.some((s) => mastY >= docTop(s) && mastY < docTop(s) + s.offsetHeight) ? 'paper' : 'dusk';
      if (root.dataset.ground !== ground) root.dataset.ground = ground;
      soundTrack.at(sound, y + window.innerHeight * 0.5);
      timeline?.at(y, window.innerHeight);
    };
    const onScroll = () => {
      if (!busy) {
        busy = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => {
      measureSound();
      timeline?.measure();
      onScroll();
    });
    measureSound();
    timeline?.measure();
    update();
    return;
  }

  // The layout changes once the 3D world is in (tall stages, the break, the return), so the
  // browser's own jump to a #hash, or back to an old scroll spot, would land in the wrong
  // place. The page does that jump itself once the layout is final (see landOnHash).
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // ---------- Reveals ----------
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        seen.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  );
  reveals.forEach((el) => seen.observe(el));
  const onStage = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.closest('.act')?.classList.add('is-on');
    },
    { threshold: 0 , rootMargin: '0px 0px -30% 0px' },
  );
  document.querySelectorAll('[data-stage]').forEach((el) => onStage.observe(el));

  // A video that scrolls out of view stops, so two never talk over each other.
  const videos = [...document.querySelectorAll('video')];
  const offscreen = new IntersectionObserver((entries) => {
    for (const e of entries) if (!e.isIntersecting) (e.target as HTMLVideoElement).pause();
  });
  videos.forEach((v) => {
    offscreen.observe(v);
    v.addEventListener('play', () => videos.forEach((o) => o !== v && o.pause()));
  });

  // ---------- Loader ----------
  const bar = document.querySelector<HTMLElement>('[data-loader-bar]');
  const loaderEl = document.querySelector<HTMLElement>('[data-loader]');
  let done = 0;
  const tasks: Promise<unknown>[] = [];
  const track = <T>(p: Promise<T>) => {
    tasks.push(p);
    p.finally(() => {
      done++;
      bar?.style.setProperty('--p', String(done / tasks.length));
    }).catch(() => {});
    return p;
  };

  if (document.fonts) {
    for (const face of ['400 1em "Geist Deck"', '300 1em "Unbounded Deck"', '500 1em "Unbounded Deck"']) {
      track(document.fonts.load(face));
    }
  }
  document.querySelectorAll<HTMLImageElement>('img[data-poster]').forEach((img) => track(img.decode().catch(() => {})));
  for (const src of ['/media/dojo-capstone-kickoff-poster.jpg']) {
    const img = new Image();
    img.src = src;
    track(img.decode().catch(() => {}));
  }

  const canvas = document.querySelector<HTMLCanvasElement>('[data-world]');
  const mobile = window.innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const worldPromise: Promise<World | null> =
    canvas && hasWebGL()
      ? track(
          import('./world')
            .then((m) => {
              const w = m.createWorld(canvas, { mobile });
              // The world's changes (a fold, a drop, the climb) get their sounds.
              w.onCue((kind) => sound.cue(kind));
              return w;
            })
            .catch((err) => {
              console.warn('3D world unavailable:', err);
              return null;
            }),
        )
      : Promise.resolve(null);

  let builtWorld: World | null = null;
  worldPromise.then((w) => (builtWorld = w));
  let timedOut = false;
  const timeout = new Promise((r) => setTimeout(() => ((timedOut = true), r(null)), TIMEOUT));

  Promise.race([Promise.allSettled(tasks), timeout]).then(async () => {
    // On a timeout, use the world only if it is already built; never wait on it.
    const w = timedOut ? builtWorld : await worldPromise;
    if (w) {
      world = w;
      root.classList.add('gl');
      if (chart) w.setPine(chart.state.model, chart.state.cond);
    }
    setupRail();
    measure();
    if (world) {
      // Shaders, buffers and textures get ready behind the loader; never wait more than a second.
      await Promise.race([world.warm().catch(() => {}), new Promise((r) => setTimeout(r, 1000))]);
      world.frame(window.scrollY, 0);
    }
    landOnHash();
    bar?.style.setProperty('--p', '1');
    setTimeout(() => {
      root.classList.add('is-ready');
      // The opener's pull-back runs 1.8s (home.css, .is-ready .loader).
      setTimeout(() => loaderEl?.remove(), 2000);
    }, 260);
  });

  // ---------- Smooth scroll ----------
  // Lenis's own 0.1: one smoothing over the wheel's steps and the trackpad's momentum, soft
  // enough that the camera, which follows the scroll exactly, never moves in steps.
  const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    // The skip link keeps the browser's own behavior: it moves keyboard focus into the page.
    if (a.classList.contains('skip')) return;
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href')!;
      const target = id === '#top' ? 0 : document.querySelector<HTMLElement>(id);
      if (target === null) return;
      e.preventDefault();
      // A glide, not a cut, so the camera passes through the scenes in between: longer for a
      // longer trip, never so long that it drags.
      // The place is measured here, against the real scroll position: Lenis measures an
      // element against its own record of the scroll, which can drift on a touch screen.
      const to = target === 0 ? 0 : Math.round(docTop(target));
      const dist = Math.abs(to - window.scrollY);
      lenis.scrollTo(to, {
        duration: Math.min(2.6, Math.max(1.2, 0.9 + (dist / window.innerHeight) * 0.08)),
        // Eased in and out, so it leaves gently, picks up speed, and settles.
        easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
        // Something above can still settle by a few pixels during the trip (a late image, a
        // font): look again on arrival and finish the last bit, so it lands on the part.
        onComplete: () => {
          if (target === 0) return;
          const now = Math.round(docTop(target));
          if (Math.abs(now - window.scrollY) > 1) lenis.scrollTo(now, { duration: 0.35 });
        },
      });
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    });
  });

  /** Arriving at /#pinecone (an old link redirects there): go to that section, now that the layout is final. */
  function landOnHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id && id !== 'top' ? document.getElementById(id) : null;
    lenis.resize(); // the page just grew; without this Lenis would stop at the old length
    const y = target ? Math.round(docTop(target)) : 0;
    if (Math.abs(window.scrollY - y) > 1) lenis.scrollTo(y, { immediate: true, force: true });
    if (world) world.frame(window.scrollY, 0);
  }

  // ---------- Sideways cards ----------
  const more = document.querySelector<HTMLElement>('[data-more]');
  const rail = more?.querySelector<HTMLElement>('[data-track]');
  const cards = rail ? [...rail.querySelectorAll<HTMLElement>('.card')] : [];
  let cardMid: number[] = [];
  let trip = 0;
  function setupRail() {
    if (!more || !rail) return;
    more.classList.add('is-rail');
  }
  function sizeRail() {
    if (!more || !rail || !more.classList.contains('is-rail')) return;
    more.style.height = '';
    trip = Math.max(0, rail.scrollWidth - window.innerWidth);
    if (trip < 40) {
      more.classList.remove('is-rail');
      trip = 0;
      return;
    }
    more.style.height = `${window.innerHeight + trip}px`;
    cardMid = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
  }

  /** As the cards travel left, each one rises toward the middle of the screen and tilts with its travel, like paper on a draft. */
  function swayCards(x: number) {
    const vw = window.innerWidth;
    for (let i = 0; i < cards.length; i++) {
      const n = Math.max(-1.4, Math.min(1.4, (cardMid[i] + x - vw / 2) / (vw / 2)));
      cards[i].style.transform = `translate3d(0, ${(n * n * 34).toFixed(1)}px, 0) rotate(${(n * 2.2).toFixed(2)}deg)`;
    }
  }

  // ---------- The paper's picture of the opening ----------
  /**
   * Draws the opening as it looks at the first pixel of the break (scrollY = breakTop) onto
   * the 3D paper sheet: the words where they sit and the portrait in its arch. The sheet
   * then tips back carrying the page you were just reading.
   */
  function paperPicture(breakTop: number) {
    const opening = document.querySelector<HTMLElement>('.opening');
    if (!opening) return undefined;
    const ops: ((g: CanvasRenderingContext2D) => void)[] = [];
    const vh = window.innerHeight;
    const shift = window.scrollY - breakTop; // viewport y now, to viewport y at the break
    const shown = (el: Element) => getComputedStyle(el).display !== 'none';
    const inView = (top: number, h: number) => top < vh && top + h > 0;

    const img = opening.querySelector<HTMLImageElement>('.opening__portrait img');
    if (img && img.complete && img.naturalWidth && shown(img)) {
      const r = img.getBoundingClientRect();
      const x = r.left;
      const y = r.top + shift;
      if (inView(y, r.height)) {
        const { width: w, height: h } = r;
        ops.push((g) => {
          const iw = img.naturalWidth;
          const ih = img.naturalHeight;
          const k = Math.max(w / iw, h / ih);
          const sw = w / k;
          const sh = h / k;
          g.save();
          g.beginPath();
          g.roundRect(x, y, w, h, [w / 2, w / 2, 4, 4]);
          g.clip();
          g.filter = 'saturate(0.88) sepia(0.08)';
          g.drawImage(img, (iw - sw) * 0.5, (ih - sh) * 0.3, sw, sh, x, y, w, h);
          g.restore();
        });
      }
    }

    const walker = document.createTreeWalker(opening, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || !node.textContent?.trim() || !shown(el)) continue;
      const cs = getComputedStyle(el);
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const text = node.textContent;
      const range = document.createRange();
      const re = /\S+/g;
      for (let m = re.exec(text); m; m = re.exec(text)) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const top = r.top + shift;
        // A word the screen's top edge cuts through (it sits under the masthead's paper band
        // then) is left off, or the tipping sheet would carry it sliced in half along its edge.
        if (!inView(top, r.height) || top < 0) continue;
        const word = m[0];
        const left = r.left;
        ops.push((g) => {
          g.font = font;
          g.fillStyle = cs.color;
          if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
          const mt = g.measureText(word);
          const ascent = mt.fontBoundingBoxAscent ?? mt.actualBoundingBoxAscent;
          const descent = mt.fontBoundingBoxDescent ?? mt.actualBoundingBoxDescent;
          g.textBaseline = 'alphabetic';
          g.fillText(word, left, top + (r.height - (ascent + descent)) / 2 + ascent);
        });
      }
    }

    return (g: CanvasRenderingContext2D, k: number) => {
      g.save();
      g.scale(k, k);
      ops.forEach((op) => op(g));
      g.restore();
    };
  }

  // ---------- The whole timeline over the world ----------
  // Its section is where the camera climbs over the whole thread (world.ts overview). A stop
  // in its list, pointed at or focused, lights that set's light on the thread below.
  const whole = document.getElementById('timeline');
  const NODE_FOR: Record<string, string> = { roots: 'start', dojo: 'dojo', salesforce: 'sales', pinecone: 'pine', splunk: 'splunk', essay: 'essay', workshop: 'workshop', livestream: 'workshop' };
  whole?.querySelectorAll<HTMLAnchorElement>('.whole__stop a').forEach((a) => {
    const node = NODE_FOR[a.hash.slice(1)];
    if (!node) return;
    const on = () => world?.focus(node);
    const off = () => world?.focus(null);
    a.addEventListener('pointerenter', on);
    a.addEventListener('focus', on);
    a.addEventListener('pointerleave', off);
    a.addEventListener('blur', off);
  });
  // The other way: pointing at a set on the tree lights it and marks its stop in the list,
  // and a click goes to that part (Andrew). Only while the whole tree is in view, and never
  // over the list's own links, which do their own pointing.
  const HASH_FOR: Record<string, string> = { start: 'roots', dojo: 'dojo', sales: 'salesforce', pine: 'pinecone', splunk: 'splunk', essay: 'essay', workshop: 'workshop', more: 'more' };
  let pointed: string | null = null;
  const stopLinks = (node: string) =>
    [...(whole?.querySelectorAll<HTMLAnchorElement>('.whole__stop a') ?? [])].filter((a) => NODE_FOR[a.hash.slice(1)] === node && !(node === 'workshop' && a.hash === '#livestream'));
  const point = (node: string | null) => {
    if (node === pointed) return;
    pointed = node;
    whole?.querySelectorAll('.whole__stop a.is-pointed').forEach((a) => a.classList.remove('is-pointed'));
    if (node) stopLinks(node).forEach((a) => a.classList.add('is-pointed'));
    root.classList.toggle('is-pointing-stop', !!node);
    world?.focus(node);
  };
  const overList = (t: EventTarget | null) => t instanceof Element && !!t.closest('.whole__stop a, a, button, input, select, textarea, video');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!world || e.pointerType === 'touch') return;
      if (overList(e.target)) {
        if (pointed) point(null);
        return;
      }
      point(world.pickStop(e.clientX, e.clientY));
    },
    { passive: true },
  );
  window.addEventListener('click', (e) => {
    if (!world || overList(e.target)) return;
    const node = world.pickStop(e.clientX, e.clientY);
    if (!node) return;
    const link = stopLinks(node)[0] ?? document.querySelector<HTMLAnchorElement>(`a[href="#${HASH_FOR[node]}"]`);
    if (!link) return;
    e.preventDefault();
    point(null);
    link.click();
  });

  // ---------- Layout ----------
  let layout: Layout | null = null;
  let moreTop = 0;
  const nowEl = document.querySelector<HTMLElement>('[data-now]');
  const nowSections = [...document.querySelectorAll<HTMLElement>('section[data-now]')];
  let nowRanges: { top: number; bottom: number; label: string }[] = [];
  let paperRanges: { top: number; bottom: number }[] = [];

  let devMeasures = 0;
  function measure() {
    if (import.meta.env.DEV) devMeasures++;
    sizeRail();
    const vh = window.innerHeight;
    const breakEl = document.querySelector<HTMLElement>('[data-break]')!;
    const returnEl = document.querySelector<HTMLElement>('[data-return]')!;
    // The paper stays flat until the opening's last line has scrolled up under the masthead,
    // on any screen, so no word is squashed while it can still be read. (Andrew, twice: a
    // tip that starts with the words still on screen reads as the page compressing too early.)
    // Set before anything else is measured.
    if (world) {
      const opening = document.querySelector<HTMLElement>('.opening');
      // The fold waits for the last thing on the paper: the recent project's links when it is
      // there (it sits under the opening), otherwise the opening's last line.
      const last = document.querySelector<HTMLElement>('.opening [data-fold-after]') ?? document.querySelector<HTMLElement>('.opening__more p:last-child');
      const mastH = document.querySelector<HTMLElement>('.mast')?.offsetHeight ?? 70;
      if (opening && last) {
        const want = docTop(last) + last.offsetHeight - mastH - (docTop(opening) + opening.offsetHeight);
        const px = `${Math.round(Math.min(0, want))}px`;
        if (breakEl.style.marginTop !== px) breakEl.style.marginTop = px;
      }
    }
    moreTop = more ? docTop(more) : 0;
    nowRanges = nowSections.map((s) => ({ top: docTop(s), bottom: docTop(s) + s.offsetHeight, label: s.dataset.now || '' }));
    paperRanges = [...document.querySelectorAll<HTMLElement>('[data-ground="paper"]')]
      .filter((el) => el !== root)
      .map((s) => ({ top: docTop(s), bottom: docTop(s) + s.offsetHeight }));
    const breakTop = docTop(breakEl);
    layout = {
      vh,
      drawPaper: world ? paperPicture(breakTop) : undefined,
      breakTop,
      breakH: breakEl.offsetHeight,
      acts: acts.map((a) => {
        const stage = a.querySelector<HTMLElement>('[data-stage]')!;
        const top = docTop(a);
        const bottom = top + a.offsetHeight;
        // The camera leaves for the next set once the act's last block (its videos, say) has
        // passed above 60% of the screen, or, where the act ends on the chart that plays the 3D
        // bars, once the chart's middle is a little past the middle of the screen, so the set
        // stays behind the words and pictures that belong to it. Never earlier than 1.7 screens
        // before the act ends, never later than one.
        // Where the act has the chart that plays the 3D bars, the bars stand while the chart is
        // on screen (a hover lights them), peel apart once it has scrolled up out of view, and
        // the camera leaves after that (Andrew).
        const chartEl = a.querySelector<HTMLElement>('[data-chart]');
        const hold = a.querySelector<HTMLElement>('.act__body')?.lastElementChild as HTMLElement | null;
        const peel = chartEl ? docTop(chartEl) + chartEl.offsetHeight - vh * 0.3 : undefined;
        const at = Math.max(!hold ? bottom : docTop(hold) + hold.offsetHeight - vh * 0.6, peel !== undefined ? peel + vh * 0.6 : -Infinity);
        const leave = Math.min(bottom - vh * (chartEl ? 0.3 : 1), Math.max(bottom - vh * 1.7, at));
        return { scene: a.dataset.scene!, top, bottom, stageTop: docTop(stage), stageH: stage.offsetHeight, leave, peel };
      }),
      more: more ? { top: moreTop, trip, bottom: moreTop + more.offsetHeight } : undefined,
      overview: whole ? { top: docTop(whole), bottom: docTop(whole) + whole.offsetHeight } : undefined,
      returnTop: docTop(returnEl),
      returnH: returnEl.offsetHeight,
    };
    world?.setLayout(layout);
    measureSound();
    timeline?.measure();
  }

  // ---------- The 3D bars, played ----------
  // A mouse over a bar picks its condition; a click or tap on a ghost bar switches to
  // the other model too. Picking happens once a frame, in the loop, never per event.
  const tagOut = new Float32Array(3);
  const showTag = chart ? pineTag(chart) : null;
  let pointerX = 0;
  let pointerY = 0;
  let pointerMoved = false;
  let overBar = false;
  const skipPick = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, input, label, video, [data-chart], .mast, .rail');
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerMoved = !skipPick(e.target);
    },
    { passive: true },
  );
  document.addEventListener('click', (e) => {
    if (!world || !chart || skipPick(e.target)) return;
    const hit = world.pickPine(e.clientX, e.clientY);
    if (hit < 0) return;
    const { model } = chart.state;
    if (hit >= 4) chart.set(1 - model, hit - 4);
    else chart.set(model, hit);
  });
  function playPine() {
    if (!world || !chart) return;
    if (pointerMoved) {
      pointerMoved = false;
      const hit = world.pickPine(pointerX, pointerY);
      if (hit >= 0) chart.set(chart.state.model, hit % 4, true);
      if (hit >= 0 !== overBar) {
        overBar = hit >= 0;
        root.classList.toggle('pine-hover', overBar);
      }
    }
    world.pineTagAt(tagOut);
    showTag?.(tagOut[2] > 0, tagOut[0], tagOut[1]);
  }

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      measure();
      world?.invalidate();
    }, 120);
  };
  window.addEventListener('resize', onResize);
  new ResizeObserver(onResize).observe(document.getElementById('main')!);
  document.fonts?.ready.then(onResize);

  // ---------- Colors ----------
  // The masthead control changed the theme or mode (Page.astro). The world recolors in
  // place, and the paper's picture of the opening is drawn again in the new colors.
  document.addEventListener('palettechange', () => {
    if (!world) return;
    world.setPalette(currentVariant());
    measure();
    world.invalidate();
  });

  // ---------- Adaptive quality ----------
  // Watches the time between frames while the world is drawing. The quickest frames give the
  // screen's own rhythm (60 or 120 a second); when more than one frame in seven of the last
  // sixty runs half again as long as that, the world drops a quality step and the count restarts.
  const gaps: number[] = [];
  let lastDrawn = 0;
  let beat = Infinity;
  function watchFrames(t: number, drew: boolean) {
    const gap = t - lastDrawn;
    lastDrawn = drew ? t : 0;
    if (!drew || !world || gap === t || gap > 250) return; // idle, first frame, or a tab switch
    gaps.push(gap);
    if (gaps.length < 60) return;
    const sorted = [...gaps].sort((a, b) => a - b);
    // No screen runs slower than 60 a second, so a steady 30 still counts as slow.
    beat = Math.min(beat, Math.max(6, sorted[6]), 1000 / 60);
    const slow = gaps.filter((g) => g > beat * 1.5).length;
    gaps.length = 0;
    if (slow > 8) world.degrade();
  }

  // ---------- Loop ----------
  let lastFolded = false;
  let lastLanded = false;
  let lastNow = '';
  let lastGround = '';
  let lastShade = false;
  let shadeNow = -1;
  let nowTimer = 0;
  let lastClear = false;
  let bandNow = -1;
  const titleIn = acts.map(() => -1);
  function tick(t: number) {
    lenis.raf(t);
    const y = window.scrollY;
    const vh = window.innerHeight;

    if (rail && trip > 0 && y > moreTop - vh && y < moreTop + trip + vh) {
      const p = Math.min(1, Math.max(0, (y - moreTop) / trip));
      const x = -p * trip;
      rail.style.setProperty('--x', `${x.toFixed(1)}px`);
      swayCards(x);
    }

    if (world && layout && !document.hidden) {
      const drew = world.frame(y, t / 1000);
      watchFrames(t, drew);
      playPine();
      // From the first pixel of the fold, the 3D sheet carries the opening, so the page hides its copy.
      const folded = y > layout.breakTop;
      if (folded !== lastFolded) {
        root.classList.toggle('folded', folded);
        lastFolded = folded;
      }
      // Once the returning sheet covers the screen, the page puts down its own flat copy of it.
      const landed = y >= layout.returnTop + layout.returnH - vh - 1;
      if (landed !== lastLanded) {
        root.classList.toggle('landed', landed);
        lastLanded = landed;
      }
    }

    // Each act's title rises into place with the scroll: its words come in, one after another,
    // while the stage climbs from the bottom of the screen to near the top (--in, 0 to 1).
    if (layout && world) {
      for (let i = 0; i < acts.length; i++) {
        const a = layout.acts[i];
        if (!a) continue;
        const p = Math.min(1, Math.max(0, (vh * 0.85 - (a.stageTop - y)) / (vh * 0.7)));
        const v = Math.round(p * p * (3 - 2 * p) * 1000) / 1000;
        if (v !== titleIn[i]) {
          acts[i].style.setProperty('--in', String(v));
          titleIn[i] = v;
        }
      }
    }

    // The section's name in the masthead fades out, changes, and fades back in.
    const probe = y + vh * 0.35;
    const now = nowRanges.find((r) => probe >= r.top && probe < r.bottom)?.label ?? '';
    if (now !== lastNow && nowEl) {
      lastNow = now;
      nowEl.classList.add('is-changing');
      clearTimeout(nowTimer);
      nowTimer = window.setTimeout(() => {
        nowEl.textContent = lastNow;
        nowEl.classList.remove('is-changing');
      }, 160);
    }
    const mastY = y + 30;
    const ground = world ? world.ground(y) : paperRanges.some((r) => mastY >= r.top && mastY < r.bottom) ? 'paper' : 'dusk';
    if (ground !== lastGround) {
      root.dataset.ground = ground;
      lastGround = ground;
    }
    // The masthead's band follows the sheet's edge frame by frame (world.ts band()).
    const bandV = world ? Math.round(world.band(y) * 100) / 100 : 1;
    if (bandV !== bandNow) {
      root.style.setProperty('--band', String(bandV));
      bandNow = bandV;
    }
    lastClear = bandV < 0.5;
    // The reading shade comes up with the scroll while the paper is landing, before the first
    // title arrives, and goes with the scroll as the paper sets out to return, so it never lies
    // over the returning sheet as a grey band.
    let shadeV = 0;
    if (world && layout) {
      const on = (y - (layout.breakTop + (layout.breakH - vh) * 0.45)) / (vh * 0.25);
      const retFrom = layout.returnTop - vh * 0.7;
      const off = (y - retFrom) / Math.max(1, (layout.returnTop + layout.returnH - vh - retFrom) * 0.3);
      const k = Math.min(1, Math.max(0, on)) * (1 - Math.min(1, Math.max(0, off)));
      shadeV = Math.round(k * k * (3 - 2 * k) * 100) / 100;
    }
    if (shadeV !== shadeNow) {
      root.style.setProperty('--shade', String(shadeV));
      shadeNow = shadeV;
    }
    const shade = shadeV > 0;
    if (shade !== lastShade) {
      root.classList.toggle('shade', shade);
      lastShade = shade;
    }
    // Every frame, sound on or off: it only stores the position until sound is live, so
    // turning sound on mid-page starts from the right scene.
    soundTrack.at(sound, y + vh * 0.5);
    timeline?.at(y, vh);
    // Dev only: what the motion recorder reads each frame (never in a production build).
    if (import.meta.env.DEV) {
      const w = window as unknown as { __story?: unknown; __storyLog?: unknown[] };
      const c = world?.camera.position;
      const m = world?.camera.matrixWorld.elements;
      w.__story = { lenis, layout, measures: devMeasures, world };
      w.__storyLog?.push({
        t, y, v: lenis.velocity, now, ground, folded: lastFolded, landed: lastLanded, shade: lastShade, clear: lastClear, measures: devMeasures,
        cam: c ? [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)] : null,
        dir: m ? [-m[8], -m[9], -m[10]].map((n) => +n.toFixed(7)) : null,
      });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
