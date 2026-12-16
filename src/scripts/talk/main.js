/**
 * Boot for the talk: build the first scenes behind the opener slide, run the opener, then
 * hand the page to the scroll. Scenes further on are built in idle time.
 *
 * ?render=1 turns the animation loop off and exposes window.__talk for tools that step the
 * clock and take screenshots (tools/talk-shots.mjs).
 */
import { RENDER, REDUCED } from './core.js';
import { Talk, view } from './engine.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { SCENES } from './scenes/index.js';

const frame = () => new Promise((f) => requestAnimationFrame(() => f()));

/** True when WebGL is drawn by a software rasterizer instead of a GPU. */
function softwareGL() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Basic Render|Software Rasterizer/i.test(name);
  } catch { return false; }
}
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 60));

export async function start() {
  const root = document.documentElement;
  const loader = document.querySelector('[data-loader]');
  const bar = document.querySelector('[data-loader-bar]');
  const sections = [...document.querySelectorAll('.sc[data-scene]')];
  const progress = (f) => { if (bar) bar.style.width = Math.round(f * 100) + '%'; };
  const flat = (why) => {
    if (why) console.warn('talk: showing the page without the world.', why);
    root.classList.remove('talk', 'world', 'is-opening');
    root.classList.add('flat', 'is-ready');
    loader?.classList.add('is-gone');
    new UI({ talk: null, audio: null, sections }).initFlat();
  };
  if (!root.classList.contains('world')) return flat();

  // A browser drawing WebGL in software (no usable GPU: some VMs and remote desktops) would
  // run the talk at a few frames a second. It gets the flowing page over a still world.
  if (!RENDER && softwareGL()) root.classList.remove('talk', 'is-opening');

  const defs = sections.map((el) => SCENES[el.dataset.scene]);
  const missing = sections.filter((el, i) => !defs[i]).map((el) => el.dataset.scene);
  if (missing.length) return flat(new Error('no scene for ' + missing.join(', ')));
  progress(0.12);

  const audio = new Sound();
  let ui = null;
  const talk = new Talk({
    defs, sections, audio,
    canvas: document.querySelector('[data-gl]'),
    fx: document.querySelector('[data-fx]'),
    hud: document.querySelector('[data-hud]'),
    onMove: (info) => ui && ui.moved(info),
  });
  try { talk.initGL(); } catch (e) { return flat(e); }
  talk.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); flat(new Error('WebGL context lost')); }, { once: true });
  ui = new UI({ talk, audio, sections });
  talk.measure();

  // A link to a part of the page (#dojo) lands there and skips the opener.
  const hashed = location.hash ? sections.findIndex((s) => s.id === decodeURIComponent(location.hash.slice(1))) : -1;
  const first = hashed > 0 ? hashed : 0;
  const opening = first === 0 && !talk.still && scrollY < 40 && !RENDER;
  // Scenes draw words onto canvases, so give the web fonts a moment to arrive first.
  await Promise.race([document.fonts?.ready, new Promise((f) => setTimeout(f, 1500))]);
  progress(0.3);
  try {
    // The opener copies the loading slide onto its 3D slide, so build it while the loader is up.
    talk.ensure(0);
    if (RENDER) loader?.remove();
    talk.ensure(first); progress(0.55); await frame();
    if (talk.R[first + 1]) { talk.ensure(first + 1); progress(0.85); await frame(); }
  } catch (e) { return flat(e); }
  progress(1);

  if (first > 0) scrollTo(0, talk.yOf(first, 0));
  talk.go(first, { instant: true });
  if (opening) root.classList.add('is-opening');
  addEventListener('resize', () => talk.resize());
  new ResizeObserver(() => talk.measure()).observe(document.body);
  ui.init();

  // Draw the first frame under the loader, then let the loader go: the 3D slide underneath matches it.
  talk.follow(scrollY); talk.step(0); talk.render();
  await frame();
  loader?.classList.add('is-gone');
  root.classList.add('is-ready');
  if (opening) setTimeout(() => { root.classList.remove('is-opening'); ui.cue(true); }, 5200);
  else ui.cue(false);

  // Build every other scene when the browser has a moment, nearest first.
  const order = talk.R.map((r) => r.i).sort((a, b) => Math.abs(a - first) - Math.abs(b - first));
  const buildNext = () => {
    const r = order.map((i) => talk.R[i]).find((x) => !x.inst);
    if (!r) return;
    try { talk.ensure(r.i); } catch (e) { console.warn('talk: scene failed to build', r.def.id, e); }
    idle(buildNext);
  };
  setTimeout(() => idle(buildNext), opening ? 2400 : 300);

  if (RENDER) return exposeForTools(talk, ui);

  let last = performance.now(), stillT = 0;
  let failures = 0;
  const loop = (now) => {
    // The next frame is asked for first, so one bad frame cannot stop the talk.
    requestAnimationFrame(loop);
    try { frameOnce(now); } catch (e) { if (failures++ < 3) console.warn('talk: frame failed', e); }
  };
  const frameOnce = (now) => {
    // A long frame advances the clock by at most a tenth of a second, so a stall never jumps a scene.
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    ui.tick(dt);
    talk.follow(scrollY);
    if (talk.still) {
      // Reduced motion: a still picture, redrawn when something changed, and now and then
      // so photos that finish loading appear.
      stillT += dt;
      if (talk.dirty || talk.day !== talk.dayTarget || stillT > 0.5) { talk.step(0); talk.render(); talk.dirty = false; stillT = 0; }
    } else {
      talk.step(dt);
      talk.render();
      talk.pace(dt * 1000);
    }
  };
  requestAnimationFrame(loop);
}

/** For screenshot tools: step the virtual clock to any beat of any scene. */
function exposeForTools(talk, ui) {
  window.__talk = {
    view,
    timeline: () => talk.R.map((r) => ({ id: r.def.id, flow: r.flow, beats: r.def.beats.map((b, i) => +talk.autoTime(r, i).toFixed(2)), tr: r.def.enterDur || 1.25 })),
    info: () => talk.info(),
    build: () => talk.R.map((r) => { try { return { id: r.def.id, ms: Math.round(talk.ensure(r.i).buildMs || 0) }; } catch (e) { console.error('talk: scene failed to build', r.def.id, e.message); return { id: r.def.id, ms: -1 }; } }),
    day: (on) => { ui.setDay(!!on, true); },
    shot(id, beat = 0, secs = 3, fps = 30) {
      const i = talk.R.findIndex((r) => r.def.id === id);
      if (i < 0) throw new Error('no scene ' + id);
      talk.ensure(i); talk.measure();
      scrollTo(0, talk.yOf(i, beat)); talk.measure();
      if (talk.tr) talk.finishTr();
      if (talk.cur !== i) talk.go(i, { beat, instant: true });
      const r = talk.R[i];
      r.reset(beat); r.inst.enter?.(r.s);
      const at = talk.locate(scrollY); r.s.f = at.f; r.s.fb = at.fb;
      const n = Math.max(1, Math.round(secs * fps));
      for (let k = 0; k < n; k++) talk.step(1 / fps);
      talk.render();
      return talk.info();
    },
  };
  window.ready = true;
}
