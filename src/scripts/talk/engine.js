/**
 * The engine of the talk. The home page is a presentation that scrolling drives: each
 * <section class="sc"> in the page is a scene, each `.bt` block in it is a beat (a click
 * in a slide deck). Scrolling past a beat moves two things at once: the scene's 3D picture
 * animates toward its next pose, and the beat's words rise into place.
 *
 * Pieces, in order:
 *   view mapping   world point to screen pixel, for chrome drawn over the picture
 *   chrome         editor selection boxes, a cursor, mono tags (the deck's visual joke)
 *   Words          the word-by-word reveal of each section's text, driven by the clock
 *   TalkPass       draws one scene (or two, mid-transition), grades it, and transitions
 *   Run            one scene's state: which beat, and how far along each beat is
 *   Talk           reads the scroll, picks the scene and beat, steps time, autoplay, HUD
 *
 * Scenes are plain objects (src/scripts/talk/scenes/*.js): { id, look, music, enterWith,
 * day, beats: [{ dur, sfx, music }], create(ctx) -> { scene, camera, update(s) } }.
 * Every animation reads the talk's clock, never Date.now, so ?render=1 can step it frame
 * by frame for screenshots.
 */
import { THREE, E, clamp, lerp, range, $, U, GU, RENDER, REDUCED, COARSE } from './core.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// ---------- view mapping ----------
export const view = { w: innerWidth, h: innerHeight, asp: innerWidth / innerHeight, portrait: innerWidth < innerHeight, narrow: innerWidth < 760, tier: 'high' };
const _pv = new THREE.Vector3();
/** A world point on screen, in CSS pixels from the top left of the window. */
export function toScreen(v, cam) {
  _pv.copy(v).project(cam);
  return { x: (_pv.x * 0.5 + 0.5) * view.w, y: (-_pv.y * 0.5 + 0.5) * view.h, z: _pv.z };
}
/** The screen rectangle around some world points. */
export function rectOf(pts, cam) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pts) { const q = toScreen(p, cam); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/**
 * Fit a camera to the window. Scenes are designed at 16:9. On a narrower window the field
 * of view widens to keep the sides in frame, up to a limit, past which scenes reframe
 * themselves (they read `view.portrait`).
 */
export function fitCam(cam) {
  cam.aspect = view.asp;
  const base = cam.userData.fov0 ?? (cam.userData.fov0 = cam.fov);
  let f = base;
  if (view.asp < 16 / 9) {
    const keep = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * (16 / 9) / Math.max(view.asp, 0.9)));
    f = Math.min(keep, base * 1.75);
  }
  cam.fov = f;
  cam.updateProjectionMatrix();
}
export function setFov(cam, f) { if (cam.userData.fov0 !== f) { cam.userData.fov0 = f; fitCam(cam); } }

// ---------- chrome: selection boxes, cursor, tags ----------
class SelBox {
  constructor(p) {
    this.el = $('div', 'sel', p);
    for (const c of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) $('i', 'sel__h sel__h--' + c, this.el);
    $('i', 'sel__rot', this.el);
    this.a = -1; this.alpha(0);
  }
  set(x, y, w, h) { const s = this.el.style; s.transform = `translate(${x}px,${y}px)`; s.width = Math.max(2, w) + 'px'; s.height = Math.max(2, h) + 'px'; return this; }
  rect(r, pad = 10) { return this.set(r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2); }
  alpha(a) { a = Math.round(a * 100) / 100; if (a !== this.a) { this.a = a; this.el.style.opacity = a; this.el.style.visibility = a > 0 ? '' : 'hidden'; } return this; }
}
class Cursor {
  constructor(p) {
    this.el = $('div', 'cur', p);
    this.el.innerHTML = '<svg viewBox="0 0 30 44" width="22" height="32"><path d="M2 2 L2 34 L10 27 L16 41 L22 38 L16 25 L27 25 Z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
    this.a = -1; this.alpha(0);
  }
  set(x, y, press = 0) { this.el.style.transform = `translate(${x}px,${y}px) scale(${1 - press * 0.12})`; return this; }
  alpha(a) { a = Math.round(a * 100) / 100; if (a !== this.a) { this.a = a; this.el.style.opacity = a; this.el.style.visibility = a > 0 ? '' : 'hidden'; } return this; }
}
class Tag {
  constructor(p, text, cls = '') { this.el = $('div', 'tag ' + cls, p); this.text(text); this.a = -1; this.alpha(0); }
  set(x, y) { this.el.style.transform = `translate(${x}px,${y}px)`; return this; }
  alpha(a) { a = Math.round(a * 100) / 100; if (a !== this.a) { this.a = a; this.el.style.opacity = a; this.el.style.visibility = a > 0 ? '' : 'hidden'; } return this; }
  text(t) { if (t !== this._t) { this._t = t; this.el.textContent = t; } return this; }
}

