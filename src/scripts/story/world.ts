/**
 * The dusk world behind the home page.
 *
 * One renderer, one camera, one scene. Every piece of work has a place in the world, and
 * scrolling moves the camera between them: the camera rises off the paper, trucks sideways
 * to Salesforce, flies forward to Pinecone, climbs to Splunk, flies low over the workshop
 * crowd, and trucks sideways past the things Andrew built. Then the paper flies back.
 *
 *   paper sheet   fills the screen exactly (same color as the CSS paper) and carries a picture
 *                 of the opening as it last looked (the page hands that over as drawPaper),
 *                 then tips back on its bottom edge and becomes the floor of the Dojo room,
 *                 its far edge fading into the dusk
 *   dojo          103 seats rise from the paper; about 70 of them light up
 *   sales         docs pages stream into one small skill
 *   pine          bars rise to 11, 89, 18 and 4 (small model), the large model as ghosts behind;
 *                 the visitor can switch models and pick a condition (setPine, pickPine,
 *                 pineTagAt; src/scripts/pine.ts runs the chart that drives them)
 *   essay         a line of words ("the limits of language") drifts apart into fragments,
 *                 and some of it is lost in the fog
 *   splunk        60+ scattered pages snap into order
 *   workshop      a compass rose drawn in light on the floor, turning with the scroll, 216
 *                 lights in rings around it, and the pen itself becomes its needle
 *   more          pages drift past while the cards travel sideways
 *   return        the paper flies back from the middle distance and fills the screen
 *
 * The sets sit close enough together that the next one is already in the fog while the
 * last one is still in frame, so each move between acts travels through one world.
 *
 * The page hands over its layout (scroll offsets of each part) with setLayout(), then calls
 * frame(scrollY, seconds) every animation frame. frame() returns false when nothing needed
 * drawing (the screen is all paper), so the caller can idle.
 *
 * Colors come from the theme the page is showing (src/lib/palettes.ts). setPalette() recolors
 * everything in place, changing only colors and uniforms, never geometry or shaders.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { currentVariant, type Variant } from '../../lib/palettes';

/** leave: the scroll offset where the camera starts for the next scene (main.ts holds it while the act's last block, or its chart, is still being read). */
export type ActLayout = { scene: string; top: number; bottom: number; stageTop: number; stageH: number; leave?: number; peel?: number };
export type Layout = {
  vh: number;
  breakTop: number;
  breakH: number;
  acts: ActLayout[];
  more?: { top: number; trip: number; bottom: number };
  /** The whole timeline's section: the camera climbs over the whole thread while it is read. */
  overview?: { top: number; bottom: number };
  returnTop: number;
  returnH: number;
  /** Draws the opening, as it looked at the start of the break, onto the paper sheet (CSS px, scaled by k). */
  drawPaper?: (g: CanvasRenderingContext2D, k: number) => void;
};

type Station = { pos: THREE.Vector3; look: THREE.Vector3 };
type Key = { y: number; st: Station };

const FOV = 40;

/**
 * Each act has its own light, the way each beat of the reference video has its own world,
 * each in one of Andrew's Pantone swatches (Dec 1 2026): the horizon glow brightens and dims, the fog thickens and thins,
 * the stars come out, and at the workshop and after it a moon rises. No orange dawn or rose
 * dusk (Andrew: a warm sky right after the opening read as a bug). Kept dark enough that the
 * page's light text always reads.
 */
type Mood = { glow: string; accent: string; glowK: number; sun: string; sunK: number; sunEl: number; sunAz: number; sunSize: number; fog: number; stars: number };
const MOODS: Record<string, Mood> = {
  dojo: { glow: '#b7c59f', accent: '#b7c59f', glowK: 0.85, sun: '#e4f0ff', sunK: 0, sunEl: 0.3, sunAz: 0.3, sunSize: 0.018, fog: 1, stars: 0.3 },
  sales: { glow: '#94cccf', accent: '#94cccf', glowK: 0.95, sun: '#e4f0ff', sunK: 0, sunEl: 0.3, sunAz: 0.3, sunSize: 0.018, fog: 0.95, stars: 0.2 },
  pine: { glow: '#b7c8c1', accent: '#b7c8c1', glowK: 1.0, sun: '#e4f0ff', sunK: 0, sunEl: 0.3, sunAz: 0.3, sunSize: 0.018, fog: 0.9, stars: 0.15 },
  splunk: { glow: '#6086a3', accent: '#6086a3', glowK: 0.75, sun: '#e4f0ff', sunK: 0, sunEl: 0.3, sunAz: 0.3, sunSize: 0.018, fog: 1.12, stars: 0.12 },
  essay: { glow: '#e7d2bf', accent: '#e7d2bf', glowK: 0.8, sun: '#e4f0ff', sunK: 0, sunEl: 0.3, sunAz: 0.3, sunSize: 0.018, fog: 1.25, stars: 0.3 },
  workshop: { glow: '#bda790', accent: '#bda790', glowK: 0.8, sun: '#e4f0ff', sunK: 0.55, sunEl: 0.28, sunAz: 0.3, sunSize: 0.018, fog: 0.95, stars: 1 },
  more: { glow: '#9b979b', accent: '#94cccf', glowK: 0.7, sun: '#e4f0ff', sunK: 0.45, sunEl: 0.35, sunAz: 0.5, sunSize: 0.016, fog: 0.92, stars: 1 },
};
const D = 10; // camera distance to the paper sheet

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** A sine ease: starts and ends at rest like easeInOut, but its fastest moment is half as fast. */
const easeSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** 1 near a set, easing to 0 at the distance it stops being drawn, for lights that fog does not dim. */
const nearFade = (d: number, gate: number) => smooth(clamp((gate - d) / (gate * 0.35)));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Soft round lights: one shader for seats, crowd, sparks and stars. */
function glowMaterial(color: string, scale: number) {
  // Additive on a night world, painted (normal blending) on a daylight one: see setPalette.
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uScale: { value: scale }, uMax: { value: 90 }, uDay: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      uniform float uScale;
      uniform float uMax;
      varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uMax, aSize * uScale / max(0.1, -mv.z));
        vAlpha = aAlpha;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uDay;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a;
        // By day a light cannot glow, so it is a small crisp dot of color instead (the
        // sprite is sized for a soft glow, so the dot takes only its middle).
        a = mix(a, smoothstep(0.24, 0.18, d), uDay);
        // By night a light brightens a little at its heart, staying its own color rather than
        // turning white (Andrew: the teal had too much white in it); by day it is painted flat.
        gl_FragColor = vec4(mix(uColor * (0.85 + 0.4 * a), uColor, uDay), a * vAlpha);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function points(n: number, color: string, scale: number) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  const p = new THREE.Points(geo, glowMaterial(color, scale));
  p.frustumCulled = false;
  return p;
}

