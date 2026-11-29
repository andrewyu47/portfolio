/**
 * The timeline's motion: the loader, smooth scrolling, the sideways track, the year ruler,
 * the masthead's stop name, and the 3D world behind it.
 *
 * The page still scrolls down. A tall section holds a pinned screen, and every pixel
 * scrolled down moves the track one pixel left, so the wheel, a trackpad, the keyboard
 * and a swipe all work the way they always do. Left and right arrows step a column at a
 * time, a sideways swipe or trackpad gesture moves along too, and tabbing to a link
 * brings it into view.
 *
 * With reduced motion this sets nothing up: the page stays a still vertical read, and
 * only the masthead follows along. If WebGL is missing or the world fails to build, the
 * track still runs over the stops' own grounds.
 */
import Lenis from 'lenis';
import type { TimelineWorld, TLayout } from './world';
import { initSound, SceneTrack, type Scene } from '../sound';
import { initPineChart, pineTag } from '../pine';

const TIMEOUT = 4500;
const FIRST_YEAR = 2012;
const LAST_YEAR = 2026;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

const docTop = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function start() {
  const root = document.documentElement;
  const motion = root.classList.contains('motion');
  const tl = document.querySelector<HTMLElement>('[data-tl]')!;
  const pin = document.querySelector<HTMLElement>('[data-pin]')!;
  const track = document.querySelector<HTMLElement>('[data-track]')!;
  const stops = [...track.querySelectorAll<HTMLElement>('[data-stop]')];
  const nowEl = document.querySelector<HTMLElement>('.mast__now');

  // ---------- Sound and the playable chart (with or without motion) ----------
  // Each stop with a scene has its own sound; the paper stops share one.
  const sound = initSound();
  const soundTrack = new SceneTrack();
  const sceneOf = (s: HTMLElement) => (s.dataset.scene ?? 'paper') as Scene;
  let world: TimelineWorld | null = null;
  const chart = initPineChart((st, value, hover) => {
    world?.setPine(st.model, st.cond);
    // A mouse sweeping across rows or bars plays one note where it rests, not one per row.
    sound.tone(value, hover);
  });

  // ---------- Still: a vertical page ----------
  if (!motion) {
    let busy = false;
    let lastNow = '';
    const measureSound = () => {
      const vh = window.innerHeight;
      soundTrack.set(
        stops.map((s) => ({ scene: sceneOf(s), start: docTop(s), end: docTop(s) + s.offsetHeight })),
        vh * 0.2,
        vh * 0.6,
      );
    };
    const update = () => {
      busy = false;
      const y = window.scrollY;
      const probe = y + window.innerHeight * 0.35;
      const at = (py: number) => stops.find((s) => py >= docTop(s) && py < docTop(s) + s.offsetHeight);
      const now = at(probe)?.dataset.now ?? '';
      if (nowEl && now !== lastNow) nowEl.textContent = lastNow = now;
      const ground = at(y + 30)?.dataset.ground ?? 'paper';
      if (root.dataset.ground !== ground) root.dataset.ground = ground;
      soundTrack.at(sound, y + window.innerHeight * 0.5);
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
      onScroll();
    });
    measureSound();
    update();
    return;
  }

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // ---------- Videos: one at a time, and never off screen ----------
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
  const trackTask = <T>(p: Promise<T>) => {
    tasks.push(p);
    p.finally(() => {
      done++;
      bar?.style.setProperty('--p', String(done / tasks.length));
    }).catch(() => {});
    return p;
  };
  if (document.fonts) {
    for (const face of ['300 1em "Literata Story"', 'italic 300 1em "Literata Story"', '560 1em "Anybody Story"']) trackTask(document.fonts.load(face));
  }
  document.querySelectorAll<HTMLImageElement>('img[data-poster]').forEach((img) => trackTask(img.decode().catch(() => {})));

  const canvas = document.querySelector<HTMLCanvasElement>('[data-world]');
  const mobile = window.innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const worldPromise: Promise<TimelineWorld | null> =
    canvas && hasWebGL()
      ? trackTask(
          import('./world')
            .then((m) => m.createWorld(canvas, { mobile }))
            .catch((err) => {
              console.warn('3D world unavailable:', err);
              return null;
            }),
        )
      : Promise.resolve(null);

  let builtWorld: TimelineWorld | null = null;
  worldPromise.then((w) => (builtWorld = w));
  let timedOut = false;
  const timeout = new Promise((r) => setTimeout(() => ((timedOut = true), r(null)), TIMEOUT));

  const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, gestureOrientation: 'both' });

  Promise.race([Promise.allSettled(tasks), timeout]).then(async () => {
    const w = timedOut ? builtWorld : await worldPromise;
    root.classList.add('tl-on');
    if (w) {
      world = w;
      root.classList.add('tl-gl');
      if (chart) w.setPine(chart.state.model, chart.state.cond);
    }
    measure();
    lenis.resize();
    lenis.scrollTo(0, { immediate: true, force: true });
    if (world) {
      world.warm();
      world.frame(0, 0);
    }
    lastS = -1;
    bar?.style.setProperty('--p', '1');
    setTimeout(() => {
      root.classList.add('tl-ready');
      setTimeout(() => loaderEl?.remove(), 1100);
    }, 260);
    requestAnimationFrame(tick);
  });

  // ---------- Layout ----------
  const strip = document.querySelector<HTMLElement>('[data-ruler-strip]');
  const progressEl = document.querySelector<HTMLElement>('[data-progress]');
  const threadEl = track.querySelector<HTMLElement>('[data-thread]');
  const cols = [...track.querySelectorAll<HTMLElement>('.tl-col')];
  let vw = 0;
  let vh = 0;
  let trip = 0;
  let tlTop = 0;
  let stopRanges: { left: number; right: number; now: string; ground: string }[] = [];
  let colLefts: number[] = [];
  /** Points on the ruler: each dated stop holds its year flat across its own columns. */
  let anchors: { x: number; year: number }[] = [];
  /** The label a dated stop gives its own year ("July 2024"), shown by the needle. */
  let yearLabels = new Map<number, string>();
  let ticks: { year: number; el: HTMLElement }[] = [];
  let layout: TLayout | null = null;
  /** Travel where the paper starts and ends tipping back, and where it flies back. */
  let liftA = 0;
  let liftB = 0;
  let retA = 0;
  let retB = 0;
  /** Extra arrow-key stops: the middle of the lift and of the return. */
  let gapStops: number[] = [];

  const offsetIn = (el: Element) => el.getBoundingClientRect().left - track.getBoundingClientRect().left;

  function measure() {
    vw = document.documentElement.clientWidth;
    vh = pin.offsetHeight || window.innerHeight;
    track.style.transform = 'translate3d(0,0,0)';
    const trackW = track.scrollWidth;
    trip = Math.max(0, trackW - vw);
    tl.style.height = `${trip + vh}px`;
    tlTop = docTop(tl);

    stopRanges = stops.map((s) => {
      const left = offsetIn(s);
      return { left, right: left + s.offsetWidth, now: s.dataset.now ?? '', ground: s.dataset.ground ?? 'paper' };
    });
    // Sound follows the middle of the screen along the track.
    soundTrack.set(
      stops.map((s, i) => ({ scene: sceneOf(s), start: stopRanges[i].left, end: stopRanges[i].right })),
      vw * 0.1,
      vw * 0.6,
    );
    colLefts = cols.map((c) => offsetIn(c)).sort((a, b) => a - b);

    // The ruler reads the needle at the screen's middle. A dated stop holds its year from
    // when its first column nears the middle until its stage is mostly past; the years in
    // between are spread over the stretch from one stop to the next.
    anchors = [];
    yearLabels = new Map();
    for (const s of stops) {
      if (!s.dataset.at) continue;
      const year = Number(s.dataset.at);
      const fx = offsetIn(s.querySelector('.tl-col') ?? s);
      const a = fx - vw * 0.1;
      const b = Math.max(a, offsetIn(s) + s.offsetWidth - vw * 0.35);
      anchors.push({ x: a, year }, { x: b, year });
      const label = s.querySelector('.tl-year')?.textContent?.trim();
      if (!yearLabels.has(year)) yearLabels.set(year, label && /\d{4}$/.test(label) ? label : String(Math.floor(year)));
    }
    anchors.sort((p, q) => p.x - q.x);

    // The lift starts while the Workday column is still on screen and ends as Splunk's
    // first words come in; the return starts while the last cards are still in view.
    const lift = track.querySelector<HTMLElement>('[data-gap="lift"]');
    const ret = track.querySelector<HTMLElement>('[data-gap="return"]');
    if (lift && ret) {
      const liftL = offsetIn(lift);
      const retL = offsetIn(ret);
      liftA = Math.max(0, liftL - vw * 0.5);
      liftB = Math.max(liftA + 1, liftL + lift.offsetWidth - vw * 0.45);
      retA = retL - vw * 0.9;
      retB = Math.max(retA + 1, retL + ret.offsetWidth - vw * 0.55);
      gapStops = lift.offsetWidth > 0 ? [(liftA + liftB) / 2, (retA + retB) / 2] : [];
    }
    buildRuler();

    // The dotted thread runs from the first dot to where the paper lifts.
    const dot = track.querySelector<HTMLElement>('.stop--early .tl-dot');
    if (threadEl && dot && lift) {
      const x0 = offsetIn(dot) + dot.offsetWidth / 2;
      threadEl.style.left = `${x0}px`;
      threadEl.style.width = `${Math.max(0, offsetIn(lift) - x0)}px`;
      threadEl.style.top = `${dot.getBoundingClientRect().top - track.getBoundingClientRect().top + dot.offsetHeight / 2}px`;
    }

    if (world && lift && ret) {
      layout = {
        vw,
        vh,
        trip,
        liftA,
        liftB,
        retA,
        retB,
        scenes: stops
          .filter((s) => s.dataset.scene)
          .map((s) => {
            const left = offsetIn(s);
            const stage = s.querySelector<HTMLElement>('[data-stage]')!;
            const b = offsetIn(stage) + stage.offsetWidth / 2 - vw / 2;
            // Pinecone's bars stand under its chart, so they are in view while it is played.
            const chartCol = s.querySelector<HTMLElement>('.tl-col--chart');
            const at = chartCol ? offsetIn(chartCol) + chartCol.offsetWidth / 2 - vw / 2 : undefined;
            return { name: s.dataset.scene!, left, start: left - vw, a: s.dataset.scene === 'more' ? left : left - vw * 0.3, b, at };
          }),
      };
      world.setLayout(layout);
    }
    lastS = -1;
  }

  /** Track x of a moment in time, and the moment at a track x, read off the dated stops. */
  function xOfYear(year: number) {
    if (!anchors.length) return 0;
    if (year <= anchors[0].year) return anchors[0].x;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (b.year === a.year) continue;
      if (year <= b.year) return a.x + ((year - a.year) / (b.year - a.year)) * (b.x - a.x);
    }
    return anchors[anchors.length - 1].x;
  }
  function yearAtX(x: number): number | null {
    if (!anchors.length || x < anchors[0].x - vw * 0.35) return null;
    if (x <= anchors[0].x) return anchors[0].year;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (x <= b.x) return b.x === a.x ? b.year : a.year + ((x - a.x) / (b.x - a.x)) * (b.year - a.year);
    }
    return anchors[anchors.length - 1].year;
  }

  function buildRuler() {
    if (!strip) return;
    strip.textContent = '';
    ticks = [];
    const frag = document.createDocumentFragment();
    // Spans: the Workday years and the Splunk years, with the essay and the workshop inside them.
    const span = (name: string, from: number, to: number | null) => {
      const x0 = xOfYear(from);
      const x1 = to === null ? track.scrollWidth : xOfYear(to);
      if (!(x1 > x0)) return;
      const band = document.createElement('span');
      band.className = 'tl-band';
      band.style.transform = `translateX(${x0.toFixed(1)}px)`;
      band.style.width = `${(x1 - x0).toFixed(1)}px`;
      const every = Math.max(320, vw * 0.9);
      for (let at = 0; at < x1 - x0 - 120; at += every) {
        const l = document.createElement('span');
        l.className = 'tl-band__label';
        l.style.left = `${at}px`;
        l.textContent = name;
        band.append(l);
      }
      frag.append(band);
    };
    const yearOf = (id: string) => Number(document.getElementById(id)?.dataset.at ?? NaN);
    span('Workday', yearOf('workday'), yearOf('splunk'));
    span('Splunk', yearOf('splunk'), yearOf('pinecone'));
    span('Salesforce', yearOf('salesforce'), null);
    // The dated moments that fall between whole years ("July 2024") get a tick and a label of their own.
    const seen = new Set<string>();
    for (const [year, label] of yearLabels) {
      if (Number.isInteger(year) || seen.has(label)) continue;
      seen.add(label);
      const el = document.createElement('span');
      el.className = 'tl-tick tl-tick--event';
      el.style.transform = `translateX(${xOfYear(year).toFixed(1)}px)`;
      const l = document.createElement('span');
      l.className = 'tl-tick__label';
      l.textContent = label;
      el.append(l);
      frag.append(el);
    }
    for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
      const el = document.createElement('span');
      el.className = 'tl-tick tl-tick--year';
      el.style.transform = `translateX(${xOfYear(y).toFixed(1)}px)`;
      const label = document.createElement('span');
      label.className = 'tl-tick__label';
      label.textContent = String(y);
      el.append(label);
      frag.append(el);
      ticks.push({ year: y, el });
      if (y === LAST_YEAR) break;
      for (let k = 1; k < 4; k++) {
        const minor = document.createElement('span');
        minor.className = 'tl-tick';
        minor.style.transform = `translateX(${xOfYear(y + k / 4).toFixed(1)}px)`;
        frag.append(minor);
      }
    }
    strip.append(frag);
    lastYear = null;
  }

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!root.classList.contains('tl-on')) return;
      const p = trip ? clamp(window.scrollY - tlTop, 0, trip) / trip : 0;
      measure();
      lenis.resize();
      lenis.scrollTo(tlTop + p * trip, { immediate: true, force: true });
      world?.invalidate();
    }, 140);
  };
  window.addEventListener('resize', onResize);
  document.fonts?.ready.then(onResize);

  // ---------- Getting around ----------
  const goTo = (s: number, immediate = false) => lenis.scrollTo(tlTop + clamp(s, 0, trip), immediate ? { immediate: true, force: true } : { duration: 0.9 });
  const travel = () => clamp(window.scrollY - tlTop, 0, trip);

  // Arrows step one column at a time (down and up do the same as right and left, since
  // the page moves sideways), with a stop in the middle of the lift and of the return.
  window.addEventListener('keydown', (e) => {
    if (!root.classList.contains('tl-on') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!fwd && !back) return;
    const t = e.target as HTMLElement;
    if (t.closest('video, input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    const margin = vw * 0.08;
    const s = travel();
    const targets = [...colLefts.map((x) => x - margin), ...gapStops].sort((a, b) => a - b);
    const target = fwd ? targets.find((x) => x > s + 8) : [...targets].reverse().find((x) => x < s - 8);
    goTo(target === undefined ? (fwd ? trip : 0) : target);
  });

  // Tabbing to a link or a player off to the side brings it into view.
  track.addEventListener('focusin', (e) => {
    if (!root.classList.contains('tl-on')) return;
    const r = (e.target as HTMLElement).getBoundingClientRect();
    if (r.left >= 0 && r.right <= vw) return;
    goTo(travel() + r.left - vw * 0.12, true);
  });

  // A sideways swipe moves along the track too (a downward one already does).
  let touchX = 0;
  let touchY = 0;
  let sideways: boolean | null = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
      sideways = null;
    },
    { passive: true },
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      if (!root.classList.contains('tl-on')) return;
      const x = e.touches[0].clientX;
      const y = e.touches[0].clientY;
      if (sideways === null && Math.hypot(x - touchX, y - touchY) > 8) sideways = Math.abs(x - touchX) > Math.abs(y - touchY);
      if (sideways) window.scrollBy(0, (touchX - x) * 1.15);
      touchX = x;
      touchY = y;
    },
    { passive: true },
  );

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lenis.stop();
    else {
      lenis.start();
      world?.invalidate();
    }
  });

  // ---------- Loop ----------
  let lastS = -1;
  let lastNow: string | null = null;
  let lastGround = '';
  let lastYear: number | null | undefined = undefined;
  let lastNowLabel = '';
  let lastLift = '';
  const yearNowEl = document.querySelector<HTMLElement>('[data-year-now]');

  function tick(t: number) {
    requestAnimationFrame(tick);
    lenis.raf(t);
    if (document.hidden) return;
    const s = travel();

    if (s !== lastS) {
      const x = `translate3d(${(-s).toFixed(1)}px,0,0)`;
      track.style.transform = x;
      if (strip) strip.style.transform = x;
      progressEl?.style.setProperty('--p', trip ? (s / trip).toFixed(4) : '0');

      const center = s + vw / 2;
      const stop = stopRanges.find((r) => center >= r.left && center < r.right);
      const now = stop?.now ?? '';
      if (now !== lastNow && nowEl) {
        nowEl.textContent = now;
        lastNow = now;
      }
      const yf = yearAtX(center);
      const year = yf === null ? null : Math.floor(yf + 1e-6);
      if (year !== lastYear) {
        for (const tk of ticks) tk.el.classList.toggle('is-now', tk.year === year);
        lastYear = year;
      }
      // By the needle: the stop's own date while you are at a stop, else the year you are passing.
      const nowLabel = yf === null ? '' : (yearLabels.get(yf) ?? String(year));
      if (nowLabel !== lastNowLabel && yearNowEl) {
        yearNowEl.textContent = lastNowLabel = nowLabel;
      }
      // The early years fade as the paper tips back under them.
      if (world) {
        const lp = clamp((s - liftA) / Math.max(1, (liftB - liftA) * 0.8), 0, 1);
        const lv = lp.toFixed(3);
        if (lv !== lastLift) track.style.setProperty('--lift', (lastLift = lv));
      }
      let ground: string;
      if (world) ground = world.ground(s);
      else ground = stopRanges.find((r) => s + 40 >= r.left && s + 40 < r.right)?.ground ?? lastGround ?? 'paper';
      if (ground !== lastGround) {
        root.dataset.ground = ground;
        lastGround = ground;
      }
    }
    lastS = s;
    world?.frame(s, t / 1000);
    playPine();
    // Every frame, sound on or off: it only stores the position until sound is live, so
    // turning sound on mid-page starts from the right scene.
    soundTrack.at(sound, s + vw / 2);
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
  const skipPick = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, input, label, video, [data-chart], .mast, .tl-views, .tl-ruler');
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
}