// ---------- words ----------
// How each kind of line reveals: seconds between words (st) and how long one word takes (wd).
const KIND = {
  H: { st: 0.055, wd: 0.95 }, HX: { st: 0.08, wd: 1.1 }, H2: { st: 0.045, wd: 0.9 }, C: { st: 0.01, wd: 0.7 },
  Q: { st: 0.04, wd: 1 }, R: { st: 0.02, wd: 0.6 }, M: { st: 0.02, wd: 0.6 }, N: { st: 0.07, wd: 1 },
};
const KINDS = Object.keys(KIND);

/** Split an element's text into words, each in an overflow box so it can rise from below. Links and emphasis stay intact. */
function splitWords(el) {
  const words = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(part); continue; }
          const o = $('span', 'w'), i = $('span', null, o);
          i.textContent = part; words.push(i); frag.append(o);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && !['BR', 'svg', 'VIDEO', 'IMG'].includes(child.tagName) && !child.hasAttribute('data-unit')) walk(child);
    }
  };
  walk(el);
  return words;
}

/**
 * One section's words. Each `.bt` block shows from beat `data-b` through `data-to` (the same
 * beat if missing; to the end in a flow section). Inside a block, lines with a kind class
 * (H, HX, H2, C, Q, R, M, N) rise word by word one after another; anything marked
 * `data-unit` (a player, a link row, a figure) fades up as one piece.
 */
class Words {
  constructor(sectionEl, n, flow) {
    this.items = [];
    this.info = Array.from({ length: n }, () => ({ end: 0, words: 0 }));
    this.blocks = [...sectionEl.querySelectorAll('.bt')].map((el) => {
      const b = +el.dataset.b || 0;
      const to = el.dataset.to != null ? +el.dataset.to : flow ? 1e3 : b;
      const td = +(el.dataset.td || 0);
      const blk = { el, b, to, td, vis: -1, op: -1 };
      let d = td;
      const parts = [...el.querySelectorAll(KINDS.map((k) => '.' + k).join(',') + ',[data-unit]')].filter((x) => !x.parentElement.closest('[data-unit]'));
      for (const p of parts) {
        const unit = p.hasAttribute('data-unit');
        const kind = unit ? null : KINDS.find((k) => p.classList.contains(k));
        const K = unit ? { st: 0, wd: 0.9 } : KIND[kind];
        const units = unit ? [p] : splitWords(p);
        const dd = p.dataset.d != null ? +p.dataset.d : d;
        this.items.push({ el: p, units, blk, K, d: dd, unit, fade: p.hasAttribute('data-fade') });
        const words = (p.textContent || '').trim().split(/\s+/).filter(Boolean).length;
        const inf = this.info[Math.min(b, n - 1)];
        if (inf) { inf.end = Math.max(inf.end, dd + units.length * K.st + K.wd); inf.words += words; }
        d = dd + 0.2 + units.length * K.st * 0.8;
      }
      return blk;
    });
  }
  /** Pose every word for run state s. `still` shows everything at rest (reduced motion, flow fallback). */
  update(s, still = false) {
    for (const blk of this.blocks) {
      let v = 1, ex = 0, inn = 1;
      if (!still) {
        if (s.beat < blk.b) v = 0;
        else if (s.beat > blk.to && blk.to + 1 < s.n) { ex = E.io(range(s.since[blk.to + 1], 0, 0.42)); if (ex >= 1) v = 0; }
        // A block that waits (data-td) stays hidden, scrim and all, until its words start.
        else if (blk.td && s.beat === blk.b) inn = E.io(range(s.since[blk.b] - blk.td, -0.1, 0.5));
      }
      const vis = v && inn > 0 ? (ex || inn < 1 ? 2 : 1) : 0;
      const op = vis ? (1 - ex) * inn : 0;
      if (vis !== blk.vis || op !== blk.op) {
        blk.vis = vis; blk.op = op;
        blk.el.classList.toggle('is-on', vis > 0);
        blk.el.style.opacity = String(op);
        blk.el.style.transform = ex ? `translateY(${-ex * 22}px)` : '';
      }
    }
    for (const it of this.items) {
      const blk = it.blk;
      if (!blk.vis && !still) continue;
      const tau = still ? 99 : s.since[blk.b] - it.d;
      const { st, wd } = it.K;
      for (let j = 0; j < it.units.length; j++) {
        const u = it.units[j], r = E.out3((tau - j * st) / wd);
        if (u._r === r) continue;
        u._r = r;
        if (it.unit) { u.style.opacity = r >= 1 ? '' : String(r); u.style.transform = r >= 1 || it.fade ? '' : `translateY(${(1 - r) * 24}px)`; }
        else { u.style.transform = r >= 1 ? '' : `translateY(${(1 - r) * 108}%)`; u.style.opacity = r >= 1 ? '' : String(Math.min(1, r * 1.5)); }
      }
    }
  }
}

