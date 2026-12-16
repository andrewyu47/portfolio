/**
 * Shared pieces for the Builder Signal and Salesforce sets (recent.js, salesforce.js):
 *   softPoints  round glowing points whose positions, colors, sizes and alphas the CPU moves
 *   Rig         a camera that frames a subject in a chosen region of the window (beside the
 *               words, never under them), blending between keyframes beat by beat
 *   Follow      eased numbers that track targets, so scrolling back never snaps
 *   panelTex    a document or code block drawn as bars (no fake readable text)
 */
import { THREE, U, GU, ADD, V3, lerp, clamp } from '../core.js';
import { view } from '../engine.js';
import { canvasTex, smat, PLANE_V } from '../lib.js';

/** n soft round points. Fill m.pos / m.col / m.size / m.alpha, then m.flush(). Sizes are in world units. */
export function softPoints(n) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), cl = new Float32Array(n * 3), size = new Float32Array(n).fill(0.3), alpha = new Float32Array(n).fill(1);
  const attr = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr(pos, 3)); g.setAttribute('aCol', attr(cl, 3)); g.setAttribute('aSize', attr(size, 1)); g.setAttribute('aA', attr(alpha, 1));
  const u = { uScale: U(800), uA: U(1) };
  const m = new THREE.Points(g, smat({
    uniforms: u, ...ADD,
    vertexShader: `attribute vec3 aCol;attribute float aSize,aA;uniform float uScale,uA;varying vec3 vC;varying float vA;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/max(.1,-mv.z),1.,96.);vC=aCol;vA=aA*uA;}`,
    fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.5,.05,d);float halo=1.-smoothstep(.2,1.,d);float a=(core*.85+halo*halo*.3)*vA;if(a<.003)discard;gl_FragColor=vec4(vC*a,a);}`,
  }));
  m.frustumCulled = false;
  Object.assign(m, { pos, col: cl, size, alpha, u, n });
  m.flush = () => { for (const k of ['position', 'aCol', 'aSize', 'aA']) g.attributes[k].needsUpdate = true; };
  /** Point sizes follow the camera's field of view and the canvas resolution. */
  m.scaleFor = (camera) => { u.uScale.value = (view.h * GU.uPR.value) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); };
  return m;
}

/**
 * Where the subject may sit, per layout, as the window fraction of its center (fx, fy) and
 * the share of the window it may fill (fw, fh). 'main' keeps clear of words at the bottom
 * left; 'left' keeps clear of a player on the right (or at the top on a phone).
 */
export function regions() {
  if (view.portrait || view.narrow) return {
    main: { fx: 0.5, fy: 0.29, fw: 0.9, fh: 0.4 },
    left: { fx: 0.5, fy: 0.7, fw: 0.9, fh: 0.4 },
    high: { fx: 0.5, fy: 0.3, fw: 0.9, fh: 0.46 },
  };
  return {
    main: { fx: 0.69, fy: 0.4, fw: 0.46, fh: 0.58 },
    left: { fx: 0.29, fy: 0.47, fw: 0.4, fh: 0.62 },
    high: { fx: 0.73, fy: 0.48, fw: 0.4, fh: 0.72 },
  };
}

/**
 * A keyframe: subject center c, its world width and height, the view angle, a region name,
 * and optionally a wider width for phones (pw), where labels beside the subject need room.
 */
export const key = (c, ws, hs, yaw = 0, pitch = 0.08, region = 'main', pw) => ({ c, ws, hs, yaw, pitch, region, pw: pw ?? ws });
const narrowView = () => view.portrait || view.narrow;

const _dir = new THREE.Vector3();
export class Rig {
  constructor(camera) {
    this.cam = camera; this.c = new THREE.Vector3(); this.ws = 10; this.hs = 10; this.yaw = 0; this.pitch = 0;
    this.fx = 0.5; this.fy = 0.5; this.fw = 0.5; this.fh = 0.5; this.reg = regions();
  }
  resize() { this.reg = regions(); }
  set(k) { const r = this.reg[k.region]; this.c.copy(k.c); this.ws = narrowView() ? k.pw : k.ws; this.hs = k.hs; this.yaw = k.yaw; this.pitch = k.pitch; this.fx = r.fx; this.fy = r.fy; this.fw = r.fw; this.fh = r.fh; return this; }
  mix(k, t) {
    if (t <= 0) return this;
    const r = this.reg[k.region];
    this.c.lerp(k.c, t); this.ws = lerp(this.ws, narrowView() ? k.pw : k.ws, t); this.hs = lerp(this.hs, k.hs, t); this.yaw = lerp(this.yaw, k.yaw, t); this.pitch = lerp(this.pitch, k.pitch, t);
    this.fx = lerp(this.fx, r.fx, t); this.fy = lerp(this.fy, r.fy, t); this.fw = lerp(this.fw, r.fw, t); this.fh = lerp(this.fh, r.fh, t);
    return this;
  }
  /** Place the camera: far enough back that the subject fits its region, then shift the frame so the subject sits there. */
  apply(dYaw = 0, dPitch = 0, push = 1) {
    const cam = this.cam, tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const d = Math.max(this.ws / (this.fw * 2 * tv * view.asp), this.hs / (this.fh * 2 * tv)) * push;
    const yaw = this.yaw + dYaw, pitch = this.pitch + dPitch;
    _dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    cam.position.copy(this.c).addScaledVector(_dir, d);
    cam.lookAt(this.c);
    cam.setViewOffset(view.w, view.h, -(this.fx - 0.5) * view.w, -(this.fy - 0.5) * view.h, view.w, view.h);
    cam.updateMatrixWorld();
    return d;
  }
}

/**
 * Eased followers: set targets on f.t, then f.step(dt) moves each value in f.v toward its
 * target. snap() makes the next step jump straight there (on entering a scene), so a scene
 * shown mid-beat never replays what came before.
 */
export class Follow {
  constructor(names) { this.v = {}; this.t = {}; for (const n of names) { this.v[n] = 0; this.t[n] = 0; } this.snapNext = true; }
  snap() { this.snapNext = true; }
  step(dt, rate = 7) {
    const k = this.snapNext ? 1 : 1 - Math.exp(-rate * dt);
    for (const n in this.t) this.v[n] += (this.t[n] - this.v[n]) * k;
    this.snapNext = false;
    return this.v;
  }
}

/**
 * A panel drawn as bars: a title bar and lines, as a document or (with code: true) an
 * indented code block. Text is never readable on purpose: these stand for a memo or a
 * file, they do not quote one. Returns a mesh; u.uFill reveals lines top to bottom.
 */
export function panel(w, h, o = {}) {
  const px = 64, W = Math.round(w * px), H = Math.round(h * px);
  const lines = [];
  const tex = canvasTex(W, H, (g) => {
    g.fillStyle = o.bg || 'rgba(14,22,44,0.78)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = o.edge || 'rgba(150,180,255,0.55)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
    let y = H * 0.1;
    const x0 = W * 0.09, x1 = W * 0.91, ink = o.ink || 'rgba(170,190,235,0.62)';
    if (!o.code) {
      g.fillStyle = o.title || 'rgba(255,206,150,0.85)'; g.fillRect(x0, y, (x1 - x0) * 0.62, H * 0.045); y += H * 0.1;
      const r = mulberry(o.seed || 7);
      for (let p = 0; p < (o.paras || 3); p++) {
        const n = 3 + ((r() * 3) | 0);
        for (let i = 0; i < n && y < H * 0.92; i++) { g.fillStyle = ink; const len = i === n - 1 ? 0.35 + r() * 0.4 : 0.86 + r() * 0.14; g.fillRect(x0, y, (x1 - x0) * len, H * 0.022); lines.push(y / H); y += H * 0.048; }
        y += H * 0.04;
      }
    } else {
      const r = mulberry(o.seed || 3), n = o.lines || 12, lh = (H * 0.8) / n;
      let ind = 0;
      for (let i = 0; i < n; i++) {
        if (i > 0) ind = clamp(ind + (r() < 0.35 ? 1 : r() < 0.3 ? -1 : 0), 0, 3);
        g.fillStyle = i % 5 === 0 ? 'rgba(255,206,150,0.8)' : ink;
        g.fillRect(x0 + ind * W * 0.06, y, (x1 - x0) * (0.2 + r() * 0.5), lh * 0.42); lines.push(y / H); y += lh;
      }
    }
  });
  const u = { map: U(tex), uFill: U(1), uA: U(1) };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), smat({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: PLANE_V,
    fragmentShader: `uniform sampler2D map;uniform float uFill,uA;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float y=1.-vUv.y;float shown=y<.07?1.:smoothstep(uFill+.02,uFill-.02,y);vec3 c=mix(t.rgb*.22+vec3(.03,.05,.1)*.0,t.rgb,shown);gl_FragColor=vec4(c,t.a*uA);}`,
  }));
  m.u = u; m.w = w; m.h = h;
  m.corners = () => [V3(-w / 2, -h / 2, 0), V3(w / 2, -h / 2, 0), V3(w / 2, h / 2, 0), V3(-w / 2, h / 2, 0)].map((v) => m.localToWorld(v));
  return m;
}

/** A small seeded generator for drawing (kept apart from core's rng so panels never shift other scenes' numbers). */
export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Lines between point pairs, additive, one draw call. */
export function segments(pairs, color, opacity = 1) {
  const p = new Float32Array(pairs.length * 6);
  pairs.forEach(([a, b], i) => p.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  return m;
}

/** A wireframe box (edges only), additive. */
export function wireBox(w, h, d, color) {
  const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
  return new THREE.LineSegments(e, new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
}

/** World points to a screen rectangle, reusing one result object (no allocation per frame). */
const _q = new THREE.Vector3();
export function rectAround(pts, camera, out) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pts) {
    _q.copy(p).project(camera);
    const x = (_q.x * 0.5 + 0.5) * view.w, y = (-_q.y * 0.5 + 0.5) * view.h;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  out.x = x0; out.y = y0; out.w = x1 - x0; out.h = y1 - y0;
  return out;
}
/**
 * Keep a centered tag inside the window: clamp its center x by half its width. The width is
 * measured once (tag text here never changes) and cached on the tag.
 */
export function insideX(tag, x, margin = 10) {
  if (!tag._w) tag._w = tag.el.offsetWidth;
  const h = (tag._w || 0) / 2 + margin;
  return Math.min(Math.max(x, h), view.w - h);
}

/** One world point on screen, into out {x, y}. */
export function screenOf(p, camera, out) {
  _q.copy(p).project(camera);
  out.x = (_q.x * 0.5 + 0.5) * view.w; out.y = (-_q.y * 0.5 + 0.5) * view.h; out.z = _q.z;
  return out;
}