export function createWorld(canvas: HTMLCanvasElement, opts: { mobile: boolean }) {
  const { mobile } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  // Quality steps, sharpest first. The dusk is soft (fog, glows), and the paper's picture is
  // at most 2048 px wide, so 1.5 looks the same as 2 on a Retina screen at about half the
  // pixels. degrade() steps down when frames run slow (main.ts watches the frame times).
  const dpr = window.devicePixelRatio || 1;
  const ratios = [...new Set([1.5, 1.25, 1].map((r) => Math.min(dpr, r)))];
  let level = 0;
  renderer.setPixelRatio(ratios[0]);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  let pal: Variant = currentVariant();
  const scene = new THREE.Scene();
  const background = new THREE.Color(pal.css.dusk);
  scene.background = background;
  const fog = new THREE.FogExp2(pal.world.skyMid, mobile ? 0.026 : 0.022);
  scene.fog = fog;
  /** The distance at which the fog leaves 1% of a thing showing. */
  const fogFar = Math.sqrt(Math.log(100)) / fog.density;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 700);
  scene.add(camera);

  // ---------- Film: a glow around bright lights and, on a wide screen, soft focus ----------
  // The video's look: lights bloom, and what is far from the set in focus goes soft. The glow
  // is off while the screen is the page's paper (it must match the CSS exactly), and both
  // step down when frames run slow (degrade). A phone gets the glow only.
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.62);
  composer.addPass(bloom);
  const bokeh = new BokehPass(scene, camera, { focus: 20, aperture: 0.00035, maxblur: 0.005 });
  bokeh.enabled = !mobile;
  composer.addPass(bokeh);
  composer.addPass(new OutputPass());
  let bloomOn = true;
  const focusTo = new THREE.Vector3();
  let cueFn: ((kind: 'fold' | 'drip' | 'whoosh' | 'swell') => void) | null = null;
  const cuePrev: Record<string, number> = {};
  /** Asks for a sound when a value crosses a threshold going forward (not on a jump). */
  const cueAt = (key: string, v: number, at: number, kind: 'fold' | 'drip' | 'whoosh' | 'swell') => {
    const p = cuePrev[key];
    cuePrev[key] = v;
    if (p === undefined || !cueFn) return;
    if (p < at && v >= at && v - p < 0.35) cueFn(kind);
  };

  // ---------- Sky: indigo overhead, a warm glow low in the distance ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() },
        uMid: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() },
        uGlowK: { value: 0.85 },
        uSunDir: { value: new THREE.Vector3(0.3, 0.05, -1).normalize() },
        uSunCol: { value: new THREE.Color() },
        uSunK: { value: 0 },
        uSunSize: { value: 0.04 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uGlow; uniform float uGlowK;
        uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunK; uniform float uSunSize;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.55, h));
          float glow = exp(-abs(h + 0.02) * 9.0) * smoothstep(0.2, -1.0, dir.z) * uGlowK;
          c = mix(c, uGlow, glow);
          // A low sun or a moon: a disc with a soft halo around it.
          float sd = max(dot(dir, uSunDir), 0.0);
          float disc = smoothstep(cos(uSunSize), cos(uSunSize * 0.7), sd);
          float halo = pow(sd, 160.0) * 0.45 + pow(sd, 16.0) * 0.16;
          c += uSunCol * (disc + halo) * uSunK;
          c = mix(c, uMid * 0.7, smoothstep(0.0, -0.4, h));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          // Dither: dark gradients band badly in 8 bits.
          float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor.rgb += (n - 0.5) / 160.0;
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  // ---------- Light ----------
  const hemi = new THREE.HemisphereLight('#ffffff', '#000000', 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(6, 12, 8);
  scene.add(sun);

  const scaleFor = () => (canvas.clientHeight * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  const glowMats: THREE.ShaderMaterial[] = [];
  const glow = (n: number, color = '#ffffff') => {
    const p = points(n, color, scaleFor());
    glowMats.push(p.material as THREE.ShaderMaterial);
    return p;
  };

  // ---------- Stars ----------
  const rand = rng(7);
  const starCount = mobile ? 500 : 1300;
  const stars = glow(starCount);
  (stars.material as THREE.ShaderMaterial).fog = false;
  {
    const pos = stars.geometry.getAttribute('position') as THREE.BufferAttribute;
    const size = stars.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    const alpha = stars.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
    for (let i = 0; i < starCount; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const y = Math.abs(u) * 0.9 + 0.06;
      const r = Math.sqrt(1 - y * y);
      pos.setXYZ(i, Math.cos(th) * r * 380, y * 380, Math.sin(th) * r * 380);
      size.setX(i, 1.2 + rand() * 2.2);
      alpha.setX(i, 0.25 + rand() * 0.6);
    }
  }
  scene.add(stars);

  // ---------- Paper ----------
  const paperColor = new THREE.Color(pal.css.paper);
  function paperCanvas(draw?: (g: CanvasRenderingContext2D, k: number) => void) {
    const c = document.createElement('canvas');
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    // Before the page shows the canvas it has no size yet; draw at the window's size then.
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    const w = Math.min(2048, Math.round(cw * pr));
    const h = Math.min(2048, Math.round(ch * pr));
    const k = w / cw;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = pal.css.paper;
    g.fillRect(0, 0, w, h);
    if (draw) {
      try {
        draw(g, k);
      } catch (err) {
        console.warn('paper snapshot skipped:', err);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    // Upload now (with its mipmaps), not on the first frame of the fold, which hitched.
    renderer.initTexture(t);
    return t;
  }
  let texPage = paperCanvas();
  let texPlain = paperCanvas();
  const sheetGeo = new THREE.PlaneGeometry(1, 1);
  sheetGeo.translate(0, 0.5, 0);
  // Unlit, so it is exactly the CSS paper while flat. Once it lands, its far edge and sides
  // fade out (uFade), so the floor melts into the dusk instead of ending in a hard line.
  const sheetMat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: null },
      uHasMap: { value: 0 },
      uPaper: { value: paperColor.clone() },
      uShade: { value: 1 },
      uFloor: { value: 0.5 },
      uFade: { value: 0 },
      uInk: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uHasMap;
      uniform vec3 uPaper;
      uniform float uShade;
      uniform float uFade;
      uniform float uInk;
      varying vec2 vUv;
      void main() {
        // The picture's top edge is cut at the screen's top, often through a word; its top
        // strip fades to plain paper (under the masthead's own paper band, so never seen go).
        float ink = uInk * (1.0 - smoothstep(0.9, 0.985, vUv.y));
        vec3 c = uHasMap > 0.5 ? mix(uPaper, texture2D(map, vUv).rgb, ink) : uPaper;
        c *= uShade;
        float far = smoothstep(0.3, 1.0, vUv.y);
        float side = 1.0 - smoothstep(0.0, 0.14, min(vUv.x, 1.0 - vUv.x));
        float a = 1.0 - uFade * max(far, side);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
        // Dither: the shaded paper is a slow gradient that bands in 8 bits.
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor.rgb += (n - 0.5) / 255.0;
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  scene.add(sheet);
  const backMat = new THREE.MeshLambertMaterial({ color: paperColor, side: THREE.BackSide });
  const back = new THREE.Mesh(sheetGeo, backMat);
  sheet.add(back);

  // ---------- The route grows a tree ----------
  // The sets stand on a tree's trunk and branches, so the thread that runs through them in
  // scroll order grows it, and the overview at the end reveals it (Andrew's idea, Nov 29
  // 2026; it was his initials for a while). Tree units: x across, d up the tree, 1 tall. In
  // the world the tree grows away from the camera (-z), so most trips go forward, and the
  // overview camera looks down the same way, so the tree stands upright on screen.
  //   An evergreen: one trunk from the root (0,0) up to its top (0,1), with branches leaving it
  //   in turn, left and right, each drooping a little, so its tip (the set) sits lower than
  //   where it leaves. The pencil goes out a branch and straight back to the trunk, then on up,
  //   and wherever the camera stands at a set, the trunk is still ahead of it. The last branch
  //   leaves the top, to the right.
  const TS = 70;
  const TW = (x: number, d: number, y = 0) => new THREE.Vector3(x * TS, y, -d * TS);
  const T_ROOT = [0, 0];
  const T_N1 = [0, 0.3];
  const T_N2 = [0, 0.48];
  const T_N3 = [0, 0.66];
  const T_N4 = [0, 0.84];
  const T_TOP = [0, 1];
  const T_SALES = [-0.26, 0.2];
  const T_PINE = [0.26, 0.38];
  const T_SPLUNK = [-0.24, 0.56];
  const T_ESSAY = [0.22, 0.74];
  const T_TWIG = [0.24, 1.1];
  const at = (p: number[], y = 0) => TW(p[0], p[1], y);

  // ---------- Dojo: 103 seats, about 70 lit ----------
  const SEATS = 103;
  const LIT = 70;
  // A soft classroom chair: a rounded seat and back on a single post and foot.
  const seatGeo = mergeGeometries([
    new RoundedBoxGeometry(0.38, 0.07, 0.34, 3, 0.03).translate(0, 0.22, 0),
    new RoundedBoxGeometry(0.38, 0.3, 0.06, 3, 0.03).rotateX(-0.12).translate(0, 0.42, 0.15),
    new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8).translate(0, 0.1, 0),
    new THREE.CylinderGeometry(0.13, 0.15, 0.025, 16).translate(0, 0.012, 0),
  ].map((g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)))!;
  const seats = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0 }), SEATS);
  const seatBase: THREE.Vector3[] = [];
  const seatScale = { v: 1 };
  const order = Array.from({ length: SEATS }, (_, i) => i);
  {
    const r = rng(103);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  const litRank = new Array(SEATS).fill(0);
  order.forEach((seat, rank) => (litRank[seat] = rank));
  const seatGlow = glow(SEATS);
  scene.add(seats, seatGlow);
  const dim = new THREE.Color();
  const lit = new THREE.Color();
  const tmpC = new THREE.Color();
  for (let i = 0; i < SEATS; i++) seats.setColorAt(i, dim);

  // ---------- Salesforce: pages stream into one skill ----------
  // The skill sits at the tip of the lowest branch, on the left.
  const S = at(T_SALES, 2.2).add(new THREE.Vector3(-2.8, 0, 0));
  const PAGES_S = 14;
  const pageGeo = new THREE.PlaneGeometry(1, 1.32);
  const pageMat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const salesPages = new THREE.InstancedMesh(pageGeo, pageMat, PAGES_S);
  const salesPagePose: { p: THREE.Vector3; r: THREE.Euler }[] = [];
  {
    const r = rng(11);
    for (let i = 0; i < PAGES_S; i++) {
      const a = (i / PAGES_S) * Math.PI * 1.2 - Math.PI * 0.6;
      salesPagePose.push({
        p: new THREE.Vector3(S.x - 3.6 + Math.cos(a) * 1.6 + (r() - 0.5) * 0.8, S.y + Math.sin(a) * 2.6 + (r() - 0.5) * 0.3, S.z + (r() - 0.5) * 2.4),
        r: new THREE.Euler((r() - 0.5) * 0.5, 0.5 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.4),
      });
    }
  }
  const skillPos = new THREE.Vector3(S.x + 2.8, S.y, S.z);
  const skill = new THREE.Group();
  skill.position.copy(skillPos);
  const skillCore = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }),
  );
  skillCore.scale.setScalar(0.62);
  const skillEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: '#f6e7c8' }),
  );
  skill.add(skillCore, skillEdges);
  skillEdges.material.transparent = true;
  // The skill starts as a flat sheet, a cube's net in paper with teal creases, and folds
  // itself shut (Andrew: transitions like paper folding into a boat). Six faces on hinges;
  // at a quarter turn each the box is closed, and then it lights up as the skill.
  const netMat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false });
  const creaseMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 });
  const faceGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const faceEdge = new THREE.EdgesGeometry(faceGeo);
  const netFace = (dx: number, dz: number) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(faceGeo, netMat);
    const e = new THREE.LineSegments(faceEdge, creaseMat);
    m.position.set(dx, 0, dz);
    e.position.set(dx, 0, dz);
    g.add(m, e);
    return g;
  };
  const net = new THREE.Group();
  net.position.y = -0.5;
  net.add(netFace(0, 0));
  const hinges: { g: THREE.Group; axis: 'x' | 'z'; sign: number }[] = [];
  const hinge = (parent: THREE.Object3D, hx: number, hz: number, fx: number, fz: number, axis: 'x' | 'z', sign: number) => {
    const h = new THREE.Group();
    h.position.set(hx, 0, hz);
    h.add(netFace(fx, fz));
    parent.add(h);
    hinges.push({ g: h, axis, sign });
    return h;
  };
  hinge(net, 0.5, 0, 0.5, 0, 'z', 1);
  hinge(net, -0.5, 0, -0.5, 0, 'z', -1);
  hinge(net, 0, 0.5, 0, 0.5, 'x', -1);
  // The lid hangs off the back face's far edge and folds over last.
  const netBack = hinge(net, 0, -0.5, 0, -0.5, 'x', 1);
  hinge(netBack, 0, -1, 0, -0.5, 'x', 1);
  skill.add(net);
  let skillSpin = 0;
  let skillT = -1;
  const SPARKS = mobile ? 160 : 260;
  const sparks = glow(SPARKS);
  const sparkSeed = Array.from({ length: SPARKS }, (_, i) => ({ page: i % PAGES_S, off: rand(), lift: (rand() - 0.5) * 2.2, speed: 0.18 + rand() * 0.16 }));
  const skillHalo = glow(1);
  (skillHalo.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, skillPos.x, skillPos.y, skillPos.z);
  // The halo sits inside the cube; both are see-through and at one spot, so left to the
  // renderer's depth sort they swapped order from one frame to the next and the glow blinked.
  // The cube also writes no depth, or its turning faces hid the glow on some frames.
  salesPages.frustumCulled = false;
  skill.traverse((o: THREE.Object3D) => (o.renderOrder = 1));
  skillHalo.renderOrder = 2;
  scene.add(salesPages, skill, sparks, skillHalo);

  // ---------- Pinecone: the bars ----------
  // The bars stand at the tip of the next branch up, on the right.
  const P = at(T_PINE).add(new THREE.Vector3(0, 0, -1.4));
  const small = [11, 89, 18, 4];
  const large = [84, 100, 84, 51];
  const BAR_H = 0.055;
  const barGeo = new THREE.BoxGeometry(0.9, 1, 0.9).translate(0, 0.5, 0);
  const smallBars = small.map((v, i) => {
    const m = new THREE.Mesh(barGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#000000' }));
    m.position.set(P.x + (i - 1.5) * 1.6, P.y, P.z);
    scene.add(m);
    return m;
  });
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false });
  const ghostLine = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
  const largeBars = large.map((v, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(barGeo, ghostMat), new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), ghostLine));
    g.position.set(P.x + (i - 1.5) * 1.6 + 0.35, P.y, P.z - 1.5);
    scene.add(g);
    return g;
  });
  const grid = new THREE.GridHelper(16, 16, '#ffffff', '#ffffff');
  grid.position.copy(P).add(new THREE.Vector3(0, 0.001, -0.6));
  scene.add(grid);
  // The playable moment: the solid bars show the chosen model, the ghosts the other one,
  // and the chosen condition is lit. A switch eases every bar to its new value.
  const MODELS = [small, large];
  let pineModel = 0;
  let pineCond = 1;
  const solidNow = Float32Array.from(small);
  const ghostNow = Float32Array.from(large);
  let lastTime = -1;
  let pineRisen = 0;
  // Only the solid bars: the see-through bars of the other model are gone (Andrew: clearer
  // without them); the chart's model switch changes model.
  const pickables: THREE.Object3D[] = [...smallBars];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hits: THREE.Intersection[] = [];

  // ---------- Essay: a line of words drifts apart into fragments ----------
  // The words are the end of the essay's title as the page prints it ("the limits of
  // language"), cut into slips at each space and a few times inside each word. The slips
  // carry a mask of the words, colored in the shader, so a theme change is two uniforms.
  // The words float at the tip of the fourth branch, on the right.
  const E = at(T_ESSAY, 4).add(new THREE.Vector3(0, 0, -0.35));
  const FRAGS = 24;
  const essayTitle = document.getElementById('essay-h')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const phrase = essayTitle.split(/,\s*(?:and\s+)?/).pop()!.replace(/\.$/, '');
  const phraseCanvas = document.createElement('canvas');
  phraseCanvas.width = 2048;
  phraseCanvas.height = 256;
  const phraseTex = new THREE.CanvasTexture(phraseCanvas);
  phraseTex.colorSpace = THREE.NoColorSpace;
  phraseTex.anisotropy = 4;
  const fragGeo = new THREE.PlaneGeometry(1, 1);
  const fragUv = new THREE.InstancedBufferAttribute(new Float32Array(FRAGS * 2), 2);
  const fragFade = new THREE.InstancedBufferAttribute(new Float32Array(FRAGS).fill(1), 1);
  fragGeo.setAttribute('aUv', fragUv);
  fragGeo.setAttribute('aFade', fragFade);
  const wordMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { map: { value: null }, uPaper: { value: new THREE.Color() }, uInk: { value: new THREE.Color() } },
    ]),
    vertexShader: /* glsl */ `
      attribute vec2 aUv;
      attribute float aFade;
      varying vec2 vUv;
      varying float vFade;
      #include <fog_pars_vertex>
      void main() {
        vUv = vec2(aUv.x + uv.x * aUv.y, uv.y);
        vFade = aFade;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 uPaper;
      uniform vec3 uInk;
      varying vec2 vUv;
      varying float vFade;
      #include <fog_pars_fragment>
      void main() {
        float ink = texture2D(map, vUv).r;
        gl_FragColor = vec4(mix(uPaper, uInk, ink), vFade);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  wordMat.uniforms.map.value = phraseTex;
  const words = new THREE.InstancedMesh(fragGeo, wordMat, FRAGS);
  words.count = 0;
  words.frustumCulled = false;
  type Frag = { cx: number; w: number; word: number; dir: THREE.Vector3; rot: THREE.Euler; loss: number; delay: number };
  const frags: Frag[] = [];
  let slipW = 1;
  let slipH = 1;
  let nWords = 1;
  let phraseFont = '';
  const CRUMBS = mobile ? 28 : 44;
  const crumbs = glow(CRUMBS);
  const crumbSeed = Array.from({ length: CRUMBS }, () => ({ frag: 0, edge: 0, y: 0, dir: new THREE.Vector3() }));
  scene.add(words, crumbs);

  /** Draws the phrase into its mask and cuts it into slips. Run again once the page's font has loaded. */
  function drawPhrase() {
    // Set in the site's display face, like the name on the opening (Andrew, Nov 29 2026;
    // the face became the deck's Unbounded on Dec 16 2026).
    const font = `500 150px 'Unbounded Deck', ui-sans-serif, system-ui, sans-serif`;
    const real = !!document.fonts?.check(font);
    if (!phrase || (phraseFont && (phraseFont === 'real' || !real))) return;
    phraseFont = real ? 'real' : 'fallback';
    const g = phraseCanvas.getContext('2d')!;
    g.fillStyle = '#000';
    g.fillRect(0, 0, phraseCanvas.width, phraseCanvas.height);
    let size = 150;
    g.font = font;
    (g as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = 'expanded';
    let tw = g.measureText(phrase).width;
    if (tw > phraseCanvas.width - 160) {
      size = Math.floor((size * (phraseCanvas.width - 160)) / tw);
      g.font = `500 ${size}px 'Unbounded Deck', ui-sans-serif, system-ui, sans-serif`;
      tw = g.measureText(phrase).width;
    }
    const pad = size * 0.45;
    const x0 = (phraseCanvas.width - tw) / 2;
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.fillText(phrase, x0, phraseCanvas.height * 0.54);
    phraseTex.needsUpdate = true;

    // Cut points: the middle of each space, and one to three cuts inside each word.
    const r = rng(2022);
    const cuts = [x0 - pad];
    const parts = phrase.split(' ');
    nWords = parts.length;
    const wordOf: number[] = [];
    let at = 0;
    parts.forEach((wd, wi) => {
      const a = x0 + g.measureText(phrase.slice(0, at)).width;
      const b = x0 + g.measureText(phrase.slice(0, at + wd.length)).width;
      const inner = Math.min(3, Math.max(1, Math.round((b - a) / (size * 1.2))));
      for (let k = 1; k <= inner; k++) cuts.push(a + ((b - a) * (k + (r() - 0.5) * 0.5)) / (inner + 1));
      const next = at + wd.length + 1;
      cuts.push(wi === parts.length - 1 ? b + pad : (b + x0 + g.measureText(phrase.slice(0, next)).width) / 2);
      at = next;
    });
    cuts.sort((p, q) => p - q);
    const n = Math.min(FRAGS, cuts.length - 1);
    const left = cuts[0];
    const width = cuts[n] - left;
    slipW = mobile ? 4.2 : 5.6;
    slipH = (slipW * phraseCanvas.height) / width;
    frags.length = 0;
    for (let k = 0; k < n; k++) {
      const mid = (cuts[k] + cuts[k + 1]) / 2;
      let word = 0;
      for (let wi = 0, acc = 0; wi < parts.length; wi++) {
        const end = x0 + g.measureText(phrase.slice(0, acc + parts[wi].length)).width;
        word = wi;
        if (mid <= end + size * 0.15) break;
        acc += parts[wi].length + 1;
      }
      wordOf.push(word);
      frags.push({
        cx: ((mid - left) / width - 0.5) * slipW,
        w: ((cuts[k + 1] - cuts[k]) / width) * slipW,
        word,
        dir: new THREE.Vector3((r() - 0.5) * 1.6, (r() - 0.62) * 2.6, -0.5 - r() * 4.5),
        rot: new THREE.Euler((r() - 0.5) * 1.4, (r() - 0.5) * 1.8, (r() - 0.5) * 1.2),
        loss: 0.2 + r() * 0.8,
        delay: r(),
      });
      fragUv.setXY(k, cuts[k] / phraseCanvas.width, (cuts[k + 1] - cuts[k]) / phraseCanvas.width);
    }
    fragUv.needsUpdate = true;
    words.count = n;
    crumbSeed.forEach((c) => {
      c.frag = Math.floor(r() * n);
      c.edge = r() < 0.5 ? -0.5 : 0.5;
      c.y = (r() - 0.5) * 0.8;
      c.dir.set((r() - 0.5) * 1.2, -0.4 - r() * 1.6, (r() - 0.5) * 1.4);
    });
    renderer.initTexture(phraseTex);
  }
  drawPhrase();

  // ---------- Splunk: scattered pages snap into order ----------
  // The page grid hangs at the tip of the third branch, on the left.
  const Q = at(T_SPLUNK, 8).add(new THREE.Vector3(0, 0, -0.5));
  const PAGES_Q = 64;
  // One page for each writer taught. They peel off the Pinecone bars (see the bars), fly
  // in behind the pen, scatter, then fall into order. (Cubes were tried; Andrew preferred
  // these plain grey pages.)
  const splunkPages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.74, 0.96), pageMat, PAGES_Q);
  /** Which bar each page peels from, and how high up it, top pages first (set once). */
  const pageBar = new Uint8Array(PAGES_Q);
  const pageAt = new Float32Array(PAGES_Q);
  {
    // As many from each bar as its height share (11, 89, 18, 4), at least two each.
    const shares = [11, 89, 18, 4];
    const total = shares.reduce((a, b) => a + b, 0);
    const counts = shares.map((v) => Math.max(2, Math.round((v / total) * PAGES_Q)));
    while (counts.reduce((a, b) => a + b, 0) > PAGES_Q) counts[1]--;
    while (counts.reduce((a, b) => a + b, 0) < PAGES_Q) counts[1]++;
    let k = 0;
    counts.forEach((n, b) => {
      for (let j = 0; j < n; j++, k++) {
        pageBar[k] = b;
        pageAt[k] = (j + 0.5) / n;
      }
    });
  }
  /** How far the bars have peeled into pages (0 whole, 1 gone), and the whole move (0 to 1). */
  let barPeel = 0;
  let barMove = 0;
  /** The trip from the end of the Pinecone act to the arrival at Splunk (0 to 1). */
  let splTrip = 0;
  const scatter: { p: THREE.Vector3; r: THREE.Euler; delay: number }[] = [];
  const ordered: THREE.Vector3[] = [];
  {
    const r = rng(60);
    for (let i = 0; i < PAGES_Q; i++) {
      scatter.push({
        p: new THREE.Vector3(Q.x + (r() - 0.5) * 18, Q.y + (r() - 0.5) * 11, Q.z + (r() - 0.5) * 10),
        r: new THREE.Euler((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3),
        delay: r(),
      });
      const col = i % 8;
      const row = Math.floor(i / 8);
      ordered.push(new THREE.Vector3(Q.x + (col - 3.5) * 0.88, Q.y + (3.5 - row) * 1.1, Q.z));
    }
  }
  // Their pages travel (see flock), so a bounding sphere measured once would cull them.
  splunkPages.frustumCulled = false;
  scene.add(splunkPages);

  // ---------- Workshop: a compass, 200+ lights in rings around it ----------
  // A talk about positioning yourself to make good decisions: a compass rose drawn in light on
  // the floor, the crowd's lights in rings around it (they come on ring by ring, from the
  // inside). The pen that draws the thread becomes the needle: on the pivot it grows to the
  // rose's size and swings, overshoots and settles toward the last branch (Andrew; a needle
  // of its own came first). The rose turns slowly with the scroll. (A lamp over a crowd came first, then a crossroads; Andrew chose the compass.)
  // It stands at the top of the trunk.
  const W = at(T_TOP).add(new THREE.Vector3(0, 0, 1));
  const CROWD = 216;
  const crowd = glow(CROWD);
  /** Which ring each light is in, scaled 0 to 10 (inner rings come on first). */
  const crowdRow = new Float32Array(CROWD);
  /** Which of the five rings each light is in. */
  const crowdRing = new Uint8Array(CROWD);
  /** The compass's pivot, where the thread arrives. */
  const fork = new THREE.Vector3(W.x, 0.06, W.z - 1);
  const ROSE = 4.2;
  const CROWD_RINGS = [1.5, 1.85, 2.2, 2.55, 2.9].map((k) => k * ROSE);
  // A traditional compass rose (Andrew: less like a pentagram): four long cardinal points
  // and four short ones between them, each split down its middle into a lighter and a darker
  // half, north in the teal; a double outer ring with tick marks round it, and N, E, S and W
  // lettered just outside. A needle on the pivot points at the pen as it comes, then settles
  // down the last branch, where the pen goes next.
  const roseMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
  const fillMat = (c = '#ffffff') => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const roseLight = fillMat();
  const roseDark = fillMat();
  const roseNorth = fillMat();
  const roseNorthDark = fillMat();
  const letterMat: THREE.SpriteMaterial[] = [];
  const tri = (pts: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    return g;
  };
  const roseMesh = new THREE.Group();
  {
    const pieces: THREE.BufferGeometry[] = [];
    const line = (a: THREE.Vector3, b: THREE.Vector3, w = 0.035) => pieces.push(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, w, 4, false));
    const ring = (r: number, w = 0.035) => {
      const pts = Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * r, 0, Math.sin((i / 96) * Math.PI * 2) * r));
      pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, w, 4, true));
    };
    ring(ROSE * 1.12, 0.04);
    ring(ROSE * 1.0, 0.025);
    ring(ROSE * 0.22, 0.025);
    // Ticks between the two outer rings: every 5 degrees, longer every 45.
    for (let t = 0; t < 72; t++) {
      const a = (t / 72) * Math.PI * 2;
      const d = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
      const inner = t % 9 === 0 ? 0.93 : 1.0;
      line(d.clone().multiplyScalar(ROSE * inner), d.clone().multiplyScalar(ROSE * 1.12), t % 9 === 0 ? 0.03 : 0.018);
    }
    const lines = new THREE.Mesh(mergeGeometries(pieces)!, roseMat);
    roseMesh.add(lines);
    // The points: the four between first and lower, then the four quarters over them.
    const halves = (k: number, y: number) => {
      const a = (k * Math.PI) / 4;
      const len = k % 2 ? ROSE * 0.6 : ROSE * 0.96;
      const w = len * (k % 2 ? 0.17 : 0.15);
      const dx = Math.sin(a);
      const dz = -Math.cos(a);
      const px = -dz;
      const pz = dx;
      const tip = [dx * len, y, dz * len];
      const left = [px * w, y, pz * w];
      const right = [-px * w, y, -pz * w];
      const o = [0, y, 0];
      const north = k === 0;
      roseMesh.add(new THREE.Mesh(tri([...o, ...left, ...tip]), north ? roseNorth : roseLight));
      roseMesh.add(new THREE.Mesh(tri([...o, ...tip, ...right]), north ? roseNorthDark : roseDark));
    };
    for (const k of [1, 3, 5, 7]) halves(k, 0.005);
    for (const k of [0, 2, 4, 6]) halves(k, 0.012);
    // N, E, S and W just outside the ring. The rose turns with the scroll, so they are
    // labels that always face the camera: each rides round with its point but stays upright.
    ['N', 'E', 'S', 'W'].forEach((ch, k) => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = '#ffffff';
      g.font = '500 92px "Geist Deck", system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ch, 64, 70);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.SpriteMaterial({ map: tex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
      letterMat.push(m);
      const label = new THREE.Sprite(m);
      label.scale.setScalar(ROSE * 0.26);
      const a = (k * Math.PI) / 2;
      label.position.set(Math.sin(a) * ROSE * 1.32, ROSE * 0.1, -Math.cos(a) * ROSE * 1.32);
      roseMesh.add(label);
    });
    roseMesh.traverse((o) => (o.renderOrder = 1));
    // Built round its own middle and set down on the pivot, so it can turn with the scroll.
    roseMesh.position.set(fork.x, 0.06, fork.z);
  }
  const needleN = fillMat();
  const needleS = fillMat();
  const NDL = ROSE * 0.8;
  const NDW = ROSE * 0.075;
  const needle = new THREE.Group();
  needle.add(
    new THREE.Mesh(tri([0, 0, -NDL, NDW, 0, 0, -NDW, 0, 0]), needleN),
    new THREE.Mesh(tri([0, 0, NDL, -NDW, 0, 0, NDW, 0, 0]), needleS),
    new THREE.Mesh(new THREE.CircleGeometry(NDW * 1.2, 24).rotateX(-Math.PI / 2).translate(0, 0.01, 0), needleS),
  );
  needle.traverse((o) => (o.renderOrder = 2));
  needle.position.set(fork.x, 0.2, fork.z);
  let needleAngle = 0;
  const needleTo = new THREE.Vector3();
  {
    const pos = crowd.geometry.getAttribute('position') as THREE.BufferAttribute;
    const size = crowd.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    const r = rng(200);
    // Five rings, with an opening toward the camera so the rose stays in view.
    const rings = CROWD_RINGS;
    const span = (Math.PI * 2 * 300) / 360;
    const total = rings.reduce((x, rr) => x + rr, 0);
    let placed = 0;
    rings.forEach((rr, ri) => {
      const n = ri === rings.length - 1 ? CROWD - placed : Math.round((CROWD * rr) / total);
      for (let k = 0; k < n && placed < CROWD; k++) {
        const a = Math.PI / 2 + (Math.PI * 2 - span) / 2 + ((k + 0.5) / n) * span + (r() - 0.5) * 0.02;
        pos.setXYZ(placed, fork.x + Math.cos(a) * rr, 0.32 + (r() - 0.5) * 0.1, fork.z + Math.sin(a) * rr);
        size.setX(placed, 0.62 + r() * 0.2);
        crowdRow[placed] = (ri / (rings.length - 1)) * 10;
        crowdRing[placed] = ri;
        placed++;
      }
    });
  }
  // The needle settles pointing out along the twig the side projects travel.
  const toTwig = at(T_TWIG).sub(at(T_TOP)).normalize();
  /** The pen's half-length as the needle, and its swing (radians per second). */
  const NL = ROSE * 0.85;
  let penSpin = 0;
  const needleA = new THREE.Vector3();
  const needleB = new THREE.Vector3();
  // A light at the pivot (kept off: the pencil arriving there is enough).
  const lamp = glow(1);
  (lamp.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, fork.x, fork.y + 0.25, fork.z);
  (lamp.geometry.getAttribute('aSize') as THREE.BufferAttribute).setX(0, 2.2);
  // The floor fades in only as the camera heads for the workshop; seen from the essay or
  // Splunk it was a dark oval near the horizon.
  const floorMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 48), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(fork.x, W.y, fork.z);
  /** The rose's turn that points its north down the last branch. */
  const ROSE_TO = Math.atan2(-toTwig.x, -toTwig.z);
  const crowdBase = Float32Array.from((crowd.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array);
  let crowdMoved = false;
  // The floor is see-through, and these lights write no depth, so left to the renderer's
  // distance sort the floor could paint over them: it goes down first, then the rose and the
  // lights.
  floor.renderOrder = -1;
  crowd.renderOrder = 3;
  scene.add(floor, roseMesh, needle, crowd, lamp);
  // Water: the essay's words come down as drops on the pivot, and each drop sends a ripple
  // across the floor that stops where a ring of the crowd stands and lights it (Andrew:
  // transitions like the video's paper boat on water). One drop and one ripple per ring.
  const RIPPLE_AT = (j: number) => 0.03 + j * 0.09;
  const RIPPLE_LEN = 0.16;
  const rippleMat = CROWD_RINGS.map(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  const rippleGeo = new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2);
  const ripples = rippleMat.map((m) => {
    const r = new THREE.Mesh(rippleGeo, m);
    r.position.set(fork.x, 0.1, fork.z);
    r.renderOrder = 2;
    r.visible = false;
    scene.add(r);
    return r;
  });
  const drops = glow(CROWD_RINGS.length);
  drops.renderOrder = 3;
  scene.add(drops);

  // ---------- More: pages drifting past ----------
  // The side projects travel out the last branch, from the top to the right and a little
  // forward, the way the cards slide.
  const MORE_DIR = at(T_TWIG).sub(at(T_TOP)).normalize();
  const MORE_IN = at(T_TOP, 2.9).addScaledVector(MORE_DIR, 6);
  const M = new THREE.Vector3(MORE_IN.x - 6, 4, MORE_IN.z - 2);
  const DRIFT = mobile ? 26 : 44;
  const driftPages = new THREE.InstancedMesh(pageGeo, pageMat, DRIFT);
  const drift: { p: THREE.Vector3; r: THREE.Euler; spin: number }[] = [];
  {
    const r = rng(9);
    for (let i = 0; i < DRIFT; i++) {
      drift.push({
        // On a phone the heading takes the top of the screen, so the pages keep to the lower half.
        p: new THREE.Vector3(M.x + 12 + (r() - 0.5) * 100, mobile ? M.y - 2.5 - r() * 6 : M.y + (r() - 0.5) * 12, M.z - 6 - r() * 26),
        r: new THREE.Euler(r() * 6, r() * 6, r() * 6),
        spin: (r() - 0.5) * 0.4,
      });
    }
  }
  scene.add(driftPages);

  // ---------- Return: the sheet that flies back ----------
  const returnSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff', map: texPlain, fog: false, side: THREE.DoubleSide, depthTest: false, transparent: true, dithering: true }),
  );
  returnSheet.renderOrder = 10;
  returnSheet.visible = false;
  // In its own group, ordered last: a group's order sorts before an object's own, so the
  // compass, its needle and the skill cube (groups ordered 1 and 2) were drawn over the sheet
  // as it came back (Andrew saw them flash on the clean slate).
  const returnLayer = new THREE.Group();
  returnLayer.renderOrder = 10;
  returnLayer.add(returnSheet);
  camera.add(returnLayer);

  // ---------- The thread: one teal line through every set ----------
  // It starts on the landed paper and runs down the Dojo aisle, into the skill, along the
  // front of the Pinecone bars, under the Splunk grid, under the essay's words, to the fork
  // where the workshop's paths split, then out along the side projects. Its head grows
  // with the scroll, a little ahead of the camera, so the camera seems to follow it from set
  // to set. At the end the camera climbs and the whole thread shows at once, every set a
  // light on it: the timeline, from above (overview).
  const THREAD_SEG = mobile ? 900 : 1600;
  const THREAD_RAD = 6;
  // Drawn as a dashed route, not a solid tube (Andrew: the filled, even line read as heavy):
  // dashes about a third of a unit long, brightest just behind the tip and fading to a faint
  // trace further back, so the newest part of the path leads.
  const threadMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color() }, uHead: { value: 0 }, uLen: { value: 1 }, uOv: { value: 0 }, uGap: { value: new THREE.Vector2(2, 2) } }]),
    vertexShader: /* glsl */ `
      varying float vU;
      #include <fog_pars_vertex>
      void main() {
        vU = uv.x;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uHead;
      uniform float uLen;
      uniform float uOv;
      uniform vec2 uGap;
      varying float vU;
      #include <fog_pars_fragment>
      void main() {
        if (vU > uGap.x && vU < uGap.y) discard;
        float along = vU * uLen;
        float dash = step(0.42, fract(along / 0.34));
        float behind = (uHead - vU) * uLen;
        float trail = mix(0.28, 1.0, exp(-max(0.0, behind) / 9.0));
        // From high above the dotted route takes over and the dashes go.
        float a = dash * trail * (1.0 - uOv);
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    transparent: true,
    depthWrite: false,
  });
  const threadMesh = new THREE.Mesh(new THREE.BufferGeometry(), threadMat);
  threadMesh.frustumCulled = false;
  threadMesh.visible = false;
  let threadCurve: THREE.CatmullRomCurve3 | null = null;
  /**
   * From high above, the route is a dotted line, like the path in the opening and a route
   * on a map, not a solid stroke (Andrew). Even, crisp dots a fixed distance apart along the
   * thread, each a few pixels across with a faint halo, shown only where the pen has drawn.
   */
  const MAX_DOTS = 1600;
  const DOT_GAP = mobile ? 1.5 : 1.15;
  const dotsGeo = new THREE.BufferGeometry();
  dotsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_DOTS * 3), 3));
  dotsGeo.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(MAX_DOTS), 1));
  dotsGeo.setDrawRange(0, 0);
  const dotsMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uHead: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: 4 }, uGap: { value: new THREE.Vector2(2, 2) } },
    vertexShader: /* glsl */ `
      attribute float aU;
      uniform float uHead;
      uniform float uSize;
      uniform vec2 uGap;
      varying float vOn;
      void main() {
        vOn = aU <= uHead && (aU <= uGap.x || aU >= uGap.y) ? 1.0 : 0.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize * 2.4;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      uniform float uSize;
      varying float vOn;
      void main() {
        if (vOn < 0.5) discard;
        float d = length(gl_PointCoord - 0.5);
        float r = 0.5 / 2.4;
        float aa = 0.5 / (uSize * 2.4);
        float core = 1.0 - smoothstep(r - aa, r + aa, d);
        float halo = (1.0 - smoothstep(r, 0.5, d)) * 0.22;
        float a = max(core, halo) * uAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const dots = new THREE.Points(dotsGeo, dotsMat);
  dots.frustumCulled = false;
  dots.visible = false;
  const head = glow(1);
  /** The sets the thread passes, in the order it reaches them. */
  const NODE_NAMES = ['start', 'dojo', 'sales', 'pine', 'splunk', 'essay', 'workshop', 'more'] as const;
  const nodes = glow(NODE_NAMES.length);
  const nodeU = new Float32Array(NODE_NAMES.length);
  const nodeFocus = new Float32Array(NODE_NAMES.length);
  let focusNode = -1;
  /** Scroll offset to how far along the thread its head is (0 to 1), eased between keys. */
  let headKeys: { y: number; u: number }[] = [];
  /**
   * Between two sets the head moves with the camera, not on a clock of its own: how far it has
   * gone from one set's light to the next is how far the camera's gaze has turned from the one
   * set to the next, a touch ahead. On its own schedule it could run out of frame while the
   * camera turned, and seemed to vanish and come back (Andrew, Dojo to Salesforce).
   */
  let headLegs: { y0: number; y1: number; from: THREE.Vector3; to: THREE.Vector3; u0: number; u1: number; pts?: THREE.Vector3[] }[] = [];
  const headPos = new THREE.Vector3();
  /**
   * The thread's tip: a fountain pen, for an English major, its nib on the line (a pencil, an
   * orb, a mouse cursor and an arrowhead came first). It flies like a missile, lying along
   * the line it has just drawn so the trail leaves its tail (Andrew). It keeps one size on screen and is never hidden behind a set. Drawn on a
   * canvas at twice its size for sharp edges, so a mode change redraws it in the new colors.
   */
  const cursorCanvas = document.createElement('canvas');
  cursorCanvas.width = 512;
  cursorCanvas.height = 128;
  const cursorTex = new THREE.CanvasTexture(cursorCanvas);
  cursorTex.colorSpace = THREE.SRGBColorSpace;
  cursorTex.anisotropy = 4;
  const cursor = new THREE.Sprite(new THREE.SpriteMaterial({ map: cursorTex, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false }));
  // The pen points right in its image; its nib, at the right edge, sits on the thread.
  cursor.center.set(0.985, 0.5);
  let arrowAngle = 0;
  const ahead = new THREE.Vector3();
  const tipNdc = new THREE.Vector3();
  cursor.renderOrder = 20;
  cursor.visible = false;
  /** The pen, drawn pointing right on a 256 by 64 grid: a teal barrel, steel trim, a nib. */
  function drawCursor(accent: string, body: string) {
    const g = cursorCanvas.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, 256, 64);
    const steel = (y0: number, y1: number) => {
      const m = g.createLinearGradient(0, y0, 0, y1);
      m.addColorStop(0, '#fbfcfc');
      m.addColorStop(0.35, '#d3d9dc');
      m.addColorStop(0.7, '#98a2a7');
      m.addColorStop(1, '#6b757a');
      return m;
    };
    // Light across a round body: a bright band above the middle, darker toward the bottom.
    const sheen = (y0: number, y1: number) => {
      const m = g.createLinearGradient(0, y0, 0, y1);
      m.addColorStop(0, 'rgba(255,255,255,0.08)');
      m.addColorStop(0.26, 'rgba(255,255,255,0.40)');
      m.addColorStop(0.48, 'rgba(255,255,255,0.04)');
      m.addColorStop(1, 'rgba(0,0,0,0.32)');
      return m;
    };
    const edge = 'rgba(0,0,0,0.38)';
    g.lineJoin = 'round';
    // The barrel, rounded at the end, with a soft shadow so it stands off the scene.
    const barrel = new Path2D();
    barrel.roundRect(12, 22, 166, 20, [10, 2, 2, 10]);
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.3)';
    g.shadowBlur = 4;
    g.fillStyle = body;
    g.fill(barrel);
    g.restore();
    g.fillStyle = sheen(22, 42);
    g.fill(barrel);
    g.lineWidth = 1;
    g.strokeStyle = edge;
    g.stroke(barrel);
    // The grip, tapering to the nib, a shade darker than the barrel.
    const grip = new Path2D();
    grip.moveTo(178, 23);
    grip.lineTo(205, 26);
    grip.lineTo(205, 38);
    grip.lineTo(178, 41);
    grip.closePath();
    g.fillStyle = body;
    g.fill(grip);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fill(grip);
    g.fillStyle = sheen(23, 41);
    g.fill(grip);
    g.stroke(grip);
    // The nib: steel shoulders to a point, a slit down the middle and a breather hole.
    const nib = new Path2D();
    nib.moveTo(203, 25.5);
    nib.bezierCurveTo(222, 25.5, 238, 29.5, 252, 32);
    nib.bezierCurveTo(238, 34.5, 222, 38.5, 203, 38.5);
    nib.closePath();
    g.fillStyle = steel(25.5, 38.5);
    g.fill(nib);
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(40,46,50,0.6)';
    g.stroke(nib);
    g.beginPath();
    g.moveTo(226, 32);
    g.lineTo(251, 32);
    g.lineWidth = 0.9;
    g.strokeStyle = 'rgba(30,36,40,0.8)';
    g.stroke();
    g.beginPath();
    g.arc(225, 32, 1.7, 0, Math.PI * 2);
    g.fillStyle = 'rgba(30,36,40,0.85)';
    g.fill();
    // Trim: a steel band where the cap meets the barrel, with a ring of the teal inside it.
    g.fillStyle = steel(21.5, 42.5);
    g.fillRect(116, 21.5, 12, 21);
    g.fillStyle = accent;
    g.fillRect(119.5, 21.5, 5, 21);
    g.fillStyle = sheen(21.5, 42.5);
    g.fillRect(119.5, 21.5, 5, 21);
    // The clip along the cap, ending in a small ball, and a steel finial at the end.
    g.fillStyle = steel(17, 23);
    g.beginPath();
    g.roundRect(24, 18, 76, 4.5, 2);
    g.fill();
    g.beginPath();
    g.arc(99, 20.2, 2.8, 0, Math.PI * 2);
    g.fill();
    g.fillRect(24, 18, 7, 5.5);
    g.fillStyle = steel(25, 39);
    g.beginPath();
    g.roundRect(5, 25, 9, 14, [7, 1, 1, 7]);
    g.fill();
    cursorTex.needsUpdate = true;
  }
  /** The tip's place along the thread, eased toward where the scroll puts it, so it glides. */
  let headU = -1;
  let headVel = 0;
  /** The thread's length, so a distance behind the pencil can be turned into a place on it. */
  let threadLength = 1;
  let headT = -1;
  const headAim = new THREE.Vector3();
  scene.add(threadMesh, dots, nodes, head, cursor);

  // ---------- Carriers: each set becomes the next ----------
  // Between two sets, what the first is made of lifts off, rides the thread as a stream of
  // light, and lands as what the next is made of, the way the reference video's paper becomes
  // a boat and the boat's water becomes the sea (Andrew, Nov 29 2026): the Dojo's lit seats
  // (people) become the pages that stream into the skill, those pages build the Pinecone bars,
  // the bars break into Splunk's scattered pages, the page grid becomes the essay's words, the
  // words fall as the lights round the compass, and the lights rise into the side projects.
  const CARRY = mobile ? 72 : 90;
  // A phone's narrow screen shows each light smaller, so they are drawn larger there.
  const CARRY_SIZE = mobile ? 1.3 : 1.2;
  const carriers = glow(CARRY);
  carriers.visible = false;
  scene.add(carriers);
  const carryLane = Array.from({ length: CARRY }, (_, i) => {
    const r = rng(900 + i);
    const wide = mobile ? 1.5 : 2.6;
    return new THREE.Vector3((r() - 0.5) * wide, (r() - 0.5) * 2, (r() - 0.5) * wide);
  });
  let carryLegs: { y0: number; y1: number; from: string; to: string }[] = [];
  const kA = new THREE.Vector3();
  const kB = new THREE.Vector3();
  const kM = new THREE.Vector3();
  /** Where the i-th carrier sits in a set: a piece of what that set is made of. */
  function carryAt(name: string, i: number, out: THREE.Vector3) {
    switch (name) {
      case 'dojo': {
        const seat = order[i % LIT];
        return seatBase[seat] ? out.copy(seatBase[seat]).setY(0.6) : out.set(0, 0.6, -3);
      }
      case 'sales':
        return out.copy(salesPagePose[i % PAGES_S].p);
      case 'pine': {
        const b = smallBars[i % 4];
        return out.set(b.position.x, Math.max(0.3, b.scale.y) * ((((i >> 2) % 8) + 1) / 8), b.position.z + 0.47);
      }
      case 'splunk':
        return out.copy(ordered[i % PAGES_Q]);
      case 'essay': {
        const f = frags.length ? frags[i % frags.length] : null;
        return f ? out.set(E.x + f.cx, E.y, E.z) : out.copy(E);
      }
      case 'workshop':
        // Gathered over the pivot, where they fall as drops.
        return out.set(fork.x + Math.sin(i * 2.4) * 0.5, 2.2 + (i % 9) * 0.45, fork.z + Math.cos(i * 2.4) * 0.5);
      default:
        return out.copy(drift[i % DRIFT].p);
    }
  }

  /** Where the camera has finished its climb; the way back (the knot) draws over the next screen of scroll. */
  let starFrom = Infinity;
  let starLen = 1;
  const fogBase = fog.density;

  /**
   * Lays the thread through the sets, along the strokes of "AY". It runs with setLayout.
   */
  let gapU0 = 2;
  let gapU1 = 2;
  function buildThread(narrow: boolean) {
    const V = (x: number, yy: number, z: number) => new THREE.Vector3(x, yy, z);
    const cx = narrow ? 0 : sheetW * 0.1;
    const spanX = sheetW * (narrow ? 0.74 : 0.6);
    // Along the front of the first row, then up in a gentle arc over the seats to the room's
    // far edge: it passes over them without cutting through them. On a wide screen the camera
    // frames the room's left part (the right runs off the edge), so the arc keeps to that part.
    const side = narrow ? 0 : -0.22;
    // The strokes of "AY", closely sampled so they stay straight with crisp corners, through
    // each set's light in scroll order. Where a stroke is retraced (the crossbar, the stem) the
    // second pass rides at a different height, so the two strands do not merge.
    const pts: [THREE.Vector3, string?][] = [];
    const strokeTo = (to: THREE.Vector3, tag?: string) => {
      const from = pts.length ? pts[pts.length - 1][0] : to;
      const n = pts.length ? Math.max(1, Math.ceil(from.distanceTo(to) / 2.5)) : 1;
      for (let i = 1; i <= n; i++) pts.push([from.clone().lerp(to, i / n), i === n ? tag : undefined]);
    };
    pts.push([at(T_ROOT, 0.035), 'start']);
    // Up the trunk: inside the room straight back over the seats, in view.
    strokeTo(new THREE.Vector3(0.6, 1.1, -2.5));
    strokeTo(new THREE.Vector3(0.6, 1.2, -5.5), 'dojo');
    // Each branch: up the trunk to where it leaves, out to its tip (the set), straight back.
    strokeTo(at(T_N1, 1.2));
    strokeTo(skillPos.clone(), 'sales');
    strokeTo(at(T_N1, 0.6));
    strokeTo(at(T_N2, 1));
    strokeTo(new THREE.Vector3(P.x, 0.06, P.z + 1.4), 'pine');
    strokeTo(at(T_N2, 0.5));
    strokeTo(at(T_N3, 1.2));
    strokeTo(new THREE.Vector3(Q.x, Q.y - 4.65, Q.z + 0.5), 'splunk');
    strokeTo(at(T_N3, 0.6));
    strokeTo(at(T_N4, 1.2));
    // A loop round "the limits of language": in at its lower left, round the right end, over
    // the top and down the left, ending under the words, where the pen rests while the essay
    // is read. Then straight to the compass (Andrew: a loop, then directly there).
    {
      const rx = slipW * 0.62;
      const ry = 0.95;
      const zz = E.z + 0.35;
      const LOOP = 40;
      // From the lower left (225 degrees) through the bottom, the right end, the top and the
      // left, once round and on to the bottom (630 degrees), crossing itself at the start.
      for (let i = 0; i <= LOOP; i++) {
        const t = Math.PI * 1.25 + (i / LOOP) * Math.PI * 2.25;
        strokeTo(new THREE.Vector3(E.x + Math.cos(t) * rx, E.y + Math.sin(t) * ry, zz), i === LOOP ? 'essay' : undefined);
      }
    }
    // The line stops at the compass's rim and starts again where the last branch leaves it:
    // nothing is drawn across the rose (Andrew).
    {
      const last = pts[pts.length - 1][0];
      const inDir = new THREE.Vector3(last.x - fork.x, 0, last.z - fork.z).normalize();
      strokeTo(new THREE.Vector3(fork.x + inDir.x * ROSE * 1.5, 0.3, fork.z + inDir.z * ROSE * 1.5), 'wsRim');
      strokeTo(fork.clone(), 'workshop');
      const outDir = new THREE.Vector3(MORE_IN.x - fork.x, 0, MORE_IN.z - fork.z).normalize();
      strokeTo(new THREE.Vector3(fork.x + outDir.x * ROSE * 1.5, fork.y + (MORE_IN.y - fork.y) * 0.05, fork.z + outDir.z * ROSE * 1.5), 'wsOut');
    }
    strokeTo(MORE_IN.clone(), 'moreIn');
    strokeTo(at(T_TWIG, 2.9), 'more');
    // (narrow, cx, spanX and side are kept for the Dojo's camera; the route no longer needs them.)
    void narrow;
    void cx;
    void spanX;
    void side;
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => p[0]),
      false,
      'centripetal',
    );
    threadCurve = curve;
    threadMesh.geometry.dispose();
    threadMesh.geometry = new THREE.TubeGeometry(curve, THREAD_SEG, mobile ? 0.045 : 0.035, THREAD_RAD, false);
    threadLength = curve.getLength();
    threadMat.uniforms.uLen.value = threadLength;
    // Where each tagged point falls along the thread's length (0 to 1).
    const N = 4000;
    const lengths = curve.getLengths(N);
    const total = lengths[N];
    const uOf = (i: number) => lengths[Math.round((i / (pts.length - 1)) * N)] / total;
    const tagged: Record<string, number> = {};
    pts.forEach((p, i) => p[1] && (tagged[p[1]] = uOf(i)));
    // The drawn line ends at the compass's rim: nothing across the rose and no line out the
    // last branch, though the pen still flies it past the side projects (Andrew).
    gapU0 = tagged.wsRim ?? 2;
    gapU1 = tagged.wsOut ?? 2;
    threadMat.uniforms.uGap.value.set(gapU0, 2);
    dotsMat.uniforms.uGap.value.set(gapU0, 2);
    const np = nodes.geometry.getAttribute('position') as THREE.BufferAttribute;
    NODE_NAMES.forEach((name, i) => {
      nodeU[i] = tagged[name];
      const at = pts.find((p) => p[1] === name)![0];
      np.setXYZ(i, at.x, at.y, at.z);
    });
    np.needsUpdate = true;

    const dp = dotsGeo.getAttribute('position') as THREE.BufferAttribute;
    const du = dotsGeo.getAttribute('aU') as THREE.BufferAttribute;
    const nDots = Math.min(MAX_DOTS, Math.floor(threadLength / DOT_GAP) + 1);
    const dot = new THREE.Vector3();
    for (let i = 0; i < nDots; i++) {
      const t = i / (nDots - 1);
      curve.getPointAt(t, dot);
      dp.setXYZ(i, dot.x, dot.y, dot.z);
      du.setX(i, t);
    }
    dp.needsUpdate = du.needsUpdate = true;
    dotsGeo.setDrawRange(0, nDots);
    return tagged;
  }

  /** How far along the thread its head is at this scroll offset. */
  function headAt(y: number) {
    for (const g of headLegs) {
      if (y >= g.y0 && y < g.y1) {
        // It moves with the scroll, but never off the screen or behind the reading column:
        // where the scroll would put it out of view, it takes the nearest point of this
        // stretch of thread that is in view (right of the column on a wide screen).
        const pts = g.pts!;
        const n = pts.length;
        const xMin = mobile || camera.aspect < 1 ? -0.9 : -0.05;
        const seen = (k: number) => {
          headAim.copy(pts[k]).project(camera);
          return headAim.z < 1 && headAim.x > xMin && headAim.x < 0.92 && headAim.y > -0.88 && headAim.y < 0.85;
        };
        const wantF = smooth(clamp((y - g.y0) / Math.max(1, g.y1 - g.y0))) * (n - 1);
        const want = Math.round(wantF);
        if (seen(want)) return lerp(g.u0, g.u1, wantF / (n - 1));
        let pick = want;
        {
          // Only nearby: a point far along the stretch made the pen leap ahead and back as
          // the camera climbed to the compass (Andrew: a skip there). If nothing near is in
          // view, it goes where the scroll puts it for that moment.
          pick = -1;
          // A phone's frame is narrow, so there it may wait further back along the stretch to
          // stay on screen, but never leap far ahead.
          const ahead = Math.max(2, Math.ceil(n * 0.08));
          const back = n;
          for (let d = 1; d <= back && pick < 0; d++) {
            if (want - d >= 0 && seen(want - d)) pick = want - d;
            else if (d <= ahead && want + d < n && seen(want + d)) pick = want + d;
          }
          // Nothing on this stretch in view yet (the camera is still turning from the last set):
          // it waits at the stretch's start, where the camera last was, rather than run off.
          if (pick < 0) pick = 0;
        }
        return lerp(g.u0, g.u1, pick / (n - 1));
      }
    }
    const k = headKeys;
    if (!k.length || y <= k[0].y) return 0;
    for (let i = 1; i < k.length; i++) {
      if (y <= k[i].y) return lerp(k[i - 1].u, k[i].u, smooth(clamp((y - k[i - 1].y) / Math.max(1, k[i].y - k[i - 1].y))));
    }
    return k[k.length - 1].u;
  }

  /** The overview: from the end of the side projects the camera climbs until the whole thread is in view (0 to 1). */
  let ovFrom = Infinity;
  let ovTo = Infinity;
  const overviewAt = (y: number) => smooth(clamp((y - ovFrom) / Math.max(1, ovTo - ovFrom)));

  /** Lights one set's node on the thread (the whole timeline's list does this on hover), or none. */
  /**
   * The stop on the tree under a point on the screen (CSS px), while the whole tree is in
   * view from high above: the nearest set's light within reach, or null.
   */
  let lastOv = 0;
  const pickP = new THREE.Vector3();
  function pickStop(x: number, y: number): string | null {
    if (lastOv < 0.6 || !threadCurve) return null;
    const reach = mobile ? 34 : 40;
    let best: string | null = null;
    let bestD = reach;
    const np = nodes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < NODE_NAMES.length; i++) {
      pickP.set(np.getX(i), np.getY(i), np.getZ(i)).project(camera);
      if (pickP.z > 1) continue;
      const sx = (pickP.x * 0.5 + 0.5) * canvas.clientWidth;
      const sy = (-pickP.y * 0.5 + 0.5) * canvas.clientHeight;
      const d = Math.hypot(sx - x, sy - y);
      if (d < bestD) {
        bestD = d;
        best = NODE_NAMES[i];
      }
    }
    return best;
  }

  function focus(name: string | null) {
    focusNode = name ? NODE_NAMES.indexOf(name as (typeof NODE_NAMES)[number]) : -1;
    dirty = true;
  }

  /**
   * A camera station that shows the whole thread from high above: looking down at about 50
   * degrees, turned `turn` radians about the vertical, as close as it can be with every point
   * of the thread inside the frame (right of the reading column on a wide screen).
   */
  function overviewStation(turn: number, pitch: number): Station {
    const box = new THREE.Box3();
    const samples: THREE.Vector3[] = [];
    for (let i = 0; i <= 120; i++) samples.push(threadCurve!.getPointAt(i / 120));
    samples.forEach((p) => box.expandByPoint(p));
    const center = box.getCenter(new THREE.Vector3());
    const dir = new THREE.Vector3(Math.sin(turn) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(turn) * Math.cos(pitch)).normalize();
    const narrow = camera.aspect < 1;
    const probe = camera.clone();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const xMin = narrow ? -0.9 : -0.22;
    const xMax = 0.94;
    const yMin = narrow ? -0.88 : -0.8;
    const yMax = narrow ? 0.5 : 0.8;
    let best: Station | null = null;
    for (let dist = 40; dist < 600; dist *= 1.04) {
      const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist * camera.aspect;
      const look = center.clone().addScaledVector(right, -half * ((xMin + xMax) / 2));
      look.y -= Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist * ((yMin + yMax) / 2) * 0.9;
      const pos = look.clone().addScaledVector(dir, -dist);
      probe.position.copy(pos);
      probe.lookAt(look);
      probe.updateMatrixWorld();
      const fits = samples.every((p) => {
        const s = p.clone().project(probe);
        return s.z < 1 && s.x > xMin && s.x < xMax && s.y > yMin && s.y < yMax;
      });
      best = { pos, look };
      if (fits) break;
    }
    return best!;
  }

  // ---------- Layout ----------
  let sheetW = 1;
  let sheetH = 1;
  let seatCols = 13;
  let keys: Key[] = [];
  let L: Layout | null = null;
  const actOf = (name: string) => L?.acts.find((a) => a.scene === name);

  /** Point sizes follow the drawing buffer, so they keep their look at every quality step. */
  function sizeGlows() {
    for (const m of glowMats) {
      m.uniforms.uScale.value = scaleFor();
      m.uniforms.uMax.value = 70 * renderer.getPixelRatio();
    }
    // The carriers pass close to the camera and would swell into a blur, so they are capped lower.
    (carriers.material as THREE.ShaderMaterial).uniforms.uMax.value = (mobile ? 14 : 26) * renderer.getPixelRatio();
  }

  function placeSeats() {
    const cols = Math.max(6, Math.round(Math.sqrt((SEATS * sheetW) / sheetH) * 1.05));
    seatCols = cols;
    const rows = Math.ceil(SEATS / cols);
    const narrow = sheetW < sheetH;
    const spanX = sheetW * (narrow ? 0.74 : 0.6);
    const cx = narrow ? 0 : sheetW * 0.1;
    const z0 = -sheetH * 0.16;
    const z1 = -sheetH * 0.84;
    const dx = spanX / cols;
    seatScale.v = Math.min(1.6, (dx / 0.56) * 0.9, ((z0 - z1) / rows / 0.5) * 0.9);
    seatBase.length = 0;
    for (let i = 0; i < SEATS; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const inRow = Math.min(cols, SEATS - row * cols);
      const x = (col - (inRow - 1) / 2) * dx;
      const z = lerp(z0, z1, rows === 1 ? 0 : row / (rows - 1));
      // A shallow curve, the way a room's rows bend toward the front.
      seatBase.push(new THREE.Vector3(cx + x, 0, z + (x * x) / (sheetW * 3.2)));
    }
  }

  /** A camera station: a point to look at, the camera's offset from it, shifted so the subject sits right of the text. */
  function station(center: THREE.Vector3, offset: THREE.Vector3, shiftFactor = 0.36): Station {
    const dist = offset.length();
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist * camera.aspect;
    const shift = mobile || camera.aspect < 1 ? 0 : half * shiftFactor;
    const dir = offset.clone().negate().normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const look = center.clone().addScaledVector(right, -shift);
    return { pos: look.clone().add(offset), look };
  }

  function setLayout(layout: Layout) {
    L = layout;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sizeGlows();

    sheetH = 2 * D * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    sheetW = sheetH * camera.aspect;
    sheet.scale.set(sheetW * 1.004, sheetH * 1.004, 1);
    texPlain.dispose();
    texPage.dispose();
    texPlain = paperCanvas();
    texPage = paperCanvas(layout.drawPaper);
    returnSheet.material.map = texPlain;
    returnSheet.material.needsUpdate = true;
    placeSeats();
    drawPhrase();

    const narrow = camera.aspect < 1;
    const tagged = buildThread(narrow);
    const sheetView: Station = { pos: new THREE.Vector3(0, sheetH / 2, D), look: new THREE.Vector3(0, sheetH / 2, 0) };
    const roomC = new THREE.Vector3(0, 0, -sheetH * 0.5);
    const dojoA = station(roomC, new THREE.Vector3(sheetW * 0.06, sheetH * (narrow ? 1.25 : 0.72), sheetH * (narrow ? 1.0 : 0.82)), 0.5);
    const dojoB = station(roomC.clone().add(new THREE.Vector3(0, 0, -sheetH * 0.12)), new THREE.Vector3(sheetW * 0.2, sheetH * (narrow ? 1.0 : 0.5), sheetH * (narrow ? 0.85 : 0.6)), 0.5);
    // Framed on the skill box itself (the pages used to fan out to its left, so the set's
    // middle sat left of it and the box ended at the screen's edge; Andrew: bring the box
    // and pen in toward the middle), a little closer than before.
    // (While the box lies open it is wider, so on a wide screen it starts a little further right, clear of the title.)
    const salesA = station(skillPos.clone().add(new THREE.Vector3(mobile || camera.aspect < 1 ? -0.5 : -0.9, 0.2, 0)), new THREE.Vector3(-1.0, 0.9, narrow ? 17 : 8.6));
    const salesB = station(skillPos.clone().add(new THREE.Vector3(-0.2, 0.1, 0)), new THREE.Vector3(1.2, 0.5, narrow ? 16 : 7.8));
    const pineC = P.clone().add(new THREE.Vector3(0, 2.4, -0.7));
    // On a narrow screen the camera stands square and further back, so all eight bars fit.
    // (aimed a little right of the solid bars, at the middle of solid and ghost bars together).
    const pineN = narrow ? pineC.clone().add(new THREE.Vector3(0.3, -0.4, 0)) : pineC;
    const pineA = station(pineN, new THREE.Vector3(narrow ? 0.3 : 3.6, 1.2, narrow ? 23 : 11));
    const pineB = station(pineN, new THREE.Vector3(narrow ? -0.3 : -2.2, 1.4, narrow ? 22 : 10.5));
    // Splunk's page grid sits well right of the reading column, so text never lands on a light page.
    const essayA = station(E.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(-1.4, 0.8, narrow ? 15 : 11), 0.5);
    const essayB = station(E, new THREE.Vector3(1.2, 0.1, narrow ? 13.5 : 9.8), 0.5);
    const splA = station(Q, new THREE.Vector3(0, -1.5, narrow ? 21 : 14.5), 0.52);
    const splB = station(Q, new THREE.Vector3(1.6, 0.5, narrow ? 19 : 13), 0.52);
    const wsA = station(fork.clone(), new THREE.Vector3(0, 12, narrow ? 24 : 19), 0.3);
    const wsB = station(fork.clone(), new THREE.Vector3(0, 9, narrow ? 15 : 11), 0.26);
    // From the workshop the camera goes straight on to the side projects, which start where it
    // stands, and runs down the Y's arm with the cards.
    const moreA = { pos: new THREE.Vector3(M.x + 6, M.y + 1, M.z + 10), look: new THREE.Vector3(M.x + 6, M.y, M.z - 14) };
    // Out the branch, as far as its tip.
    const armLen = at(T_TWIG).distanceTo(new THREE.Vector3(MORE_IN.x, 0, MORE_IN.z));
    const moreB = { pos: moreA.pos.clone().addScaledVector(MORE_DIR, armLen), look: moreA.look.clone().addScaledVector(MORE_DIR, armLen) };

    // One continuous camera path. Each act has two stations: the camera arrives at the first
    // a quarter screen after the act's title has pinned, drifts to the second while the body
    // is read, and leaves for the next act from `leave` (set by the page), so every move
    // between sets is spread over a screen and more of scroll, overlapping the end of one
    // act's text and the arrival of the next title.
    const k: Key[] = [];
    const vh = layout.vh;
    k.push({ y: layout.breakTop, st: sheetView });
    const foldEnd = layout.breakTop + layout.breakH - vh;
    k.push({ y: foldEnd, st: dojoA });
    const stations: Record<string, [Station, Station]> = {
      dojo: [dojoA, dojoB],
      sales: [salesA, salesB],
      pine: [pineA, pineB],
      essay: [essayA, essayB],
      splunk: [splA, splB],
      workshop: [wsA, wsB],
    };
    approach = {};
    flock = {};
    let prev = foldEnd;
    // The thread's head: it appears as the paper lands, runs down the Dojo aisle while the
    // seats light, then reaches each set a little before the camera does and waits there
    // while the act is read.
    const hk: { y: number; u: number }[] = [{ y: foldEnd - vh * 0.3, u: 0 }];
    const nodeOf = (scene: string) => tagged[scene === 'dojo' ? 'dojo' : scene] ?? 0;
    const legs: typeof headLegs = [];
    let prevScene = 'dojo';
    let prevLook = dojoB.look;
    for (const a of layout.acts) {
      const st = stations[a.scene];
      if (!st) continue;
      let arrive = prev;
      if (a.scene !== 'dojo') {
        arrive = Math.max(prev + vh * 0.5, a.top + vh * 0.25);
        k.push({ y: arrive, st: st[0] });
        approach[a.scene] = [prev, arrive];
        // From a little before the leaving key: the smoothed camera starts to turn that early.
        legs.push({ y0: prev - vh * (BLUR / 2 + LEAD), y1: arrive, from: prevLook, to: st[0].look, u0: nodeOf(prevScene), u1: nodeOf(a.scene) });
      }
      prevScene = a.scene;
      prevLook = st[1].look;
      const lastLeave = a.bottom - vh * (a.peel !== undefined ? 0.3 : 1);
      const leave = Math.max(arrive + 1, Math.min(lastLeave, a.leave ?? a.bottom - vh));
      // Where the bars peel after the chart, the camera keeps them framed until most of the
      // peel has played, so it is seen (Andrew).
      if (a.peel !== undefined && a.peel > arrive) k.push({ y: Math.min(leave - 1, a.peel + (leave - a.peel) * 0.7), st: st[0] });
      k.push({ y: leave, st: st[1] });
      if (a.scene === 'dojo') hk.push({ y: a.stageTop + (a.stageH - vh) * 0.82, u: nodeOf('dojo') });
      else hk.push({ y: arrive - vh * 0.1, u: nodeOf(a.scene) });
      hk.push({ y: Math.max(leave, arrive), u: nodeOf(a.scene) });
      prev = leave;
    }
    if (layout.more) {
      // The cards' title pins at more.top; the camera reaches the pages a third of a screen
      // later, already moving sideways, so the trip from the workshop spans well over a screen.
      const at = layout.more.top + vh * 0.35;
      approach.more = [prev, at];
      // (No crane over the workshop any more: the side projects start where it stands, at the
      // top of the Y's left arm, so the camera goes straight on and the pencil stays in view.)
      k.push({ y: Math.max(prev + 1, at), st: moreA });
      k.push({ y: Math.max(prev + 2, layout.more.top + layout.more.trip), st: moreB });
      hk.push({ y: Math.max(prev + 1, at), u: tagged.moreIn });
      legs.push({ y0: prev - vh * (BLUR / 2 + LEAD), y1: Math.max(prev + 1, at), from: prevLook, to: moreA.look, u0: nodeOf(prevScene), u1: tagged.moreIn });
      hk.push({ y: Math.max(prev + 2, layout.more.top + layout.more.trip), u: tagged.more });
      legs.push({ y0: Math.max(prev + 1, at), y1: Math.max(prev + 2, layout.more.top + layout.more.trip), from: moreA.look, to: moreB.look, u0: tagged.moreIn, u1: tagged.more });
    }
    // The overview: past the side projects the camera climbs until the whole thread is in
    // view, then turns slowly over it while the whole timeline is read, and the paper comes
    // back from there.
    let last: Station = moreB;
    ovFrom = ovTo = Infinity;
    if (layout.overview && layout.more) {
      // Looking down the way the tree grows, so it stands upright on screen, and steep, so it
      // is barely foreshortened.
      const ovA = overviewStation(0, 1.12);
      const ovB = overviewStation(0.06, 1.05);
      ovFrom = layout.more.top + layout.more.trip;
      ovTo = Math.max(ovFrom + vh, layout.overview.top + vh * 0.55);
      starFrom = ovFrom + (ovTo - ovFrom) * 0.35;
      starLen = Math.max(vh * 0.8, ovTo + vh * 0.5 - starFrom);
      hk.push({ y: starFrom, u: tagged.more }, { y: starFrom + starLen, u: 1 });
      // From high above, the arrow carries on and draws the way back, closing the knot.
      k.push({ y: ovTo, st: ovA });
      last = ovB;
    }
    k.push({ y: layout.returnTop + layout.returnH - vh, st: last });
    // The line ends at the tip of the last branch, past the side projects: the pen fades at
    // the compass, launches again from it through the things Andrew made, and fades as the
    // camera climbs to the tree. It no longer draws the way back (Andrew).
    const lineEnd = nodeOf('more');
    for (const h of hk) h.u = Math.min(h.u, lineEnd);
    for (const g of legs) {
      g.u0 = Math.min(g.u0, lineEnd);
      g.u1 = Math.min(g.u1, lineEnd);
    }
    headKeys = hk.sort((a, b) => a.y - b.y);
    for (const g of legs) g.pts = Array.from({ length: 160 }, (_, i) => threadCurve!.getPointAt(lerp(g.u0, g.u1, i / 159)));
    headLegs = legs;
    // The carriers travel in the same windows as the camera, set to set.
    const pairs: [string, string][] = [['dojo', 'sales'], ['sales', 'pine'], ['pine', 'splunk'], ['splunk', 'essay'], ['essay', 'workshop'], ['workshop', 'more']];
    carryLegs = pairs.filter(([, b]) => approach[b]).map(([a, b]) => ({ y0: approach[b][0], y1: approach[b][1], from: a, to: b }));
    keys = k.sort((a, b) => a.y - b.y);
    for (let i = 1; i < keys.length; i++) keys[i].y = Math.max(keys[i].y, keys[i - 1].y + 1);
    spline();
    buildSmooth(foldEnd - vh * 0.55, keys[keys.length - 1].y, vh);
    // Where each set's pages wait on the way in: just in front of the camera a third of the way
    // through its trip, right of the reading column.
    for (const [name, center] of [['sales', S], ['splunk', Q], ['essay', E], ['workshop', W]] as const) {
      const w = approach[name];
      flock[name] = undefined;
      if (!w) continue;
      cameraAt(w[0] + (w[1] - w[0]) * 0.3);
      const dir = camLook.clone().sub(camPos).normalize();
      const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const dist = narrow ? 20 : 14;
      const side = narrow ? 0 : Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * dist * camera.aspect * 0.3;
      flock[name] = camPos.clone().addScaledVector(dir, dist).addScaledVector(right, side).sub(center);
    }
    returnSheet.scale.set(sheetW * 1.01, sheetH * 1.01, 1);
    dirty = true;
  }

  /**
   * The pages of Salesforce and Splunk, the essay's slips and the workshop's lights do not
   * wait at their sets: through the first quarter of the camera's trip they hang loose in its
   * path (this offset from the set), then fly home as it arrives, so the trip between two sets
   * is never empty sky.
   */
  let flock: Record<string, THREE.Vector3 | undefined> = {};
  /** How far off home a set's pages still are (1 in the camera's path, 0 home), and how big (they grow in as the trip starts). */
  const flockAt = (name: string, y: number): [number, number] => {
    if (!flock[name]) return [0, 1];
    const k = approachOf(name, y);
    return [1 - easeInOut(clamp((k - 0.25) / 0.5)), smooth(clamp(k / 0.15))];
  };
  const jit = Array.from({ length: 64 }, (_, i) => {
    const r = rng(500 + i);
    return new THREE.Vector3((r() - 0.5) * 7, (r() - 0.5) * 4.5, (r() - 0.5) * 5);
  });
  /** Where each act's set comes into view: the scroll span from the last act's leaving to this one's arrival. */
  let approach: Record<string, [number, number]> = {};
  /**
   * The last stretch into an act (0 to 1): from `lead` screens before its section starts to
   * the camera's arrival there. By then the act before it, chart and all, has scrolled away.
   */
  const tripInto = (to: string, y: number, lead: number) => {
    const a = actOf(to);
    const w = approach[to];
    if (!a || !L) return approachOf(to, y);
    const start = a.stageTop - lead * L.vh;
    const end = w && w[1] > start + L.vh * 0.4 ? w[1] : start + L.vh * 0.9;
    return clamp((y - start) / Math.max(1, end - start));
  };
  const approachOf = (name: string, y: number) => {
    const w = approach[name];
    return w ? clamp((y - w[0]) / Math.max(1, w[1] - w[0])) : 1;
  };

  // The camera path is a monotone cubic (Fritsch-Carlson) through the keys, each of the six
  // numbers (position and look-at point) on its own. Its speed never jumps at a key, unlike a
  // chain of separate eases, and it never overshoots a station.
  let kv: number[][] = [];
  let km: number[][] = [];
  const valsOf = (s: Station) => [s.pos.x, s.pos.y, s.pos.z, s.look.x, s.look.y, s.look.z];
  function spline() {
    kv = keys.map((key) => valsOf(key.st));
    km = kv.map(() => [0, 0, 0, 0, 0, 0]);
    for (let i = 1; i < keys.length - 1; i++) {
      const h0 = keys[i].y - keys[i - 1].y;
      const h1 = keys[i + 1].y - keys[i].y;
      for (let c = 0; c < 6; c++) {
        const d0 = (kv[i][c] - kv[i - 1][c]) / h0;
        const d1 = (kv[i + 1][c] - kv[i][c]) / h1;
        if (d0 * d1 <= 0) continue;
        const w1 = 2 * h1 + h0;
        const w2 = h1 + 2 * h0;
        km[i][c] = (w1 + w2) / (w1 / d0 + w2 / d1);
      }
    }
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const cv = [0, 0, 0, 0, 0, 0];

  // The curve above passes each station at the scroll offset it is keyed to, but its speed
  // still turns a sharp corner wherever a slow drift meets a trip to the next set. So from the
  // landing on, the camera runs on a smoothed copy: the curve sampled every STEP px and
  // blurred along the scroll (three box passes, a near-Gaussian a third of a screen wide),
  // which rounds every change of speed and direction into a gradual one. The look-at point is
  // sampled a little ahead (LEAD), so the camera turns toward the next set before it travels,
  // and the next set is in view through the trip instead of empty sky between two sets.
  const STEP = 6;
  const BLUR = 0.7; // box width, in screens
  const LEAD = 0.15; // screens
  let tab = new Float32Array(0);
  let tabFrom = 0;
  let tabN = 0;
  let tabBlend = 1;
  function buildSmooth(from: number, to: number, vh: number) {
    const n = Math.max(2, Math.ceil((to - from) / STEP) + 1);
    const r = Math.max(1, Math.round((vh * BLUR) / STEP / 2));
    const lead = Math.round((vh * LEAD) / STEP);
    const pad = 3 * r + lead + 2;
    const total = n + 2 * pad;
    let a = new Float32Array(total * 6);
    let b = new Float32Array(total * 6);
    for (let j = 0; j < total; j++) {
      rawAt(clamp(from + (j - pad) * STEP, from, to));
      for (let c = 0; c < 6; c++) a[j * 6 + c] = cv[c];
    }
    // Look ahead.
    for (let j = 0; j < total; j++) {
      const s = Math.min(total - 1, j + lead) * 6;
      for (let c = 3; c < 6; c++) b[j * 6 + c] = a[s + c];
    }
    for (let j = 0; j < total; j++) for (let c = 3; c < 6; c++) a[j * 6 + c] = b[j * 6 + c];
    // Three box passes (running sums, ends held).
    const w = 2 * r + 1;
    for (let pass = 0; pass < 3; pass++) {
      for (let c = 0; c < 6; c++) {
        let sum = 0;
        for (let k = -r; k <= r; k++) sum += a[clamp(k, 0, total - 1) * 6 + c];
        for (let j = 0; j < total; j++) {
          b[j * 6 + c] = sum / w;
          sum += a[Math.min(total - 1, j + r + 1) * 6 + c] - a[Math.max(0, j - r) * 6 + c];
        }
      }
      [a, b] = [b, a];
    }
    tab = a.slice(pad * 6, (pad + n) * 6);
    tabFrom = from;
    tabN = n;
    // Eases from the exact curve onto the smoothed one over the last of the landing, so the
    // camera settles into the room instead of braking at it.
    tabBlend = vh * 0.9;
  }

  function cameraAt(y: number) {
    rawAt(y);
    if (!tabN || y <= tabFrom) return;
    const f = Math.min(tabN - 1.0001, (y - tabFrom) / STEP);
    const j = Math.floor(f);
    const s = f - j;
    const w = smooth(clamp((y - tabFrom) / tabBlend));
    for (let c = 0; c < 6; c++) {
      const t = tab[j * 6 + c] + (tab[(j + 1) * 6 + c] - tab[j * 6 + c]) * s;
      cv[c] += (t - cv[c]) * w;
    }
    camPos.set(cv[0], cv[1], cv[2]);
    camLook.set(cv[3], cv[4], cv[5]);
  }

  function rawAt(y: number) {
    const n = keys.length;
    if (!n) return;
    if (y <= keys[0].y || n === 1) {
      for (let c = 0; c < 6; c++) cv[c] = kv[0][c];
    } else if (y >= keys[n - 1].y) {
      for (let c = 0; c < 6; c++) cv[c] = kv[n - 1][c];
    } else {
      let i = 0;
      while (i < n - 2 && y > keys[i + 1].y) i++;
      const h = keys[i + 1].y - keys[i].y;
      const s = (y - keys[i].y) / h;
      const s2 = s * s;
      const s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1;
      const h10 = s3 - 2 * s2 + s;
      const h01 = -2 * s3 + 3 * s2;
      const h11 = s3 - s2;
      for (let c = 0; c < 6; c++) cv[c] = h00 * kv[i][c] + h10 * h * km[i][c] + h01 * kv[i + 1][c] + h11 * h * km[i + 1][c];
    }
    camPos.set(cv[0], cv[1], cv[2]);
    camLook.set(cv[3], cv[4], cv[5]);
  }

  /** How far the paper has tipped back (0 flat, 1 on the floor). */
  const foldAt = (y: number) => (L ? clamp((y - L.breakTop) / Math.max(1, (L.breakH - L.vh) * 0.75)) : 0);
  /**
   * How far the returning paper has come (0 not yet, 1 covering the screen). It sets out
   * while the side projects are still sliding away, so the screen never sits empty between.
   */
  const returnAt = (y: number) => {
    if (!L) return 0;
    const from = L.returnTop - L.vh * 0.7;
    return clamp((y - from) / Math.max(1, L.returnTop + L.returnH - L.vh - from));
  };

  // Paper or dusk under the masthead, worked out from where the sheets really are on screen
  // each drawn frame: paper while a sheet's top edge is still above the masthead's name, dusk
  // once it has dropped below. While that edge crosses the masthead's band (BAND, its fade
  // included), the band itself is better left out (band()): no reading text passes under
  // it then, and a band of either ground would lie half over the other.
  const MAST = 48;
  const BAND: [number, number] = [20, 150];
  const corner = new THREE.Vector3();
  let groundNow: 'paper' | 'dusk' = 'paper';
  let edgeNow = Infinity;
  function screenY(obj: THREE.Object3D, x: number, y: number) {
    corner.set(x, y, 0).applyMatrix4(obj.matrixWorld).project(camera);
    return (-corner.y * 0.5 + 0.5) * canvas.clientHeight;
  }
  function measureGround(fold: number, retP: number) {
    edgeNow = Infinity;
    if (fold < 1) {
      sheet.updateMatrixWorld();
      edgeNow = (screenY(sheet, -0.5, 1) + screenY(sheet, 0.5, 1)) / 2;
    }
    if (retP > 0) {
      returnSheet.updateMatrixWorld();
      edgeNow = Math.min(edgeNow, Math.max(screenY(returnSheet, -0.5, 0.5), screenY(returnSheet, 0.5, 0.5)));
    }
    groundNow = edgeNow <= MAST ? 'paper' : 'dusk';
  }

  /**
   * How far an act's set has played (0 to 1). It starts while the camera is still on its way
   * (`early`, from 15% of the approach), so a set is already moving as it comes out of the
   * fog instead of waiting, still, until its title pins; it finishes when the stage does.
   */
  const stageProgress = (name: string, y: number, early = true) => {
    const a = actOf(name);
    if (!a || !L) return 0;
    const end = a.stageTop + Math.max(1, a.stageH - L.vh);
    const w = approach[name];
    const from = early && w ? Math.min(a.stageTop, w[0] + (w[1] - w[0]) * 0.15) : a.stageTop;
    return clamp((y - from) / Math.max(1, end - from));
  };

  // ---------- Per-frame ----------
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const q2 = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const eu = new THREE.Euler();
  const salesStack = new THREE.Vector3(S.x - 3.6, S.y, S.z);
  let dirty = true;
  let lastAllPaper = false;

  function frame(y: number, time: number): boolean {
    if (!L) return false;
    const fold = foldAt(y);
    const retP = returnAt(y);
    // While the screen is all paper nothing moves: draw it once, then idle.
    const allPaper = fold <= 0 || retP >= 1;
    if (allPaper && !dirty && lastAllPaper) return false;
    lastAllPaper = allPaper;
    dirty = false;
    // From high above, the fog thins so every set along the thread shows at once.
    const ov = overviewAt(y);
    applyMood(y, ov);
    lastOv = ov;
    cueAt('climb', ov, 0.12, 'swell');

    // Camera
    cameraAt(y);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);

    // The sheet: flat to the screen, then tipping back onto the floor. A sine ease, so the
    // tip starts from rest at the first pixel of the break and never whips through its middle.
    const f = easeSine(fold);
    sheet.rotation.x = -f * Math.PI * 0.5;
    sheet.rotation.z = Math.sin(f * Math.PI) * 0.035;
    // Flat, the sheet is plain paper under the page's own text. From the first pixel of the
    // fold it carries the picture of that text, and the page hides its copy.
    sheetMat.uniforms.map.value = texPage;
    sheetMat.uniforms.uHasMap.value = fold > 0 ? 1 : 0;
    sheetMat.uniforms.uShade.value = lerp(1, pal.world.floorShade, smooth(clamp((fold - 0.5) / 0.5)));
    sheetMat.uniforms.uFade.value = smooth(clamp((fold - 0.55) / 0.45));
    // The opening's words leave the paper as it lands, so they never sit behind the first title.
    sheetMat.uniforms.uInk.value = 1 - smooth(clamp((fold - 0.6) / 0.3));

    // Dojo seats rise as the paper lands, then light up one by one, starting as the camera
    // settles (so the landing never holds on a still, empty room) and done once the title has pinned.
    // Each seat eases on over a short stretch instead of switching.
    const da = actOf('dojo');
    const rise = clamp((fold - 0.55) / 0.45);
    const litFrom = L.breakTop + L.breakH - L.vh + L.vh * 0.1;
    const litTo = da ? da.stageTop + (da.stageH - L.vh) * 0.82 : litFrom + 1;
    const litF = (LIT + 3) * clamp((y - litFrom) / Math.max(1, litTo - litFrom));
    const seatVisible = rise > 0 && (y < (da?.bottom ?? 0) + L.vh || ov > 0);
    seats.visible = seatGlow.visible = seatVisible;
    if (seatVisible) {
      const gp = seatGlow.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ga = seatGlow.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const gs = seatGlow.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < SEATS; i++) {
        const b = seatBase[i];
        const row = Math.floor(i / seatCols);
        const r = easeOut(clamp(rise * 1.6 - row * 0.08));
        q.identity();
        sc.set(seatScale.v, seatScale.v * Math.max(0.001, r), seatScale.v);
        m4.compose(b, q, sc);
        seats.setMatrixAt(i, m4);
        const on = litRank[i] < LIT ? smooth(clamp((litF - litRank[i]) / 3)) : 0;
        tmpC.copy(dim).lerp(lit, on);
        seats.setColorAt(i, tmpC);
        // A warm pool on the floor under each lit seat, not a sprite on its back.
        gp.setXYZ(i, b.x, 0.03, b.z);
        const flicker = 0.88 + 0.12 * Math.sin(time * 2.1 + i * 1.7);
        ga.setX(i, on * flicker * 0.42 * r);
        gs.setX(i, 1.15 * seatScale.v);
      }
      seats.instanceMatrix.needsUpdate = true;
      if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
      gp.needsUpdate = ga.needsUpdate = gs.needsUpdate = true;
    }

    // Salesforce: the pages fan out, sparks stream across, the skill takes shape.
    // Each set is drawn from about where the fog has all but hidden it (fogFar), so nothing
    // appears or vanishes in one frame; the lights, which fog does not dim, fade with distance.
    const salesP = stageProgress('sales', y);
    const [salesAway, salesGrow] = flockAt('sales', y);
    const dSales = camera.position.distanceTo(S);
    const nearSales = dSales < Math.max(60, fogFar) || ov > 0;
    const salesLight = Math.max(nearFade(dSales, 60), ov);
    salesPages.visible = skillHalo.visible = nearSales;
    sparks.visible = false;

    // The skill. The pen writes pages out of its nib into an open box (a cube's net, in
    // paper): docs and trusted knowledge going into the AI. Then the box folds shut around
    // them and lights up as a skill. Leaving for Pinecone the lit box rides just behind the
    // pen and lands as the 89% bar (one carefully written file), stretching up into it, and
    // the bar takes over (Andrew: make it clear what each part does and how it flows).
    // From high above it is the cube again, at its branch's tip.
    {
      const pineA = approachOf('pine', y);
      const pineS = stageProgress('pine', y);
      const solo = 1 - clamp(ov);
      const carry = smooth(clamp(pineA / 0.6)) * solo;
      const land = smooth(clamp((pineA - 0.6) / 0.4)) * solo;
      const dPine = camera.position.distanceTo(P);
      const bar = smallBars[1];
      const intoBar = smooth(clamp((pineS - 0.38) / 0.2)) * land;
      skill.visible = (nearSales || (carry > 0 && dPine < Math.max(80, fogFar))) && intoBar < 0.999;
      salesPages.visible = salesPages.visible && carry < 0.5;
      if (skill.visible) {
        const sheetIn = smooth(clamp((salesP - 0.02) / 0.15));
        const foldK = lerp(easeInOut(clamp((salesP - 0.56) / 0.28)), 1, clamp(ov));
        for (const h of hinges) h.g.rotation[h.axis] = h.sign * foldK * (Math.PI / 2);
        cueAt('skillFold', foldK, 0.5, 'fold');
        const build = smooth(clamp((foldK - 0.9) / 0.1));
        const light = Math.max(salesLight, carry * Math.max(nearFade(dPine, 80), 0.3)) * (1 - intoBar);
        netMat.opacity = sheetIn * light * (1 - build * 0.88);
        creaseMat.opacity = sheetIn * light * (1 - build * 0.6);
        skillCore.material.opacity = 0.85 * build * (1 - intoBar);
        skillEdges.material.opacity = build * (1 - intoBar);
        // Landed, it has the bar's footprint and grows with the bar.
        // Open it is a little smaller, so the wide sheet stays clear of the title.
        const s0 = 0.001 + sheetIn * lerp(0.95, 1.2, foldK);
        const sx = lerp(s0, 0.9, land);
        const sy = lerp(s0, Math.max(0.9, bar.scale.y), land);
        skill.scale.set(sx, sy, sx);
        v.copy(skillPos);
        if (threadCurve && carry > 0) {
          threadCurve.getPointAt(clamp(headU - 2.5 / threadLength, 0, 1), kM);
          kM.y += 1.2;
          v.lerp(kM, carry);
        }
        kA.set(bar.position.x, bar.position.y + sy / 2, bar.position.z);
        v.lerp(kA, land);
        skill.position.copy(v);
        // Open, it tips toward the camera; closed, it turns; landed, it stands square.
        const dtS = skillT < 0 ? 0 : clamp(time - skillT, 0, 0.1);
        skillT = time;
        skillSpin += dtS * foldK * (1 - land);
        const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
        skill.rotation.set(lerp(lerp(0.55, 0, foldK) + wrap(skillSpin * 0.25), 0, land), lerp(wrap(skillSpin * 0.4), 0, land), 0);
        skill.updateMatrixWorld();
        const ha = skillHalo.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
        const hs = skillHalo.geometry.getAttribute('aSize') as THREE.BufferAttribute;
        ha.setX(0, build * salesLight * (1 - carry) * (0.8 + 0.2 * Math.sin(time * 2)));
        hs.setX(0, 3.2);
        ha.needsUpdate = hs.needsUpdate = true;
        // The pages: each comes out of the pen's nib in turn, lifts in a small arc and
        // settles flat in the open box; once the box closes they are inside it.
        if (salesPages.visible) {
          const inside = 1 - smooth(clamp((build - 0.5) / 0.5));
          for (let i = 0; i < PAGES_S; i++) {
            const t = clamp((salesP - (0.08 + i * 0.028)) / 0.16);
            const e = easeInOut(t);
            skill.localToWorld(kB.set((jit[i].x / 7) * 0.12, -0.5 + 0.02 + i * 0.012, (jit[i].z / 5) * 0.12));
            kM.copy(headPos).lerp(kB, 0.5);
            kM.y += 1.8 + jit[i].y * 0.08;
            // A quadratic arc from the nib, over the top, down into the box.
            v.copy(headPos).multiplyScalar((1 - e) * (1 - e)).addScaledVector(kM, 2 * (1 - e) * e).addScaledVector(kB, e * e);
            q.setFromEuler(eu.set(lerp(0.3, -Math.PI / 2, e), lerp(jit[i].x * 0.1, 0, e), 0));
            if (e > 0.5) q.premultiply(skill.quaternion);
            const ps = t > 0 ? lerp(0.35, 0.72 * sx, e) * inside * (1 - carry) : 0;
            m4.compose(v, q, sc.set(ps, ps, ps));
            salesPages.setMatrixAt(i, m4);
          }
          salesPages.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // Pinecone: bars rise to their values, and ease to new ones when the visitor switches.
    const pineP = stageProgress('pine', y);
    const dt = lastTime < 0 ? 0 : clamp(time - lastTime, 0, 0.1);
    lastTime = time;
    const follow = 1 - Math.exp(-dt * 5.5);
    pineRisen = easeOut(clamp((pineP - 0.08) / 0.45));
    const solidTo = MODELS[pineModel];
    const ghostTo = MODELS[1 - pineModel];
    for (let i = 0; i < 4; i++) {
      solidNow[i] += (solidTo[i] - solidNow[i]) * follow;
      ghostNow[i] += (ghostTo[i] - ghostNow[i]) * follow;
      // The 89% bar grows out of the skill once it has landed; the others in turn.
      const ts = i === 1 ? easeOut(clamp((pineP - 0.2) / 0.4)) * smooth(clamp((approachOf('pine', y) - 0.85) / 0.15)) : easeOut(clamp((pineP - 0.08 - i * 0.1) / 0.45));
      smallBars[i].scale.y = Math.max(0.001, solidNow[i] * BAR_H * ts);
      // The chosen condition (from the chart above, under the pointer) eases to the accent,
      // swells a little and glows; the others dim, so the change is plain to see.
      pineHi[i] += ((i === pineCond ? 1 : 0) - pineHi[i]) * Math.min(1, dt * 9);
      if (Math.abs(pineHi[i] - (i === pineCond ? 1 : 0)) > 0.002) dirty = true;
      const bm = smallBars[i].material as THREE.MeshLambertMaterial;
      bm.color.copy(barDim).lerp(barLitK[i], pineHi[i]);
      bm.emissive.copy(glowK[i]).multiplyScalar(pineHi[i] * (1 + 0.6 * Math.max(0, 1 - (time - pinePulse) * 2.5)));
      smallBars[i].scale.x = smallBars[i].scale.z = 1 + 0.12 * pineHi[i];
      const tg = easeOut(clamp((pineP - 0.4 - i * 0.06) / 0.4));
      largeBars[i].scale.set(1, Math.max(0.001, ghostNow[i] * BAR_H * tg), 1);
    }
    // At the end of the Pinecone act the bars peel apart from the top into pages, one for
    // each of the 60+ writers Andrew taught at Splunk: the bars shorten as their pages lift
    // off, and the pages fly on behind the pen. It starts in view, before the camera leaves.
    // From high above the bars stand again.
    {
      // The peel runs in the screen of scroll just before the camera leaves the bars, so it
      // is seen (Andrew: they came apart off screen); the trip after it carries the pages.
      // Where the page says (the chart has scrolled up off the screen, so its rows lit the
      // bars first), running until the camera leaves.
      const w = approach.splunk;
      splTrip = approachOf('splunk', y);
      const peelAt = L.acts.find((a) => a.scene === 'pine')?.peel;
      const peelRun = w ? (peelAt !== undefined ? clamp((y - peelAt) / Math.max(L.vh * 0.3, w[0] - peelAt)) : clamp((y - (w[0] - L.vh * 1.0)) / (L.vh * 0.85))) : splTrip;
      barMove = peelRun * (1 - clamp(ov));
      barPeel = clamp(barMove / 0.9);
      cueAt('peel', barPeel, 0.1, 'whoosh');
      for (let i = 0; i < 4; i++) {
        smallBars[i].visible = barPeel < 0.999;
        largeBars[i].visible = false;
        smallBars[i].scale.y = Math.max(0.001, smallBars[i].scale.y * (1 - barPeel));
        largeBars[i].scale.y = Math.max(0.001, largeBars[i].scale.y * (1 - smooth(clamp(barPeel * 1.5))));
      }
    }

    // Essay: the line of words holds, then comes apart. Words drift away from each other,
    // each one breaks into its slips, and some slips fade into the fog.
    // The line arrives whole and only comes apart once its title has pinned.
    // Splunk's pages leave their grid as the camera heads for the essay, stream after the pen,
    // and each shrinks into one slip of the words, which shows where it lands (Andrew: the 60+
    // flow into "the limits of language"). From high above they are back in their grid.
    const essIn = approachOf('essay', y) * (1 - clamp(ov));
    const flowOf = (i: number) => easeInOut(clamp(essIn * 1.5 - (i / PAGES_Q) * 0.5));
    const essayP = stageProgress('essay', y, false);
    const dEssay = camera.position.distanceTo(E);
    const nearEssay = words.count > 0 && (dEssay < Math.max(50, fogFar) || ov > 0);
    words.visible = crumbs.visible = nearEssay;
    if (nearEssay) {
      const t = clamp((essayP - 0.12) / 0.74);
      // The line fades up while the camera comes in from Splunk, so it never hangs behind that
      // title, and fades with distance (as well as fog) once the camera leaves.
      // On the way in, its slips drift loose in the camera's path and come together into the line.
      const essayAway = 0;
      const appear = Math.max(nearFade(dEssay, 50), ov);
      const bob = Math.sin(time * 0.5) * 0.05;
      for (let k = 0; k < words.count; k++) {
        const f = frags[k];
        const e = easeInOut(clamp(t * 1.3 - f.delay * 0.3));
        const spread = (f.word - (nWords - 1) / 2) * 0.55 * smooth(clamp(t * 1.6));
        v.set(E.x + f.cx + spread, E.y + bob, E.z).addScaledVector(f.dir, e * e * 1.6);
        v.y += Math.sin(time * 0.7 + k) * 0.06 * e;
        if (essayAway > 0) v.addScaledVector(flock.essay!, essayAway).addScaledVector(jit[k], essayAway * 0.5);
        const loose = Math.max(e, essayAway);
        q.setFromEuler(eu.set(f.rot.x * loose, f.rot.y * loose, f.rot.z * loose));
        const shrink = 1 - 0.4 * e * f.loss;
        // Whole, the slips meet edge to edge; the seams open as the line comes apart.
        m4.compose(v, q, sc.set(f.w * shrink * lerp(1.004, 0.95, e), slipH * shrink, 1));
        words.setMatrixAt(k, m4);
        const landed = ov > 0 ? 1 : smooth(clamp((flowOf(k) - 0.82) / 0.18));
        fragFade.setX(k, (1 - e * f.loss * 0.92) * appear * landed);
      }
      words.instanceMatrix.needsUpdate = true;
      fragFade.needsUpdate = true;
      const cp = crumbs.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ca = crumbs.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const cs = crumbs.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < CRUMBS; i++) {
        const c = crumbSeed[i];
        const f = frags[c.frag];
        if (!f) continue;
        const e = easeInOut(clamp(t * 1.3 - f.delay * 0.3));
        const spread = (f.word - (nWords - 1) / 2) * 0.55 * smooth(clamp(t * 1.6));
        cp.setXYZ(
          i,
          E.x + f.cx + spread + c.edge * f.w + f.dir.x * e * e * 1.6 + c.dir.x * e,
          E.y + bob + c.y * slipH + f.dir.y * e * e * 1.6 + c.dir.y * e,
          E.z + f.dir.z * e * e * 1.6 + c.dir.z * e,
        );
        ca.setX(i, Math.sin(Math.PI * e) * 0.8 * appear * (ov > 0 ? 1 : smooth(clamp((flowOf(c.frag) - 0.82) / 0.18))));
        cs.setX(i, 0.16);
      }
      cp.needsUpdate = ca.needsUpdate = cs.needsUpdate = true;
    }

    // Splunk: the pages from the Pinecone bars fly in behind the pen, scatter, then fall into
    // a grid: 60+ writers.
    const splP = stageProgress('splunk', y);
    const splRaw = splTrip;
    const splA = splRaw * (1 - clamp(ov));
    // Not there until they peel off the bars; then on the way, and while near Splunk; and
    // from high above, in their grid.
    const flowing = essIn > 0 && essIn < 1 && words.count > 0;
    const nearSplunk = ov > 0 || flowing || (essIn < 1 && (barMove > 0 || splRaw > 0) && (splRaw < 1 || camera.position.distanceTo(Q) < Math.max(70, fogFar)));
    splunkPages.visible = nearSplunk;
    if (nearSplunk) {
      const fly = smooth(clamp((splA - 0.04) / 0.5));
      const arrive = smooth(clamp((splA - 0.6) / 0.4));
      for (let i = 0; i < PAGES_Q; i++) {
        const s = scatter[i];
        const t = easeInOut(clamp((splP * 1.5 - s.delay * 0.5) / 0.8));
        v.lerpVectors(s.p, ordered[i], t);
        v.y += Math.sin(time * 0.7 + i) * (1 - t) * 0.3;
        let flat = 0;
        let sz = 1;
        if (splRaw < 1 && ov <= 0) {
          // Its place in the bar, lying flat, top pages first; it lifts off as the bar's top
          // passes it.
          const b = smallBars[pageBar[i]];
          const h = solidNow[pageBar[i]] * BAR_H;
          const thr = (1 - pageAt[i]) * 0.85;
          const lift = smooth(clamp((barMove - thr) / 0.1));
          kA.set(b.position.x + (jit[i].x / 7) * 0.08, b.position.y + pageAt[i] * h, b.position.z + (jit[i].z / 5) * 0.08);
          kA.y += lift * (1.1 + (jit[i].y / 4.5) * 0.4);
          kA.x += lift * (jit[i].x / 7) * 0.9;
          if (threadCurve) {
            threadCurve.getPointAt(clamp(headU - (2 + (i / PAGES_Q) * 6) / threadLength, 0, 1), kM);
            kM.addScaledVector(jit[i], 0.25);
            kA.lerp(kM, fly);
          }
          v.lerpVectors(kA, v, arrive);
          flat = 1 - arrive;
          // Hidden while still inside its bar.
          sz = barMove > thr ? 1 : 0;
        }
        q.setFromEuler(eu.set(lerp(s.r.x * (1 - t) + time * 0.1 * (1 - t), -Math.PI / 2, flat * (1 - smooth(clamp((barMove - 0.2) / 0.6)) * 0.4)), s.r.y * (1 - t) * (1 - flat), s.r.z * (1 - t) * (1 - flat)));
        if (flowing) {
          // Out of the grid, after the pen, into its slip of the words.
          const tt = flowOf(i);
          const f = frags[i % words.count];
          kB.set(E.x + f.cx, E.y, E.z);
          if (threadCurve) threadCurve.getPointAt(clamp(headU - (1.5 + (i / PAGES_Q) * 5) / threadLength, 0, 1), kM).addScaledVector(jit[i], 0.3);
          else kM.copy(v).lerp(kB, 0.5);
          const a1 = 1 - tt;
          v.multiplyScalar(a1 * a1).addScaledVector(kM, 2 * a1 * tt).addScaledVector(kB, tt * tt);
          q.slerp(q2.identity(), smooth(clamp((tt - 0.5) / 0.5)));
          sz *= tt > 0.97 ? 0 : lerp(1, 0.4, smooth(tt));
        }
        m4.compose(v, q, sc.setScalar(Math.max(0.001, sz * lerp(0.95, 1, arrive))));
        splunkPages.setMatrixAt(i, m4);
      }
      splunkPages.instanceMatrix.needsUpdate = true;
    }

    // Workshop: the crowd comes on row by row from the front.
    const wsP = stageProgress('workshop', y);
    const [wsAway, wsGrow] = flockAt('workshop', y);
    const dWs = camera.position.distanceTo(W);
    const nearWs = dWs < Math.max(80, fogFar) || ov > 0;
    crowd.visible = roseMesh.visible = needle.visible = drops.visible = nearWs;
    if (!nearWs) for (const r of ripples) r.visible = false;
    // No light at the fork: the cursor arriving there is enough.
    lamp.visible = false;
    // The floor and the rose come up together while the camera heads for the workshop.
    const wsIn = smooth(clamp((approachOf('workshop', y) - 0.05) / 0.8));
    // By day the floor is pale and lit; from high above it would be a white disc behind the
    // compass, so it goes as the camera climbs.
    floorMat.opacity = wsIn * (pal.world.day ? 1 - smooth(clamp(ov * 2)) : 1);
    floor.visible = nearWs && floorMat.opacity > 0.001;
    const wsLight = Math.max(Math.min(nearFade(dWs, 80), wsIn), ov);
    roseMat.opacity = 0.5 * wsLight;
    roseLight.opacity = 0.42 * wsLight;
    roseDark.opacity = 0.2 * wsLight;
    roseNorth.opacity = 0.85 * wsLight;
    roseNorthDark.opacity = 0.55 * wsLight;
    for (const m of letterMat) m.opacity = 0.8 * wsLight;
    needleN.opacity = needleS.opacity = 0.95 * wsLight;
    // The rose turns slowly with the scroll; the pen is its needle (with the thread, below).
    roseMesh.rotation.y = (y / L.vh) * 0.35;
    if (nearWs) {
      const al = crowd.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      for (let i = 0; i < CROWD; i++) {
        // Dark until the ripple from the pivot reaches their ring.
        const rf = (wsP - RIPPLE_AT(crowdRing[i])) / RIPPLE_LEN;
        const on = Math.max(smooth(clamp((rf - 0.85) / 0.25)), clamp(ov));
        al.setX(i, on * Math.max(nearFade(dWs, 80), ov) * (0.8 + 0.2 * Math.sin(time * 1.6 + i * 2.3)));
      }
      al.needsUpdate = true;
      if (wsAway > 0 || crowdMoved) {
        const cp = crowd.geometry.getAttribute('position') as THREE.BufferAttribute;
        const off = flock.workshop;
        for (let i = 0; i < CROWD; i++) {
          const j = jit[i % 64];
          const s = (0.9 + (i >> 6) * 0.25) * wsAway;
          cp.setXYZ(
            i,
            // (kept to the right, away from the reading column)
            crowdBase[i * 3] + (off ? off.x * wsAway : 0) + (Math.abs(j.x) + 1) * s,
            crowdBase[i * 3 + 1] + (off ? off.y * wsAway : 0) + j.y * s + Math.sin(time * 0.8 + i) * 0.25 * wsAway,
            crowdBase[i * 3 + 2] + (off ? off.z * wsAway : 0) + j.z * s,
          );
        }
        cp.needsUpdate = true;
        crowdMoved = wsAway > 0;
      }
      const da = drops.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const dp = drops.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ds = drops.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let j = 0; j < CROWD_RINGS.length; j++) {
        const f = (wsP - RIPPLE_AT(j)) / RIPPLE_LEN;
        // The drop falls just before its ripple starts.
        const fall = clamp((f + 0.3) / 0.3);
        cueAt('drop' + j, f, 0, 'drip');
        dp.setXYZ(j, fork.x, 0.15 + 4.5 * (1 - fall * fall), fork.z);
        da.setX(j, fall > 0 && fall < 1 ? wsLight * 0.9 : 0);
        ds.setX(j, 0.5);
        const show = f > 0 && f < 1.1 && ov < 0.01;
        ripples[j].visible = show;
        if (show) {
          const r = CROWD_RINGS[j] * easeOut(clamp(f));
          ripples[j].scale.setScalar(Math.max(0.01, r));
          rippleMat[j].opacity = wsLight * 0.75 * (1 - smooth(clamp((f - 0.8) / 0.3)));
        }
      }
      da.needsUpdate = dp.needsUpdate = ds.needsUpdate = true;
      const la = lamp.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const on = clamp(wsP * 3);
      la.setX(0, (0.6 + 0.4 * on) * wsLight);
      la.needsUpdate = true;
    }

    // More: pages drift and turn.
    const nearMore = camera.position.distanceTo(M) < Math.max(90, fogFar) || ov > 0;
    driftPages.visible = nearMore;
    if (nearMore) {
      for (let i = 0; i < DRIFT; i++) {
        const d = drift[i];
        q.setFromEuler(eu.set(d.r.x + time * d.spin, d.r.y + time * d.spin * 0.7, d.r.z));
        v.copy(d.p);
        v.y += Math.sin(time * 0.4 + i) * 0.4;
        m4.compose(v, q, sc.set(1.3, 1.3, 1.3));
        driftPages.setMatrixAt(i, m4);
      }
      driftPages.instanceMatrix.needsUpdate = true;
    }

    // Return: a sheet flies in from the distance and settles flat, filling the screen.
    returnSheet.visible = retP > 0;
    if (retP > 0) {
      // It starts small in the middle of the frame, turns square to the screen, and grows
      // until it covers it.
      const t = easeInOut(retP);
      const near = 1 - Math.pow(1 - t, 2.2);
      returnSheet.position.set(0, lerp(0.9, 0, t), lerp(-64, -D, near));
      returnSheet.rotation.set(lerp(-0.62, 0, t), lerp(0.34, 0, t), lerp(0.22, 0, t));
      // A touch of dusk on it far off, gone well before it lands, so it never lands grey.
      returnSheet.material.color.setScalar(lerp(0.8, 1, smooth(clamp(retP / 0.6))));
      // It comes out of the distance rather than appearing there.
      returnSheet.material.opacity = smooth(clamp(retP / 0.14));
    }
    // (The light streams between sets are gone: each set now turns into the next itself, and
    // the streams made the world busy, Andrew said.)
    carriers.visible = false;

    // The thread: drawn up to its head, a string of small lights along what is drawn, and a
    // light at each set it has reached. From high above the lights grow so the whole line
    // reads at once, and a set named in the whole timeline's list glows brighter.
    if (threadCurve) {
      const grown = headKeys.length > 0 && y >= headKeys[0].y && fold > 0.5;
      const target = grown ? headAt(y) : 0;
      // Eased in time toward where the scroll puts it, so it glides instead of stepping; a
      // big jump (a link to another part, a reload) is taken at once.
      const dtH = headT < 0 ? 1 : clamp(time - headT, 0, 0.1);
      headT = time;
      if (headU < 0 || !grown || Math.abs(target - headU) > 0.15) headU = target;
      // A spring rather than a plain ease: it gathers speed and settles, so a sudden change
      // of where the scroll puts it is a glide, never a skip (Andrew saw one at the workshop).
      else {
        // Solved exactly (critically damped), so a slow frame cannot make it overshoot and
        // swing back and forth, which a plain step of the spring did.
        const w = Math.sqrt(70);
        const x = headU - target;
        const e = Math.exp(-w * dtH);
        const m = (headVel + w * x) * dtH;
        headVel = (headVel - w * m) * e;
        headU = target + (x + m) * e;
      }
      if (headU < 0 || !grown || Math.abs(target - headU) > 0.15) headVel = 0;
      if (Math.abs(headVel) > 1e-5) dirty = true;
      if (Math.abs(target - headU) > 1e-4) dirty = true;
      const u = headU;
      const segs = Math.floor(u * THREAD_SEG);
      threadMat.uniforms.uHead.value = u;
      threadMat.uniforms.uOv.value = ov;
      threadMesh.geometry.setDrawRange(0, segs * THREAD_RAD * 6);
      threadMesh.visible = segs > 0;
      nodes.visible = grown;
      dots.visible = grown && ov > 0.001;
      dotsMat.uniforms.uHead.value = u;
      dotsMat.uniforms.uAlpha.value = smooth(clamp(ov * 1.4)) * 0.95;
      dotsMat.uniforms.uSize.value = (mobile ? 3.4 : 3.2) * renderer.getPixelRatio();
      head.visible = false;
      // The pen is gone as soon as the camera starts to rise, so the reveal is just the tree
      // (Andrew: no fade, and it should not stay). It also fades out as it nears the compass,
      // so it does not lie over the rose, and comes back at the pivot to launch out along
      // the last branch to the side projects.
      const wsU = nodeU[NODE_NAMES.indexOf('workshop')];
      // It fades out as the workshop's title arrives, so the compass is what you look at,
      // comes back at the pivot to fly out through the side projects, and fades as the camera
      // climbs to the tree (Andrew).
      const wsGone = smooth(clamp((approachOf('workshop', y) - 0.45) / 0.3));
      // It fades out as it reaches the compass's rim, before it would turn, and launches
      // again where the last branch leaves the rose (Andrew).
      void wsU;
      const penIn =
        (u < gapU1
          ? Math.min(1 - wsGone, 1 - smooth(clamp((u - (gapU0 - 0.006)) / 0.006)))
          : smooth(clamp((u - gapU1) / 0.004))) *
        (1 - smooth(clamp(ov / 0.3)));
      // After it launches again it flies out past the side projects; where that runs off a
      // narrow screen it fades at the edge rather than flying on unseen.
      let edge = 1;
      if (u > gapU1 && threadCurve) {
        threadCurve.getPointAt(Math.min(1, u), kA);
        kA.project(camera);
        edge = 1 - smooth(clamp((Math.max(Math.abs(kA.x), Math.abs(kA.y)) - 0.9) / 0.1));
      }
      (cursor.material as THREE.SpriteMaterial).opacity = penIn * edge;
      cursor.visible = grown && penIn * edge > 0.01;
      if (grown) {
        const na = nodes.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
        const ns = nodes.geometry.getAttribute('aSize') as THREE.BufferAttribute;
        const dtF = lastTime < 0 ? 0 : 0.016;
        for (let i = 0; i < NODE_NAMES.length; i++) {
          nodeFocus[i] += ((i === focusNode ? 1 : 0) - nodeFocus[i]) * Math.min(1, dtF * 9);
          if (Math.abs(nodeFocus[i] - (i === focusNode ? 1 : 0)) > 0.002) dirty = true;
          // Only from high above, as small points on the map (up close a light at each set
          // read as an orb beside the cursor, Andrew said).
          // The side projects' end has no light: the line ends at the compass (Andrew).
          const reached = u >= nodeU[i] - 0.0005 && NODE_NAMES[i] !== 'more' ? 1 : 0;
          na.setX(i, reached * ov * (0.85 + 0.15 * Math.sin(time * 2 + i)));
          ns.setX(i, (mobile ? 3.2 : 2.4) * (1 + nodeFocus[i] * 1.6));
        }
        na.needsUpdate = ns.needsUpdate = true;
        threadCurve.getPointAt(Math.min(1, u), headPos);
        cursor.position.copy(headPos);
        // The compass needle points at the pen while it is in sight, and once it has gone
        // (it fades out near the compass) settles down the last branch, where it goes next.
        if (needle.visible) {
          needleTo.copy(headPos).sub(fork);
          needleTo.y = 0;
          const want = cursor.visible && needleTo.lengthSq() > 2 ? Math.atan2(-needleTo.x, -needleTo.z) : ROSE_TO;
          let dn = want - needleAngle;
          dn = Math.atan2(Math.sin(dn), Math.cos(dn));
          needleAngle += dn * (1 - Math.exp(-dtH * 4));
          if (Math.abs(dn) > 0.002) dirty = true;
          needle.rotation.y = needleAngle;
        }
        // Like a missile: the pen lies along the line it has just drawn, so the trail comes
        // straight out of its tail (Andrew). The tail is the point a pen's length back along
        // the thread, on screen; the nib is on the head. (Before, it aimed at the next set,
        // and the line left it at an angle.)
        // Aimed along a longer stretch than the pen, so a kink in the line does not swing it.
        const penLen = 2.5 * (mobile ? 0.068 : 0.05) * lerp(1, 1.2, ov) * 2.6 * camera.projectionMatrix.elements[5] * 0.965;
        tipNdc.copy(headPos).project(camera);
        let dx = 0;
        let dy = 0;
        let back = u;
        for (let k = 0; k < 80 && back > 0; k++) {
          back = Math.max(0, back - 0.0012);
          threadCurve.getPointAt(back, ahead);
          ahead.project(camera);
          if (ahead.z >= 1) break;
          dx = (tipNdc.x - ahead.x) * camera.aspect;
          dy = tipNdc.y - ahead.y;
          if (Math.hypot(dx, dy) >= penLen) break;
        }
        const inLen = Math.hypot(dx, dy);
        if (inLen > 1e-6) {
          dx /= inLen;
          dy /= inLen;
        }
        if (dx * dx + dy * dy > 1e-10) {
          const want = Math.atan2(dy, dx);
          let d = want - arrowAngle;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          // Eased, and never faster than a calm turn (Andrew: too much rotation).
          const turnBy = d * (1 - Math.exp(-dtH * 7));
          const maxTurn = 2.6 * dtH;
          arrowAngle += clamp(turnBy, -maxTurn, maxTurn);
          if (Math.abs(d) > 0.002) dirty = true;
        }
        (cursor.material as THREE.SpriteMaterial).rotation = arrowAngle;
        const cs = (mobile ? 0.068 : 0.05) * lerp(1, 1.2, ov);
        cursor.scale.set(cs * 2.6, cs * 0.65, 1);
      }
    }

    measureGround(fold, retP);

    stars.rotation.y = time * 0.004;
    // The glow comes up once the paper has landed and goes as it flies back.
    const filmK = smooth(clamp((fold - 0.85) / 0.15)) * (1 - smooth(clamp(retP / 0.15)));
    bloom.strength = 0.3 * filmK;
    // By day the world is bright all over, so a glow would only wash it out.
    bloom.enabled = bloomOn && filmK > 0.01 && !pal.world.day;
    if (bokeh.enabled) {
      // In focus: the pen's place, or the middle of the view from high above.
      focusTo.copy(headPos);
      const fd = lerp(camera.position.distanceTo(focusTo), camera.position.distanceTo(camLook), clamp(ov));
      (bokeh.uniforms as Record<string, { value: number }>).focus.value = Math.max(2, fd);
      (bokeh.uniforms as Record<string, { value: number }>).aperture.value = 0.00035 * filmK * (1 - 0.6 * clamp(ov));
    }
    composer.render();
    return true;
  }

  // ---------- Pinecone, played ----------
  /**
   * The chosen condition's bar is lit in the page's accent (the same color as the chosen row
   * of the chart, in every theme); the rest are plain. Its glow is the accent, darkened.
   */
  const litGlowC = new THREE.Color();
  const barLit = new THREE.Color();
  /** One shade of teal for each condition, as the chart's rows have them (story.css). */
  const barLitK = [0, 1, 2, 3].map(() => new THREE.Color());
  const glowK = [0, 1, 2, 3].map(() => new THREE.Color());
  const barDim = new THREE.Color();
  /** How lit each solid bar is (eased in the frame), and when the choice last changed. */
  const pineHi = new Float32Array([0, 1, 0, 0]);
  let pinePulse = -10;
  function colorBars() {
    litGlowC.set(pal.css.amber).multiplyScalar(0.45);
    barLit.set(pal.css.amber);
    barDim.set(pal.world.bar).multiplyScalar(0.55);
    const mixes: [string, number][] = [['#b7c59f', 0.85], ['#94cccf', 0.6], ['#6086a3', 0.85], ['#bda790', 0.85]];
    mixes.forEach(([c, k], i) => {
      barLitK[i].set(pal.css.amber).lerp(new THREE.Color(c), k);
      glowK[i].copy(barLitK[i]).multiplyScalar(0.45);
    });
    pinePulse = lastTime;
  }

  /** Show this model (0 small, 1 large) in the solid bars and light this condition. */
  function setPine(model: number, cond: number) {
    if (model === pineModel && cond === pineCond) return;
    pineModel = model;
    pineCond = cond;
    colorBars();
    dirty = true;
  }

  /** Whether the bars are on screen and grown, so their tag can show (phones too). */
  function pineShown() {
    if (!L) return false;
    return camera.position.distanceTo(P) < 26 && pineRisen > 0.6;
  }
  /** Whether they can be pointed at (never on a phone, where they sit behind the words). */
  function pinePlayable() {
    return !mobile && camera.aspect >= 1 && pineShown();
  }

  /**
   * What is under a point on the screen (CSS px): -1 for nothing, 0 to 3 for a solid bar
   * (that condition, this model), 4 to 7 for a ghost (that condition, the other model).
   */
  function pickPine(x: number, y: number): number {
    if (!pinePlayable()) return -1;
    ndc.set((x / canvas.clientWidth) * 2 - 1, -(y / canvas.clientHeight) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    hits.length = 0;
    raycaster.intersectObjects(pickables, false, hits);
    if (!hits.length) return -1;
    return pickables.indexOf(hits[0].object);
  }

  /** Where the floor just in front of the chosen bar is on screen (CSS px), into out[0], out[1]; out[2] is 1 while it is in view. */
  function pineTagAt(out: Float32Array) {
    out[2] = 0;
    if (!pineShown()) return;
    const b = smallBars[pineCond];
    v.set(b.position.x, b.position.y, b.position.z + 0.75).project(camera);
    if (v.z > 1) return;
    out[0] = (v.x * 0.5 + 0.5) * canvas.clientWidth;
    out[1] = (-v.y * 0.5 + 0.5) * canvas.clientHeight;
    out[2] = out[1] > 120 && out[1] < canvas.clientHeight - 70 && out[0] > 60 && out[0] < canvas.clientWidth - 60 ? 1 : 0;
  }

  // ---------- Colors ----------
  const glowOf =(p: THREE.Points) => (p.material as THREE.ShaderMaterial).uniforms.uColor.value as THREE.Color;
  const skyU = (sky.material as THREE.ShaderMaterial).uniforms;
  const baseGlow = new THREE.Color();
  const baseStar = new THREE.Color();
  let darkMode = false;
  const moodGlow = new THREE.Color();
  const moodSun = new THREE.Color();
  const moodTmp = new THREE.Color();
  const moodLit = new THREE.Color();
  const moodAnchors: { y: number; m: Mood }[] = [];
  /** Blends the two acts' lights the camera is between and sets the sky, fog and stars. */
  function applyMood(y: number, ov: number) {
    if (!L) return;
    moodAnchors.length = 0;
    for (const a of L.acts) if (MOODS[a.scene]) moodAnchors.push({ y: a.stageTop + a.stageH * 0.35, m: MOODS[a.scene] });
    if (L.more) moodAnchors.push({ y: L.more.top + L.vh * 0.5, m: MOODS.more });
    if (!moodAnchors.length) return;
    moodAnchors.sort((p, q) => p.y - q.y);
    let A = moodAnchors[0];
    let B = A;
    let t = 0;
    if (y >= moodAnchors[moodAnchors.length - 1].y) A = B = moodAnchors[moodAnchors.length - 1];
    else if (y > A.y) {
      for (let i = 0; i < moodAnchors.length - 1; i++) {
        if (y >= moodAnchors[i].y && y < moodAnchors[i + 1].y) {
          A = moodAnchors[i];
          B = moodAnchors[i + 1];
          t = smooth((y - A.y) / Math.max(1, B.y - A.y));
          break;
        }
      }
    }
    const a = A.m;
    const b = B.m;
    const dk = darkMode ? 0.8 : 1;
    const day = pal.world.day;
    moodGlow.set(a.glow).lerp(moodTmp.set(b.glow), t);
    // Each act's glow is one of Andrew's Pantone swatches (Dec 1 2026). By night it is the
    // swatch in shadow, dark enough for light type; by day the swatch itself tints the haze.
    if (!day) moodGlow.multiplyScalar(0.42);
    skyU.uGlow.value.copy(baseGlow).lerp(moodGlow, day ? 0.5 : 0.8 * dk);
    skyU.uGlowK.value = lerp(a.glowK, b.glowK, t) * (1 - 0.5 * ov) * (day ? 0.7 : 1);
    // What is lit in the world (seats, thread, crowd, compass) takes the act's swatch too. By
    // day it is the swatch in shade, so it still reads against the pale sky.
    moodLit.set(a.accent).lerp(moodTmp.set(b.accent), t);
    if (day) moodLit.multiplyScalar(0.62);
    lit.copy(moodLit);
    for (const o of [seatGlow, skillHalo, crowd, drops, crumbs, nodes, carriers]) glowOf(o).copy(moodLit);
    for (const m of rippleMat) m.color.copy(moodLit);
    (threadMat.uniforms.uColor.value as THREE.Color).copy(moodLit);
    (dotsMat.uniforms.uColor.value as THREE.Color).copy(moodLit);
    skillCore.material.color.copy(moodLit);
    creaseMat.color.copy(moodLit);
    roseNorth.color.copy(moodLit);
    needleN.color.copy(moodLit);
    moodSun.set(a.sun).lerp(moodTmp.set(b.sun), t);
    skyU.uSunCol.value.copy(moodSun);
    skyU.uSunK.value = day ? 0 : lerp(a.sunK, b.sunK, t) * dk;
    skyU.uSunSize.value = lerp(a.sunSize, b.sunSize, t);
    const el = lerp(a.sunEl, b.sunEl, t);
    const az = lerp(a.sunAz, b.sunAz, t);
    (skyU.uSunDir.value as THREE.Vector3).set(Math.sin(az), el, -Math.cos(az)).normalize();
    // From high above, a clear night: the fog thins and every star is out.
    fog.density = fogBase * lerp(lerp(a.fog, b.fog, t), 0.07, ov);
    glowOf(stars).copy(baseStar).multiplyScalar(lerp(lerp(a.stars, b.stars, t), 1, ov));
  }
  const gridCols = grid.geometry.getAttribute('color') as THREE.BufferAttribute;
  const ca = new THREE.Color();
  const cb = new THREE.Color();


  /** Recolors the whole world for a theme and mode: colors, uniforms and blending only. */
  function setPalette(next: Variant) {
    pal = next;
    const w = next.world;
    background.set(next.css.dusk);
    fog.color.set(w.skyMid);
    skyU.uTop.value.set(w.skyTop);
    skyU.uMid.value.set(w.skyMid);
    skyU.uGlow.value.set(w.skyGlow);
    baseGlow.set(w.skyGlow);
    baseStar.set(w.star);
    darkMode = document.documentElement.dataset.mode === 'dark';
    hemi.color.set(w.hemiSky);
    hemi.groundColor.set(w.hemiGround);
    hemi.intensity = w.hemi;
    sun.color.set(w.sun);
    sun.intensity = w.sunI;

    // Added light glows on a night sky; on a daylight one it would wash out, so it is painted.
    const blend = w.day ? THREE.NormalBlending : THREE.AdditiveBlending;
    for (const m of glowMats) {
      m.blending = blend;
      m.uniforms.uDay.value = w.day ? 1 : 0;
    }
    stars.visible = !w.day;
    glowOf(stars).set(w.star);
    glowOf(seatGlow).set(w.lit);
    glowOf(sparks).set(w.spark);
    glowOf(skillHalo).set(w.lit);
    glowOf(crowd).set(w.lit);
    glowOf(drops).set(w.lit);
    for (const m of rippleMat) m.color.set(w.lit);
    glowOf(lamp).set(w.lamp);
    glowOf(crumbs).set(w.lit);
    (threadMat.uniforms.uColor.value as THREE.Color).set(w.lit);
    (dotsMat.uniforms.uColor.value as THREE.Color).set(w.lit);
    glowOf(nodes).set(w.lit);
    glowOf(head).set(w.lamp);
    glowOf(carriers).set(w.lit);
    drawCursor(next.css.onDusk, w.lit);

    paperColor.set(next.css.paper);
    (sheetMat.uniforms.uPaper.value as THREE.Color).copy(paperColor);
    backMat.color.copy(paperColor);
    dim.set(w.seat);
    lit.set(w.lit);
    pageMat.color.set(w.page);
    skillCore.material.color.set(w.lit);
    netMat.color.set(w.page);
    creaseMat.color.set(w.lit);
    skillEdges.material.color.set(w.page);
    colorBars();
    ghostMat.color.set(w.ghost);
    ghostLine.color.set(w.ghost);
    // GridHelper colors its middle line apart from the rest, four vertices a line.
    ca.set(w.gridA);
    cb.set(w.gridB);
    for (let i = 0, j = 0; i <= 16; i++) {
      const c = i === 8 ? ca : cb;
      for (let n = 0; n < 4; n++) gridCols.setXYZ(j++, c.r, c.g, c.b);
    }
    gridCols.needsUpdate = true;
    floorMat.color.set(w.floor);
    roseMat.color.set(w.ghost);
    roseLight.color.set(w.page);
    roseDark.color.set(w.ghost);
    roseNorth.color.set(w.lit);
    roseNorthDark.color.set(w.litGlow);
    for (const m of letterMat) m.color.set(next.css.onDusk);
    needleN.color.set(w.lit);
    needleS.color.set(w.page);
    (wordMat.uniforms.uPaper.value as THREE.Color).set(w.page);
    (wordMat.uniforms.uInk.value as THREE.Color).set(w.pageInk);
    dirty = true;
  }
  setPalette(pal);

  /** Paper or dusk under the masthead at this scroll position. */
  function ground(y: number): 'paper' | 'dusk' {
    if (!L) return 'paper';
    // All paper (the world idles and frame() measures nothing): before the fold, after the return.
    if (foldAt(y) <= 0 || returnAt(y) >= 1) return 'paper';
    return groundNow;
  }
  /**
   * How much of the masthead's band to show (0 to 1), straight from where the sheet's top edge
   * is this frame: none while the edge crosses the band, coming back as the edge moves clear,
   * on the paper side over the last 20 px and on the dusk side over 60 px. No timed fade, so it
   * keeps up however fast the edge crosses.
   */
  function band(y: number) {
    if (!L || foldAt(y) <= 0 || returnAt(y) >= 1) return 1;
    if (edgeNow <= BAND[0]) return clamp((BAND[0] - edgeNow) / 20);
    return clamp((edgeNow - BAND[1]) / 60);
  }

  /**
   * Readies everything up front, behind the loader: every shader (compile() skips hidden
   * objects, and their first appearance mid-scroll hitched), and every buffer and texture,
   * by drawing the whole world once with nothing hidden or culled. compileAsync waits for
   * the GPU to finish linking, so a cold first visit does not finish that work mid-fold.
   */
  async function warm() {
    const hidden: { visible: boolean }[] = [];
    const culled: { frustumCulled: boolean }[] = [];
    const show = () => {
      scene.traverse((o: { visible: boolean; frustumCulled: boolean }) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
      });
      returnSheet.visible = true;
      sheetMat.uniforms.map.value = texPage;
      sheetMat.uniforms.uHasMap.value = 1;
    };
    const restore = () => {
      hidden.forEach((o) => (o.visible = false));
      culled.forEach((o) => (o.frustumCulled = true));
      hidden.length = culled.length = 0;
      // The draw measured each instanced set before its instances were placed; measure again
      // when it is first really drawn, or the set is culled as if it sat in one spot.
      scene.traverse((o: { isInstancedMesh?: boolean; boundingSphere?: unknown; boundingBox?: unknown }) => {
        if (o.isInstancedMesh) o.boundingSphere = o.boundingBox = null;
      });
      dirty = true;
    };
    show();
    try {
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } catch {
      renderer.compile(scene, camera);
    }
    restore();
    // Visibility may have changed while the compile was waiting; show everything again for the one draw.
    show();
    renderer.render(scene, camera);
    restore();
  }

  function invalidate() {
    dirty = true;
  }

  /** One quality step down (a lower pixel ratio). Returns false when already at the lowest. */
  function degrade() {
    // Soft focus goes first, then sharpness, then the glow.
    if (bokeh.enabled) {
      bokeh.enabled = false;
      dirty = true;
      return true;
    }
    if (level >= ratios.length - 1) {
      if (!bloomOn) return false;
      bloomOn = false;
      bloom.enabled = false;
      dirty = true;
      return true;
    }
    level++;
    renderer.setPixelRatio(ratios[level]);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    composer.setPixelRatio(ratios[level]);
    composer.setSize(canvas.clientWidth, canvas.clientHeight);
    sizeGlows();
    canvas.dataset.ratio = String(ratios[level]);
    dirty = true;
    return true;
  }
  canvas.dataset.ratio = String(ratios[0]);

  /** Where the thread's head is on screen (x and y from -1 to 1), and whether it is drawn: for tests. */
  const headScreen = () => {
    const p = headPos.clone().project(camera);
    return { x: p.x, y: p.y, front: p.z < 1, shown: cursor.visible, angle: arrowAngle, u: headU };
  };
  /** Where the carriers are on screen (tests): how many are lit and in view. */
  const carryScreen = () => {
    if (!carriers.visible) return { visible: false, inView: 0, legs: carryLegs.length };
    const cp = carriers.geometry.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    let inView = 0;
    for (let i = 0; i < CARRY; i++) {
      v.fromBufferAttribute(cp, i).project(camera);
      if (v.z < 1 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1) inView++;
    }
    return { visible: true, inView, legs: carryLegs.length };
  };
  /** Hands the world a way to ask for sounds (main.ts passes sound.cue). */
  const onCue = (fn: (kind: 'fold' | 'drip' | 'whoosh' | 'swell') => void) => {
    cueFn = fn;
  };
  return { frame, setLayout, setPalette, ground, band, warm, invalidate, degrade, renderer, camera, setPine, pickPine, pineTagAt, focus, headScreen, carryScreen, onCue, pickStop };
}

export type World = ReturnType<typeof createWorld>;