// ---------- grade + transition pass ----------
const FSV = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const GRADE_FS = `
uniform sampler2D tA,tB;uniform float p,toneA,toneB,expA,expB,whA,whB,inkA,inkB,vig,day,dim;uniform int mode;uniform vec2 res;uniform vec3 paper;varying vec2 vUv;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 inkify(vec3 c){float l=dot(c,vec3(.299,.587,.114));vec3 g=mix(vec3(1.-l),1.-c,.55);return paper*mix(vec3(1.),g,.93);}
vec3 grade(vec3 c,float tn,float ex,float wh,float ink){c*=ex;c=mix(clamp(c,0.,1.),aces(c),tn);c=mix(c,vec3(1.),wh);return mix(c,inkify(c),day*ink);}
float h21(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 q){vec2 i=floor(q),f=fract(q);vec2 u=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
void main(){
  vec2 uv=vUv;float asp=res.x/res.y;
  vec3 a=grade(texture2D(tA,uv).rgb,toneA,expA,whA,inkA);vec3 c=a;
  if(p>0.){
    vec2 ub=uv; if(mode==6){float s=mix(1.08,1.,smoothstep(0.,1.,p));ub=(uv-.5)/s+.5;}
    vec3 b=grade(texture2D(tB,ub).rgb,toneB,expB,whB,inkB);float m=smoothstep(0.,1.,p);
    if(mode==1){float d=dot(uv-.5,normalize(vec2(1.,.45)))+.62;m=smoothstep(d-.07,d+.07,p*1.38);}
    else if(mode==2){float r=length((uv-.5)*vec2(asp,1.));m=1.-smoothstep(p*1.25-.05,p*1.25,r);}
    else if(mode==5){float n=vn(uv*vec2(asp,1.)*7.)*.7+vn(uv*vec2(asp,1.)*23.)*.3;m=smoothstep(n-.06,n+.06,p*1.15-.05);}
    vec3 mid=mix(vec3(0.),paper,day);
    if(mode==3){c=p<.5?mix(a,mid,smoothstep(0.,.5,p)):mix(mid,b,smoothstep(.5,1.,p));}
    else if(mode==4){vec3 fl=mix(vec3(1.),vec3(.16,.17,.2),day);c=p<.5?mix(a,fl,smoothstep(0.,.5,p)):mix(fl,b,smoothstep(.5,1.,p));}
    else c=mix(a,b,m);
  }
  c*=1.-dim*.62;
  vec2 q=uv-.5;q.x*=asp*.5625;c*=1.-vig*mix(1.,.35,day)*dot(q,q)*1.7;
  gl_FragColor=vec4(max(c,0.),1.);
}`;
export const TR = { fade: 0, wipe: 1, iris: 2, dip: 3, flash: 4, dissolve: 5, zoom: 6 };

