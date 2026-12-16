/**
 * The talk's controls: the arrow keys step beats, Play makes the page present itself,
 * Overview lists every scene, the speaker turns the score on, and the half-moon (wired in
 * Page.astro) switches to day, where the world is drawn on paper.
 *
 * Keys (never while typing, and never with a modifier): Right or Left arrow for the next or
 * previous beat, A to play or pause, O for the overview, M for sound.
 */
import { E, REDUCED, clamp } from './core.js';

const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};

export class UI {
  constructor({ talk, audio, sections }) {
    this.talk = talk; this.audio = audio; this.sections = sections;
    this.root = document.documentElement;
    this.glideTo = null; this.autoWait = 0; this.lastId = null;
    this.soundBtn = document.querySelector('[data-sound-toggle]');
    this.playBtn = document.querySelector('[data-play]');
    this.ovBtn = document.querySelector('[data-ov-open]');
    this.ov = document.querySelector('[data-overview]');
    this.nowEl = document.querySelector('[data-now]');
    this.cueEl = document.querySelector('[data-cue]');
  }

  /** The page without the world still gets its sound switch hidden (there is nothing to hear). */
  initFlat() {
    if (this.soundBtn) this.soundBtn.hidden = true;
  }

  init() {
    const t = this.talk;
    // Sound: off until clicked; a choice to have it on is remembered and starts on the first gesture.
    if (this.soundBtn) {
      const want = store.get('sound') === 'on';
      this.soundBtn.setAttribute('aria-pressed', String(want));
      if (want) {
        const go = () => { if (this.soundBtn.getAttribute('aria-pressed') === 'true') this.sound(true); removeEventListener('pointerdown', go); removeEventListener('keydown', go); };
        addEventListener('pointerdown', go); addEventListener('keydown', go);
      }
      this.soundBtn.addEventListener('click', () => this.sound(this.soundBtn.getAttribute('aria-pressed') !== 'true'));
    }
    // Day and night: Page.astro owns the switch and tells us when it changes.
    this.setDay(this.root.dataset.mode === 'light', true);
    document.addEventListener('palettechange', () => this.setDay(this.root.dataset.mode === 'light'));
    // Play.
    this.playBtn?.addEventListener('click', () => this.play(!t.auto));
    if (REDUCED && this.playBtn) this.playBtn.hidden = true;
    // Overview.
    this.buildOverview();
    this.ovBtn?.addEventListener('click', () => this.overview(true));
    this.ov?.querySelector('[data-ov-close]')?.addEventListener('click', () => this.overview(false));
    this.ov?.addEventListener('click', (e) => { if (e.target === this.ov) this.overview(false); });
    // Keys.
    addEventListener('keydown', (e) => this.key(e));
    // Any hand on the page stops autoplay and any glide.
    const stop = () => { this.glideTo = null; if (t.auto) this.play(false); };
    addEventListener('wheel', stop, { passive: true });
    addEventListener('touchstart', stop, { passive: true });
    // Keyboard focus moves the talk to the beat that holds the focused link or player. Focus
    // that comes with a press of the mouse or a finger is left alone: moving the page under a
    // pointer between press and release would turn the click into a miss.
    addEventListener('pointerdown', () => { this.pressed = performance.now(); }, true);
    document.addEventListener('focusin', (e) => { if (performance.now() - (this.pressed || -1e4) > 800) this.focus(e.target); });
    // Links to a part of the page (the timeline's stops) glide there instead of jumping.
    document.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      const i = this.sections.findIndex((s) => '#' + s.id === a.getAttribute('href'));
      if (i < 0) return;
      e.preventDefault(); this.play(false); this.go(i, 0);
    });
    // Videos: dim the world and duck the score while one plays; only one plays at a time.
    for (const v of document.querySelectorAll('.sc video')) {
      v.addEventListener('play', () => {
        for (const o of document.querySelectorAll('.sc video')) if (o !== v) o.pause();
        t.dim = 1; this.audio?.duck(true); if (t.auto) this.play(false);
      });
      const off = () => { if (![...document.querySelectorAll('.sc video')].some((o) => !o.paused)) { t.dim = 0; this.audio?.duck(false); } };
      v.addEventListener('pause', off); v.addEventListener('ended', off);
    }
    // First scroll hides the cue.
    addEventListener('scroll', () => { if (scrollY > 30) this.cue(false); }, { passive: true });
  }

  sound(on) {
    this.soundBtn?.setAttribute('aria-pressed', String(on));
    this.soundBtn?.setAttribute('data-live', String(on));
    store.set('sound', on ? 'on' : null);
    if (on) { this.audio.enable(); this.talk.music(); } else this.audio.disable();
  }

  setDay(on, instant = false) {
    const t = this.talk;
    if (!t) return;
    t.dayTarget = on ? 1 : 0;
    if (instant) t.day = t.dayTarget;
    for (const r of t.R) if (r.inst) r.inst.setDay?.(on);
    t.dirty = true;
  }

  cue(on) { this.cueEl?.classList.toggle('is-on', on && scrollY < 30); }

  /** Glide the page to a scroll position (instant with reduced motion). */
  glide(y, dur = 0.95) {
    if (REDUCED) { scrollTo(0, y); return; }
    this.glideTo = { y0: scrollY, y, t: 0, dur: Math.max(0.35, Math.min(1.6, dur * (0.6 + Math.abs(y - scrollY) / innerHeight * 0.25))) };
  }
  go(i, b = 0) { this.talk.measure(); this.glide(this.talk.yOf(i, b)); }
  step(dir) {
    const t = this.talk, s = dir > 0 ? t.nextStop() : t.prevStop();
    if (s) this.go(s.i, s.b);
  }

  play(on) {
    const t = this.talk;
    t.auto = on;
    this.playBtn?.setAttribute('aria-pressed', String(on));
    if (this.playBtn) this.playBtn.textContent = on ? 'Pause' : 'Play';
    this.autoWait = 0;
    if (on && !t.nextStop()) this.go(0, 0);
  }

  tick(dt) {
    const g = this.glideTo;
    if (g) {
      g.t += dt;
      const p = clamp(g.t / g.dur);
      scrollTo(0, g.y0 + (g.y - g.y0) * E.io3(p));
      if (p >= 1) this.glideTo = null;
    }
    const t = this.talk;
    if (t && t.auto && !this.glideTo && !t.tr && t.cur >= 0) {
      const r = t.R[t.cur];
      if (r.s.since[r.s.beat] >= t.autoTime(r, r.s.beat)) {
        const nx = t.nextStop();
        if (nx) this.go(nx.i, nx.b); else this.play(false);
      }
    }
  }

  moved(info) {
    if (!info) return;
    if (this.nowEl) {
      const sec = this.sections[info.i];
      const label = sec.querySelector('.R')?.textContent || '';
      this.nowEl.textContent = info.i === 0 ? '' : label;
    }
    if (info.id !== this.lastId) {
      this.lastId = info.id;
      const id = this.sections[info.i].id;
      const hash = id === 'top' ? '' : '#' + id;
      if (location.hash !== hash) history.replaceState(history.state, '', hash || location.pathname + location.search);
      for (const b of this.ovItems || []) b.setAttribute('aria-current', String(b.dataset.i === String(info.i)));
    }
  }

  key(e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target;
    if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test(tg.tagName))) return;
    if (this.ov?.open) return;
    const k = e.key;
    if (k === 'ArrowRight') { e.preventDefault(); this.play(false); this.step(1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); this.play(false); this.step(-1); }
    else if (k === 'a' || k === 'A') { if (!REDUCED) this.play(!this.talk.auto); }
    else if (k === 'o' || k === 'O') this.overview(true);
    else if (k === 'm' || k === 'M') this.sound(this.soundBtn?.getAttribute('aria-pressed') !== 'true');
    else if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(k)) { this.glideTo = null; if (this.talk.auto) this.play(false); }
  }

  focus(el) {
    const t = this.talk;
    if (!t || !el || !el.closest) return;
    const bt = el.closest('.bt'), sec = el.closest('.sc');
    if (!bt || !sec || el.closest('[data-overview]')) return;
    const i = this.sections.indexOf(sec), b = +bt.dataset.b || 0;
    // A part that flows (the cards, the timeline) scrolls like any page: the browser brings a
    // focused link into view itself. Only pinned parts need moving to the right beat.
    if (i < 0 || t.R[i].flow) return;
    const at = t.locate(scrollY);
    const to = bt.dataset.to != null ? +bt.dataset.to : b;
    if (at.i === i && at.beat >= b && at.beat <= to) return;
    t.measure();
    if (REDUCED) scrollTo(0, t.yOf(i, b)); else { scrollTo(0, t.yOf(i, b)); }
  }

  buildOverview() {
    const list = this.ov?.querySelector('[data-ov-list]');
    if (!list) return;
    this.ovItems = this.sections.map((sec, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.dataset.i = String(i);
      const eyebrow = sec.querySelector('.bt .R')?.textContent?.trim();
      const head = sec.querySelector('h1, h2')?.textContent?.trim() || sec.getAttribute('aria-label') || '';
      b.innerHTML = '<b></b><strong></strong><span></span>';
      b.querySelector('b').textContent = String(i + 1).padStart(2, '0');
      b.querySelector('strong').textContent = eyebrow || head;
      b.querySelector('span').textContent = eyebrow ? head : '';
      b.addEventListener('click', () => { this.overview(false); this.play(false); this.go(i, 0); });
      li.append(b); list.append(li);
      return b;
    });
  }
  overview(on) {
    if (!this.ov) return;
    if (on && !this.ov.open) { this.play(false); this.ov.showModal(); const cur = this.ovItems?.find((b) => b.getAttribute('aria-current') === 'true'); (cur || this.ovItems?.[0])?.focus(); }
    else if (!on && this.ov.open) { this.ov.close(); this.ovBtn?.focus({ preventScroll: true }); }
  }
}
