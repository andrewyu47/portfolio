/**
 * Shared pieces for the talk (the home page as a presentation): flags, easing, math,
 * small DOM and three.js helpers. Every other module in src/scripts/talk imports from here.
 *
 * The talk is built in the manner of Andrew's Limits of Language deck: scenes made of beats,
 * a 3D picture that animates toward each beat's pose, and words that rise into place.
 */
import * as THREE from 'three';

export { THREE };

const QP = new URLSearchParams(location.search);
/** Render mode (?render=1): no animation loop; a test steps a virtual clock frame by frame. */
export const RENDER = QP.has('render');
export const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const COARSE = matchMedia('(pointer: coarse)').matches;

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Where x sits between a and b, clamped to 0..1. */
export const range = (x, a, b) => clamp((x - a) / (b - a));

export const E = {
  lin: (t) => clamp(t),
  io: (t) => { t = clamp(t); return t * t * (3 - 2 * t); },
  io3: (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  io5: (t) => { t = clamp(t); return t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2; },
  out2: (t) => 1 - (1 - clamp(t)) ** 2,
  out3: (t) => 1 - (1 - clamp(t)) ** 3,
  out5: (t) => 1 - (1 - clamp(t)) ** 5,
  in2: (t) => clamp(t) ** 2,
  in3: (t) => clamp(t) ** 3,
  back: (t) => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
/** Smoothstep from a to b. */
export const sstep = (a, b, x) => E.io((x - a) / (b - a));

/** A small seeded random generator (xorshift), so every scene draws the same each time. */
export function rng(seed) {
  let s = Math.imul(seed | 0 || 1, 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Create an element with a class, optionally appended to a parent. */
export const $ = (tag, cls, parent) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.append(e);
  return e;
};

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const col = (h) => new THREE.Color(h);
export const U = (v) => ({ value: v });

/** Uniforms every shader can share: the pixel ratio and the talk's clock. */
export const GU = { uPR: U(1), uTime: U(0) };

/** Additive blending, one plus one: for shaders that premultiply their own color (vec4(c * a, a)). */
export const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false };
/** Additive blending that respects opacity: for sprites and basic materials that fade. */
export const ADDA = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
/** Premultiplied-alpha blending, for things that cover what is behind them. */
export const PRE = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false };

export const vlerp = (a, b, t) => new THREE.Vector3().lerpVectors(a, b, t);