class TalkPass extends Pass {
  constructor(talk, samples) {
    super();
    this.talk = talk; this.needsSwap = false;
    const o = { type: THREE.HalfFloatType, samples };
    this.rtA = new THREE.WebGLRenderTarget(1, 1, o); this.rtB = new THREE.WebGLRenderTarget(1, 1, o);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tA: U(null), tB: U(null), p: U(0), mode: U(0), toneA: U(1), toneB: U(1), expA: U(1), expB: U(1), whA: U(0), whB: U(0), inkA: U(1), inkB: U(1), vig: U(0.35), day: U(0), dim: U(0), paper: U(new THREE.Color('#f5f3ee')), res: U(new THREE.Vector2(1, 1)) },
      vertexShader: FSV, fragmentShader: GRADE_FS, depthTest: false, depthWrite: false,
    });
    this.q = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.rtA.setSize(w, h); this.rtB.setSize(w, h); this.mat.uniforms.res.value.set(w, h); }
  draw(r, run, rt) { r.setRenderTarget(rt); r.setClearColor(run.look.bg, 1); r.clear(); if (run.inst) r.render(run.inst.scene, run.inst.camera); }
  render(r, wb, rb) {
    const t = this.talk, tr = t.tr, u = this.mat.uniforms, A = t.R[tr ? tr.from : t.cur];
    this.draw(r, A, this.rtA);
    u.tA.value = this.rtA.texture; u.toneA.value = A.look.tone; u.expA.value = A.look.exp; u.whA.value = A.look.white; u.inkA.value = A.look.ink;
    let v = A.look.vig;
    if (tr) {
      const B = t.R[tr.to], pp = E.io(tr.p);
      this.draw(r, B, this.rtB);
      u.tB.value = this.rtB.texture; u.toneB.value = B.look.tone; u.expB.value = B.look.exp; u.whB.value = B.look.white; u.inkB.value = B.look.ink;
      u.p.value = tr.p; u.mode.value = tr.mode;
      v = lerp(v, B.look.vig, pp);
    } else u.p.value = 0;
    u.vig.value = v; u.day.value = t.day; u.dim.value = t.dimNow;
    r.setRenderTarget(this.renderToScreen ? null : rb);
    this.q.render(r);
  }
}

// ---------- one scene's state ----------
class Run {
  constructor(def, i, el) {
    this.def = def; this.i = i; this.el = el; this.inst = null;
    // Without .talk (reduced motion) every section flows like a page, pinned or not.
    this.flow = el.classList.contains('sc--flow') || !document.documentElement.classList.contains('talk');
    this.pin = el.querySelector('.sc__pin') || el;
    const n = def.beats.length;
    this.s = {
      t: 0, dt: 0, beat: 0, n, dir: 1, f: 0, fb: 0, p: new Float32Array(n), pp: new Float32Array(n), since: new Float32Array(n), day: 0,
      /** Progress of beat i's own animation, eased, between fractions a and b of it. */
      e(i, a = 0, b = 1, f = E.io3) { return f(range(this.p[i], a, b)); },
      /** Seconds-based: 0 before beat i, then eased from a to b seconds after it began. */
      k(i, a, b, f = E.io3) { return this.beat < i ? 0 : f(range(this.since[i], a, b)); },
      cross(i, v) { return this.pp[i] < v && this.p[i] >= v; },
      crossT(i, v) { return this.beat >= i && this.since[i] >= v && this.since[i] - this.dt < v && this.dt > 0; },
    };
    this.look = { bg: new THREE.Color(def.look?.bg || '#000'), tone: def.look?.tone ?? 1, exp: def.look?.exp ?? 1, white: 0, bloom: (def.look?.bloom || [0.6, 0.5, 0.75]).slice(), vig: def.look?.vig ?? 0.38, ink: def.day === 'pencil' ? 0 : 1 };
    this.words = new Words(el, n, this.flow);
    const dom = el.querySelectorAll('.bt').length;
    if (!this.flow && dom && Math.max(...[...el.querySelectorAll('.bt')].map((b) => +(b.dataset.to ?? b.dataset.b))) > n - 1) console.warn(`talk: section #${el.id} has text for more beats than scene "${def.id}" defines`);
  }
  reset(beat = 0, done = false) {
    const s = this.s; s.t = 0; s.beat = beat;
    for (let i = 0; i < s.n; i++) { const d = i < beat || (done && i === beat); s.p[i] = s.pp[i] = d ? 1 : 0; s.since[i] = d ? 30 : 0; }
  }
  step(dt) {
    const s = this.s, B = this.def.beats; s.dt = dt; s.t += dt;
    for (let i = 0; i < s.n; i++) {
      s.pp[i] = s.p[i];
      const b = B[i], dur = b.dur || 1.5, del = b.delay || 0;
      if (i <= s.beat) { s.since[i] += dt; if (s.since[i] >= del) s.p[i] = Math.min(1, s.p[i] + (dt / dur) * (i < s.beat ? 3 : 1)); }
      else { s.since[i] = 0; s.p[i] = Math.max(0, s.p[i] - (dt / dur) * 2.4); }
    }
    if (this.inst && !this.broken) {
      try { this.inst.update(s); }
      catch (e) { this.broken = true; console.warn('talk: scene stopped animating after an error', this.def.id, e); }
    }
  }
}

// ---------- the talk ----------
export class Talk {
  constructor({ defs, sections, canvas, fx, hud, audio, onMove }) {
    this.defs = defs; this.audio = audio; this.onMove = onMove || (() => {});
    this.R = defs.map((d, i) => new Run(d, i, sections[i]));
    this.canvas = canvas; this.fxRoot = fx; this.hudEl = hud;
    this.cur = -1; this.tr = null; this.clock = 0; this.day = 0; this.dayTarget = 0; this.dim = 0; this.dimNow = 0;
    // Still: the world shows each scene finished and never animates (reduced motion, or a
    // page flowing without the pinned talk, as on a software renderer).
    this.auto = false; this.still = REDUCED || !document.documentElement.classList.contains('talk'); this.hudKey = '';
    let acc = 0; this.base = this.R.map((r) => { const b = acc; acc += r.s.n; return b; }); this.total = acc;
  }

  /** Set up WebGL. Throws if WebGL is not available. */
  initGL() {
    const lowPower = COARSE || (navigator.hardwareConcurrency || 8) <= 4;
    view.tier = lowPower ? 'low' : 'high';
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER, alpha: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;
    this.maxPR = Math.min(devicePixelRatio || 1, view.tier === 'low' ? 1.5 : 2);
    this.pr = this.prFor();
    r.setPixelRatio(this.pr);
    r.setSize(view.w, view.h, false);
    GU.uPR.value = this.pr;
    this.composer = new EffectComposer(r);
    this.composer.setPixelRatio(this.pr);
    this.composer.setSize(view.w, view.h);
    this.pass = new TalkPass(this, view.tier === 'low' ? 0 : 4);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(view.w, view.h), 0.6, 0.5, 0.75);
    this.composer.addPass(this.pass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    // No film grain. Instead, after the colors are final, a fixed dither of half a brightness
    // step keeps smooth dark skies from banding; it never moves and is too small to see.
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){vec4 c=texture2D(tDiffuse,vUv);c.rgb+=(ign(gl_FragCoord.xy)-.5)/255.;gl_FragColor=c;}',
    }));
    this.frameMs = 16; this.lastPRChange = 0;
  }
  /** Pixel ratio within a pixel budget, so a large high-density screen does not draw five million pixels a frame. */
  prFor() {
    const budget = view.tier === 'low' ? 1.3e6 : 3.2e6;
    return Math.max(0.6, Math.min(this.maxPR, Math.sqrt(budget / (view.w * view.h))) * (this.prScale || 1));
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    // Phones resize the window as the address bar slides; ignore small height-only changes.
    if (w === view.w && Math.abs(h - view.h) < 140 && this.renderer) { this.measure(); return; }
    Object.assign(view, { w, h, asp: w / h, portrait: w < h, narrow: w < 760 });
    if (this.renderer) {
      this.pr = this.prFor(); GU.uPR.value = this.pr;
      this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false);
      this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h);
      for (const r of this.R) if (r.inst) { fitCam(r.inst.camera); r.inst.resize?.(view); }
    }
    this.measure();
  }

  ctxFor(r) {
    const fx = $('div', 'fx__scene', this.fxRoot);
    fx.dataset.scene = r.def.id;
    fx.hidden = true;
    r.fx = fx;
    return {
      THREE, renderer: this.renderer, look: r.look, run: r, talk: this, el: r.el, view,
      sel: () => new SelBox(fx), cursor: () => new Cursor(fx), tag: (t, c) => new Tag(fx, t, c),
      sfx: (n, o) => this.sfx(n, o), toScreen, rectOf, setFov,
      /** The URL of a photo the page placed in this section (<figure data-print="name" data-src>), sized for a texture. */
      img: (name) => r.el.querySelector(`[data-print="${name}"]`)?.dataset.src || null,
      /** The alt text of that photo, for anything the scene writes about it. */
      alt: (name) => r.el.querySelector(`[data-print="${name}"] img`)?.alt || '',
    };
  }
  /** Build scene i if it is not built yet. */
  ensure(i) {
    const r = this.R[i];
    if (!r || r.inst) return r;
    const t0 = performance.now();
    try { r.inst = r.def.create(this.ctxFor(r)); }
    catch (e) {
      // One scene failing must not stop the talk: it becomes an empty set in its own color.
      console.warn('talk: scene failed to build, showing it empty', r.def.id, e);
      r.inst = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(45, view.asp, 0.1, 100), update() {} };
    }
    fitCam(r.inst.camera);
    try { r.reset(0); r.inst.update(r.s); this.renderer.compile(r.inst.scene, r.inst.camera); } catch (e) { console.warn('talk: warm', r.def.id, e); }
    r.inst.setDay?.(this.day > 0.5);
    r.buildMs = performance.now() - t0;
    return r;
  }

  // ----- where the reader is -----
  measure() {
    const y0 = scrollY;
    this.vh = innerHeight;
    for (const r of this.R) {
      const b = r.el.getBoundingClientRect();
      r.top = b.top + y0; r.height = r.el.offsetHeight;
      r.beatH = r.flow ? 0 : r.height / r.s.n;
      if (r.flow) r.anchors = [...r.el.querySelectorAll('.bt')].map((el) => ({ b: +el.dataset.b || 0, top: el.getBoundingClientRect().top + y0 }));
    }
  }
  /** The scene and beat at a scroll position. The reading line sits 38% down the window. */
  locate(y = scrollY) {
    const line = y + this.vh * 0.38;
    let i = 0;
    for (let k = 0; k < this.R.length; k++) if (this.R[k].top <= line) i = k;
    const r = this.R[i];
    let beat = 0;
    if (r.flow) { for (const a of r.anchors) if (a.top <= line + this.vh * 0.12) beat = Math.max(beat, a.b); }
    else beat = clamp(Math.floor((line - r.top) / r.beatH), 0, r.s.n - 1);
    const f = clamp((line - r.top) / Math.max(1, r.height));
    const fb = r.flow ? f : clamp((line - r.top) / r.beatH - beat);
    return { i, beat, f, fb };
  }
  /** The scroll position that shows beat b of scene i. */
  yOf(i, b = 0) {
    const r = this.R[i];
    if (r.flow) { const a = r.anchors.find((x) => x.b === b) || r.anchors[0]; return Math.max(0, (a ? a.top : r.top) - this.vh * 0.45); }
    return Math.max(0, r.top + (b + 0.5) * r.beatH - this.vh * 0.38);
  }

  // ----- moving between beats and scenes -----
  sfx(n, o) { if (!this.still) this.audio?.sfx(n, o); }
  musicKey(r) { const B = r.def.beats; for (let i = r.s.beat; i >= 0; i--) if (B[i].music !== undefined) return B[i].music; return r.def.music ?? 'off'; }
  music() { const r = this.R[this.tr ? this.tr.to : this.cur]; if (r) this.audio?.music(this.musicKey(r)); }
  setBeat(beat) {
    const r = this.R[this.cur], s = r.s;
    if (beat === s.beat || this.still) return;
    const dir = beat > s.beat ? 1 : -1;
    if (dir > 0) for (let b = s.beat + 1; b <= beat; b++) s.since[b] = 0;
    s.beat = beat; s.dir = dir;
    if (dir > 0) { const bt = r.def.beats[beat]; this.sfx(bt.sfx || 'tick', bt.sfxo || { soft: 1 }); }
    this.music(); this.moved();
  }
  go(i, { beat = 0, reverse = false, instant = false } = {}) {
    if (i === this.cur || i < 0 || i >= this.R.length) return;
    if (this.tr) this.finishTr();
    this.ensure(i);
    const to = this.R[i], def = to.def;
    // A still world (reduced motion) shows each scene finished: its last beat, at rest.
    if (this.still) to.reset(to.s.n - 1, true); else to.reset(beat, reverse);
    to.inst.enter?.(to.s);
    this.dirty = true;
    this.show(to, true); to.pin.style.opacity = '0';
    if (this.cur < 0 || instant || this.still) {
      if (this.cur >= 0) this.show(this.R[this.cur], false);
      this.cur = i; to.pin.style.opacity = '1'; this.music(); this.moved(); return;
    }
    const mode = reverse ? 0 : TR[def.enterWith || 'fade'] ?? 0;
    this.tr = { from: this.cur, to: i, p: 0, t: 0, dur: reverse ? 0.6 : def.enterDur || 1.25, mode, speed: 1 };
    if (!reverse) { this.sfx(def.enterSfx || 'whoosh', { dur: this.tr.dur + 0.6 }); const b0 = def.beats[beat]; if (b0?.sfx) this.sfx(b0.sfx, b0.sfxo || {}); }
    this.music(); this.moved();
  }
  finishTr() {
    const { from, to } = this.tr, A = this.R[from];
    this.show(A, false); A.inst?.exit?.();
    this.R[to].pin.style.opacity = '1';
    this.cur = to; this.tr = null; this.moved();
  }
  show(r, on) {
    r.el.classList.toggle('is-on', on);
    if (!r.flow && !on) r.pin.style.opacity = '0';
    if (r.fx) r.fx.hidden = !on;
  }
  moved() { this.onMove(this.info()); }
  info() {
    const r = this.R[this.tr ? this.tr.to : this.cur];
    return r ? { id: r.def.id, i: r.i, beat: r.s.beat, n: r.s.n, title: r.def.title, page: this.base[r.i] + r.s.beat + 1, total: this.total } : null;
  }

  /** Follow the scroll position: change scene or beat when the reader has moved. */
  follow(y = scrollY) {
    const at = this.locate(y);
    const target = this.tr ? this.tr.to : this.cur;
    if (at.i !== target) {
      const back = at.i < target;
      if (this.tr && at.i === this.tr.from) { this.tr.speed = 4; }
      else this.go(at.i, { beat: at.beat, reverse: back });
    } else if (!this.tr) this.setBeat(at.beat);
    const r = this.R[at.i];
    r.s.f = at.f; r.s.fb = at.fb;
  }

  /** Advance the clock by dt seconds and pose everything. */
  step(dt) {
    this.clock += dt; GU.uTime.value = this.still ? 0 : this.clock;
    this.day += (this.dayTarget - this.day) * Math.min(1, dt * 5); if (this.still || Math.abs(this.day - this.dayTarget) < 0.002) this.day = this.dayTarget;
    this.dimNow += (this.dim - this.dimNow) * Math.min(1, dt * 3);
    if (this.tr) {
      const tr = this.tr;
      tr.t += dt * tr.speed; tr.p = Math.min(1, tr.t / tr.dur);
      this.R[tr.from].step(dt); this.R[tr.to].step(dt);
      this.R[tr.from].words.update(this.R[tr.from].s, this.still);
      this.R[tr.to].words.update(this.R[tr.to].s, this.still);
      if (!this.R[tr.from].flow) this.R[tr.from].pin.style.opacity = String(1 - E.io(range(tr.p, 0, 0.45)));
      if (!this.R[tr.to].flow) this.R[tr.to].pin.style.opacity = String(E.io(range(tr.p, 0.3, 1)));
      if (tr.p >= 1) this.finishTr();
    } else if (this.cur >= 0) {
      const r = this.R[this.cur];
      r.step(dt); r.words.update(r.s, this.still);
    }
    const r = this.R[this.tr && this.tr.p > 0.5 ? this.tr.to : this.cur];
    if (r) {
      const L = r.look, day = this.day;
      this.bloom.strength = L.bloom[0] * (1 - day) * (view.tier === 'low' ? 0.8 : 1);
      this.bloom.radius = L.bloom[1]; this.bloom.threshold = L.bloom[2];
    }
    this.hud();
  }
  render() { this.composer.render(); }
  /** Watch frame times and trade resolution for smoothness when the machine struggles. */
  pace(ms) {
    this.frameMs = this.frameMs * 0.94 + ms * 0.06;
    const now = performance.now();
    if (now - this.lastPRChange < 2500) return;
    const s = this.prScale || 1;
    if (this.frameMs > 24 && s > 0.55) { this.prScale = s * 0.85; }
    else if (this.frameMs < 13 && s < 1) { this.prScale = Math.min(1, s * 1.1); }
    else return;
    this.lastPRChange = now; this.pr = this.prFor(); GU.uPR.value = this.pr;
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(view.w, view.h, false);
    this.composer.setPixelRatio(this.pr); this.composer.setSize(view.w, view.h);
  }

  // ----- autoplay: the page plays itself as a talk -----
  autoTime(r, b) {
    const bt = r.def.beats[b], inf = r.words.info[b] || { end: 0, words: 0 };
    if (bt.auto) return bt.auto;
    const anim = (bt.delay || 0) + (bt.dur || 1.5), read = bt.hold ?? 1.2 + inf.words * 0.24;
    return Math.max(anim, inf.end) + read;
  }
  /** Where autoplay goes next: the next beat, or the first beat of the next scene. */
  nextStop() {
    const r = this.R[this.cur]; if (!r) return null;
    if (r.s.beat < r.s.n - 1) return { i: this.cur, b: r.s.beat + 1 };
    if (this.cur < this.R.length - 1) return { i: this.cur + 1, b: 0 };
    return null;
  }
  prevStop() {
    const r = this.R[this.cur]; if (!r) return null;
    if (r.s.beat > 0) return { i: this.cur, b: r.s.beat - 1 };
    if (this.cur > 0) return { i: this.cur - 1, b: this.R[this.cur - 1].s.n - 1 };
    return null;
  }
  hud() {
    if (!this.hudEl) return;
    const r = this.R[this.tr && this.tr.p > 0.5 ? this.tr.to : this.cur];
    if (!r) return;
    const bt = r.def.beats[r.s.beat], key = r.i + ':' + r.s.beat + ':' + (bt.hud || '');
    if (key === this.hudKey) return;
    this.hudKey = key;
    const page = this.base[r.i] + r.s.beat + 1;
    const arial = bt.hud === 'arial';
    this.hudEl.classList.toggle('hud--arial', arial);
    this.hudEl.textContent = arial ? String(page) : `${String(page).padStart(2, '0')} / ${this.total}`;
  }
}
