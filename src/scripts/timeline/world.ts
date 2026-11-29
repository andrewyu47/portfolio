/**
 * The dusk world behind the timeline.
 *
 * The same world as the home page (src/scripts/story/world.ts), laid out along the track.
 * Every stop has an empty stage at its end, and its scene is built exactly there: the
 * camera moves sideways at the same speed as the page, so each scene rides along with its
 * stop, arriving from the right behind the words and settling in the open space after them.
 * The camera's height changes along the way, so it is not one flat slide: it climbs to
 * Splunk's pages and dips down over the workshop crowd.
 *
 *   paper     one long sheet under the early years; at the lift it tips back on its bottom
 *             edge and becomes a floor that fades into the dusk
 *   splunk    60+ scattered pages snap into a grid, high up: the camera climbs to it
 *   essay     a loose cloud of lights squeezes through a narrow ring onto one small page,
 *             and some of it is lost on the way
 *   workshop  a crowd of 216 lights facing one lamp; the camera cranes down over them
 *   pine      bars rise to 11, 89, 18 and 4 (small model), the large model as ghosts;
 *             the visitor can switch models and pick a condition (setPine, pickPine, pineTagAt)
 *   sales     docs pages stream into one small skill
 *   dojo      103 seats rise from a sheet of paper on the floor; about 70 light up
 *   more      paper cards drift and turn behind the cards on the page
 *   return    the paper flies back from the distance and fills the screen
 *
 * The page hands over its layout (track offsets, in px of sideways travel) with setLayout(),
 * then calls frame(s, seconds) every animation frame with the current travel s. frame()
 * returns false when nothing needed drawing (the screen is all paper), so it can idle.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type SceneLayout = {
  name: string;
  /** Travel at which the stop's left edge is at the screen's left edge. */
  left: number;
  /** Travel at which the stop starts to come in from the right. */
  start: number;
  /** Travel at which the stop's heading is in view: the camera's first height. */
  a: number;
  /** Travel at which the stop's empty stage is centered: the camera's second height. */
  b: number;
  /**
   * Travel at which the scene's group is centered and fully grown, when that is not the
   * stage: Pinecone's bars stand under the chart they play with, so both are in view together.
   */
  at?: number;
};
export type TLayout = {
  vw: number;
  vh: number;
  trip: number;
  liftA: number;
  liftB: number;
  retA: number;
  retB: number;
  scenes: SceneLayout[];
};

/** Camera height, the height it looks at, and how far it leans in, at a point of travel. */
type Key = { s: number; y: number; ly: number; dz: number; ease: boolean };

const FOV = 40;
const D = 10; // camera distance to the paper sheet
const PLANE_Z = -14; // the scenes stand on this plane

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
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

function cssColor(name: string, fallback: string) {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!/^#[0-9a-f]{3,8}$/i.test(v) && !/^rgb/i.test(v)) return fallback;
    return v;
  } catch {
    return fallback;
  }
}

/** Soft round lights: one shader for seats, crowd, sparks and stars. */
function glowMaterial(color: string, scale: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uScale: { value: scale }, uMax: { value: 90 } },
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
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a;
        gl_FragColor = vec4(uColor * (0.75 + a), a * vAlpha);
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
  const PAPER = cssColor('--paper', '#eee8dc');
  const AMBER = cssColor('--amber', '#e7a33e');
  const DUSK = cssColor('--dusk', '#15192f');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DUSK);
  scene.fog = new THREE.FogExp2(new THREE.Color('#1d2145'), mobile ? 0.016 : 0.022);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 700);
  scene.add(camera);

  // ---------- Sky ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color('#0c0f22') },
        uMid: { value: new THREE.Color('#1d2145') },
        uGlow: { value: new THREE.Color('#5b3f52') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uGlow;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 c = mix(uMid, uTop, smoothstep(0.0, 0.55, h));
          float glow = exp(-abs(h + 0.02) * 9.0) * smoothstep(0.2, -1.0, dir.z) * 0.85;
          c = mix(c, uGlow, glow);
          c = mix(c, uMid * 0.7, smoothstep(0.0, -0.4, h));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor.rgb += (n - 0.5) / 160.0;
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  scene.add(new THREE.HemisphereLight('#b9c4e4', '#1a1d38', 1.6));
  const sun = new THREE.DirectionalLight('#ffd8a6', 1.6);
  sun.position.set(6, 12, 8);
  scene.add(sun);

  const scaleFor = () => (canvas.clientHeight * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
  const glowMats: THREE.ShaderMaterial[] = [];
  const glow = (n: number, color = AMBER) => {
    const p = points(n, color, scaleFor());
    glowMats.push(p.material as THREE.ShaderMaterial);
    return p;
  };

  // ---------- Stars ----------
  const rand = rng(7);
  const starCount = mobile ? 500 : 1200;
  const stars = glow(starCount, '#f4ead6');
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

  // ---------- Ground: one long dusk floor under every stop ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#232850' }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // ---------- The path: a dotted line of lights along the floor, the track's own thread ----------
  const PATH_MAX = 900;
  const path = glow(PATH_MAX, AMBER);
  scene.add(path);

  // ---------- Paper: one long sheet that tips back ----------
  const paperColor = new THREE.Color(PAPER);
  const sheetGeo = new THREE.PlaneGeometry(1, 1);
  sheetGeo.translate(0.5, 0.5, 0);
  const sheetMat = new THREE.ShaderMaterial({
    uniforms: { uPaper: { value: paperColor.clone() }, uShade: { value: 1 }, uFade: { value: 0 }, uGone: { value: 0 }, uTilt: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper;
      uniform float uShade;
      uniform float uFade;
      uniform float uGone;
      uniform float uTilt;
      varying vec2 vUv;
      void main() {
        float far = smoothstep(0.0, 0.85, vUv.y);
        // Tipping away, the far part catches less light, and the far edge shows as a thin rim.
        float light = mix(1.0, 0.74, vUv.y * uTilt);
        float rim = smoothstep(0.994, 0.999, vUv.y) * uTilt;
        vec3 c = uPaper * uShade * light * (1.0 - 0.45 * rim);
        gl_FragColor = vec4(c, (1.0 - uFade * far) * (1.0 - uGone));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  scene.add(sheet);

  /** Each scene is a group built around its own origin, moved onto its stage by setLayout. */
  const group = () => {
    const g = new THREE.Group();
    scene.add(g);
    return g;
  };
  const gSplunk = group();
  const gEssay = group();
  const gWorkshop = group();
  const gPine = group();
  const gSales = group();
  const gDojo = group();
  const gMore = group();
  const groups: Record<string, THREE.Group> = { splunk: gSplunk, essay: gEssay, workshop: gWorkshop, pine: gPine, sales: gSales, dojo: gDojo, more: gMore };

  // ---------- Splunk: scattered pages snap into order, up high ----------
  const pageGeo = new THREE.PlaneGeometry(1, 1.32);
  const pageMat = new THREE.MeshLambertMaterial({ color: paperColor, side: THREE.DoubleSide });
  const QY = 9;
  const PAGES_Q = 64;
  const splunkPages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.66), pageMat, PAGES_Q);
  splunkPages.frustumCulled = false;
  const scatter: { p: THREE.Vector3; r: THREE.Euler; delay: number }[] = [];
  const ordered: THREE.Vector3[] = [];
  {
    const r = rng(60);
    for (let i = 0; i < PAGES_Q; i++) {
      scatter.push({
        p: new THREE.Vector3((r() - 0.5) * 9, QY - 2.5 + (r() - 0.5) * 7, (r() - 0.5) * 6),
        r: new THREE.Euler((r() - 0.5) * 3, (r() - 0.5) * 3, (r() - 0.5) * 3),
        delay: r(),
      });
      const col = i % 8;
      const row = Math.floor(i / 8);
      ordered.push(new THREE.Vector3((col - 3.5) * 0.6, QY + (3.5 - row) * 0.76, 0));
    }
  }
  gSplunk.add(splunkPages);

  // ---------- Essay: a cloud squeezed onto one page ----------
  const EY = 3;
  const WORDS = mobile ? 220 : 360;
  const cloud = glow(WORDS, '#f3d7a0');
  const cloudSeed: { from: THREE.Vector3; to: THREE.Vector3; off: number; speed: number; lost: boolean }[] = [];
  {
    const r = rng(22);
    for (let i = 0; i < WORDS; i++) {
      const u = r() * 2 - 1;
      const th = r() * Math.PI * 2;
      const rad = 0.8 + Math.cbrt(r()) * 1.9;
      const rr = Math.sqrt(1 - u * u);
      cloudSeed.push({
        from: new THREE.Vector3(-3.4 + Math.cos(th) * rr * rad, EY + u * rad * 0.85, Math.sin(th) * rr * rad),
        to: new THREE.Vector3(2.7 + (r() - 0.5) * 1.3, EY + (r() - 0.5) * 1.8, 0.05),
        off: r(),
        speed: 0.07 + r() * 0.06,
        lost: r() < 0.38,
      });
    }
  }
  const essayPage = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.24), new THREE.MeshLambertMaterial({ color: paperColor, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }));
  essayPage.position.set(2.7, EY, -0.05);
  const pinch = new THREE.Vector3(0.2, EY, 0);
  const pinchRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.41, 48), new THREE.MeshBasicMaterial({ color: AMBER, side: THREE.DoubleSide }));
  pinchRing.position.copy(pinch);
  pinchRing.rotation.y = Math.PI / 2;
  gEssay.add(essayPage, pinchRing, cloud);

  // ---------- Workshop: 200+ lights facing one lamp ----------
  const CROWD = 216;
  const crowd = glow(CROWD);
  const crowdRow = new Float32Array(CROWD);
  {
    const pos = crowd.geometry.getAttribute('position') as THREE.BufferAttribute;
    const size = crowd.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    const r = rng(200);
    const COLS_W = 18;
    for (let i = 0; i < CROWD; i++) {
      const row = Math.floor(i / COLS_W);
      const col = i % COLS_W;
      const x = (col - (COLS_W - 1) / 2) * 0.44 + (r() - 0.5) * 0.08;
      // Rows bend around the lamp, and step up a little toward the back.
      const z = -1.2 + row * 0.5 + (x * x) / 9;
      pos.setXYZ(i, x, 0.9 + row * 0.06 + (r() - 0.5) * 0.12, z);
      size.setX(i, 0.16 + r() * 0.05);
      crowdRow[i] = row;
    }
  }
  const lampAt = new THREE.Vector3(0, 2.6, -3.4);
  const lamp = glow(1, '#ffe3b0');
  (lamp.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, lampAt.x, lampAt.y, lampAt.z);
  (lamp.geometry.getAttribute('aSize') as THREE.BufferAttribute).setX(0, 3.2);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 2), new THREE.MeshLambertMaterial({ color: '#3a3f72' }));
  stage.position.set(0, 0.2, -4.2);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.2, 10), new THREE.MeshLambertMaterial({ color: '#15182e' }));
  post.position.set(lampAt.x, 1.5, lampAt.z - 0.05);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.26, 24, 1, true), new THREE.MeshBasicMaterial({ color: AMBER, side: THREE.DoubleSide }));
  lampShade.position.copy(lampAt).add(new THREE.Vector3(0, 0.1, 0));
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 2.4, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffc46e', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
  );
  beam.position.copy(lampAt).add(new THREE.Vector3(0, -1.2, 0));
  const lampLight = new THREE.PointLight('#ffc98a', 0, 20, 1.1);
  lampLight.position.copy(lampAt);
  gWorkshop.add(stage, post, lampShade, beam, lampLight, crowd, lamp);

  // ---------- Pinecone: the bars ----------
  const small = [11, 89, 18, 4];
  const large = [84, 100, 84, 51];
  // Short enough that the tallest (100%) stops below the chart it stands under.
  const BAR_H = 0.03;
  const barGeo = new THREE.BoxGeometry(0.9, 1, 0.9).translate(0, 0.5, 0);
  const smallBars = small.map((_, i) => {
    const m = new THREE.Mesh(barGeo, new THREE.MeshLambertMaterial({ color: i === 1 ? AMBER : '#8e93b8', emissive: i === 1 ? '#6b3c08' : '#000000' }));
    m.position.set((i - 1.5) * 1.6, 0, 0);
    gPine.add(m);
    return m;
  });
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#9db8da', transparent: true, opacity: 0.12, depthWrite: false });
  const ghostLine = new THREE.LineBasicMaterial({ color: '#9db8da', transparent: true, opacity: 0.55 });
  const largeBars = large.map((_, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(barGeo, ghostMat), new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), ghostLine));
    g.position.set((i - 1.5) * 1.6 + 0.35, 0, -1.5);
    gPine.add(g);
    return g;
  });
  const grid = new THREE.GridHelper(9, 9, '#3a4070', '#2a2f58');
  grid.position.set(0, 0.002, -0.6);
  gPine.add(grid);
  // The playable moment: the solid bars show the chosen model, the ghosts the other one,
  // and the chosen condition is lit. A switch eases every bar to its new value.
  const MODELS = [small, large];
  let pineModel = 0;
  let pineCond = 1;
  const solidNow = Float32Array.from(small);
  const ghostNow = Float32Array.from(large);
  let lastTime = -1;
  let pineRisen = 0;
  const pickables: THREE.Object3D[] = [...smallBars, ...largeBars.map((g) => g.children[0])];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hits: THREE.Intersection[] = [];
  const barColor = new THREE.Color('#8e93b8');
  const barLit = new THREE.Color(AMBER);
  const glowLit = new THREE.Color('#6b3c08');
  const glowOff = new THREE.Color('#000000');
  function colorBars() {
    for (let i = 0; i < 4; i++) {
      const m = smallBars[i].material as THREE.MeshLambertMaterial;
      m.color.copy(i === pineCond ? barLit : barColor);
      m.emissive.copy(i === pineCond ? glowLit : glowOff);
    }
  }

  // ---------- Salesforce: pages stream into one skill ----------
  const SY = 2.4;
  const PAGES_S = 14;
  const salesPages = new THREE.InstancedMesh(pageGeo, pageMat, PAGES_S);
  salesPages.frustumCulled = false;
  const salesPagePose: { p: THREE.Vector3; r: THREE.Euler }[] = [];
  {
    const r = rng(11);
    for (let i = 0; i < PAGES_S; i++) {
      const a = (i / PAGES_S) * Math.PI * 1.2 - Math.PI * 0.6;
      salesPagePose.push({
        p: new THREE.Vector3(-2.8 + Math.cos(a) * 1.3 + (r() - 0.5) * 0.6, SY + Math.sin(a) * 2.2 + (r() - 0.5) * 0.3, (r() - 0.5) * 2),
        r: new THREE.Euler((r() - 0.5) * 0.5, 0.5 + (r() - 0.5) * 0.6, (r() - 0.5) * 0.4),
      });
    }
  }
  const salesHome = new THREE.Vector3(-2.8, SY, 0);
  const skillPos = new THREE.Vector3(2.4, SY, 0);
  const skill = new THREE.Group();
  skill.position.copy(skillPos);
  const skillCore = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.85 }));
  skillCore.scale.setScalar(0.62);
  skill.add(skillCore, new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#f6e7c8' })));
  const SPARKS = mobile ? 160 : 240;
  const sparks = glow(SPARKS, '#f3d7a0');
  const sparkSeed = Array.from({ length: SPARKS }, (_, i) => ({ page: i % PAGES_S, off: rand(), lift: (rand() - 0.5) * 2, speed: 0.18 + rand() * 0.16 }));
  const skillHalo = glow(1);
  (skillHalo.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, skillPos.x, skillPos.y, skillPos.z);
  gSales.add(salesPages, skill, sparks, skillHalo);

  // ---------- Dojo: 103 seats on a sheet of paper, about 70 lit ----------
  const SEATS = 103;
  const LIT = 70;
  const COLS = 13;
  const seatGeo = mergeGeometries(
    [
      new RoundedBoxGeometry(0.38, 0.07, 0.34, 3, 0.03).translate(0, 0.22, 0),
      new RoundedBoxGeometry(0.38, 0.3, 0.06, 3, 0.03).rotateX(-0.12).translate(0, 0.42, 0.15),
      new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8).translate(0, 0.1, 0),
      new THREE.CylinderGeometry(0.13, 0.15, 0.025, 16).translate(0, 0.012, 0),
    ].map((g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)),
  )!;
  const seats = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0 }), SEATS);
  seats.frustumCulled = false;
  const seatBase: THREE.Vector3[] = [];
  {
    const rows = Math.ceil(SEATS / COLS);
    for (let i = 0; i < SEATS; i++) {
      const row = Math.floor(i / COLS);
      const col = i % COLS;
      const inRow = Math.min(COLS, SEATS - row * COLS);
      const x = (col - (inRow - 1) / 2) * 0.6;
      const z = (row - (rows - 1) / 2) * 0.64;
      seatBase.push(new THREE.Vector3(x, 0.004, z + (x * x) / 26));
    }
  }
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
  const dim = new THREE.Color('#59608c');
  const lit = new THREE.Color(AMBER);
  for (let i = 0; i < SEATS; i++) seats.setColorAt(i, dim);
  const dojoFloor = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 6.6), new THREE.MeshLambertMaterial({ color: paperColor, transparent: true, opacity: 0.16 }));
  dojoFloor.rotation.x = -Math.PI / 2;
  dojoFloor.position.set(0, 0.002, 0.3);
  gDojo.add(dojoFloor, seats, seatGlow);

  // ---------- More: paper cards drifting behind the page's cards ----------
  const DRIFT = mobile ? 24 : 40;
  const driftCards = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1), pageMat, DRIFT);
  driftCards.frustumCulled = false;
  const drift: { u: number; y: number; z: number; r: THREE.Euler; spin: number }[] = [];
  {
    const r = rng(9);
    for (let i = 0; i < DRIFT; i++) {
      drift.push({ u: r(), y: 3.5 + (r() - 0.5) * 7, z: -4 - r() * 14, r: new THREE.Euler(r() * 6, r() * 6, r() * 6), spin: (r() - 0.5) * 0.4 });
    }
  }
  let driftFrom = -20;
  let driftTo = 6;
  gMore.add(driftCards);

  // ---------- Return: the sheet that flies back ----------
  const returnSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: paperColor, fog: false, side: THREE.DoubleSide, depthTest: false, transparent: true }),
  );
  returnSheet.renderOrder = 10;
  returnSheet.visible = false;
  camera.add(returnSheet);

  // ---------- Layout ----------
  let L: TLayout | null = null;
  let keys: Key[] = [];
  let sheetW = 1;
  let sheetH = 1;
  let k = 0.01; // world units per px of travel
  let zc = 0; // camera z when it is not leaning in
  let reach = 30; // how far from the camera a scene still needs drawing
  const sceneOf = (name: string) => L?.scenes.find((x) => x.name === name);

  function setLayout(layout: TLayout) {
    L = layout;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const m of glowMats) {
      m.uniforms.uScale.value = scaleFor();
      m.uniforms.uMax.value = 70 * renderer.getPixelRatio();
    }
    const narrow = camera.aspect < 1;
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // Far enough back that the widest scene (about 9 units) fits its stage.
    const dist = narrow ? 30 : 14;
    zc = PLANE_Z + dist;
    k = (2 * dist * tan * camera.aspect) / layout.vw;
    reach = 2 * dist * tan * camera.aspect + 14;

    // Each scene stands at the middle of its stage.
    for (const sc of layout.scenes) {
      const g = groups[sc.name];
      if (g) g.position.set(k * ((sc.at ?? sc.b) + layout.vw / 2), 0, PLANE_Z);
    }
    const more = layout.scenes.find((x) => x.name === 'more');
    if (more) {
      driftFrom = k * (more.left - more.b) - 4;
      driftTo = 8;
    }

    // The paper: from the first screen to well past the lift, one screen high at distance D.
    // It stands on the scenes' plane, so it slides exactly with the page's words, and it ends
    // at the screen's right edge where the lift starts: as it tips back, its corner and edge
    // show, and the dusk opens up on the right where Splunk comes in.
    sheetH = 2 * dist * tan;
    sheetW = sheetH * camera.aspect;
    const x0 = camX(0) - sheetW;
    const x1 = camX(layout.liftA) + sheetW / 2 + 0.02;
    sheet.position.set(x0, 0, PLANE_Z);
    sheet.scale.set(x1 - x0, sheetH * 1.004, 1);
    const retH = 2 * D * tan;
    returnSheet.scale.set(retH * camera.aspect * 1.01, retH * 1.01, 1);

    const total = k * (layout.trip + layout.vw);
    {
      // Starts where the paper lands and runs to the end of the track.
      const from = camX(layout.liftA) - sheetW * 0.2;
      const step = narrow ? 1.4 : 0.9;
      const n = Math.min(PATH_MAX, Math.ceil((total - from) / step));
      const pos = path.geometry.getAttribute('position') as THREE.BufferAttribute;
      const size = path.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      const al = path.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      for (let i = 0; i < PATH_MAX; i++) {
        pos.setXYZ(i, from + i * step, 0.04, PLANE_Z - 2.5);
        size.setX(i, narrow ? 0.5 : 0.32);
        al.setX(i, i < n ? 0.75 : 0);
      }
      pos.needsUpdate = size.needsUpdate = al.needsUpdate = true;
    }
    ground.scale.set(total + 200, 140, 1);
    ground.position.set(total / 2, -0.03, PLANE_Z - 30);

    const ks: Key[] = [
      { s: 0, y: sheetH / 2, ly: sheetH / 2, dz: 0, ease: false },
      { s: layout.liftA, y: sheetH / 2, ly: sheetH / 2, dz: 0, ease: false },
      { s: layout.liftB, y: 4.6, ly: 2.2, dz: 0, ease: true },
    ];
    const heights: Record<string, [Omit<Key, 's' | 'ease'>, Omit<Key, 's' | 'ease'>]> = {
      // The climb: from low, looking up at the scattered pages, to level with the finished grid.
      splunk: [{ y: 3.2, ly: 6.5, dz: 0 }, { y: QY + 0.2, ly: QY, dz: 0 }],
      essay: [{ y: 4, ly: EY, dz: 0 }, { y: EY + 0.6, ly: EY, dz: 0 }],
      // The dip: high over the crowd, then craning down toward the lamp.
      workshop: [{ y: 12, ly: 0, dz: 0 }, { y: 2.6, ly: 1.7, dz: narrow ? -14 : -3.5 }],
      pine: [{ y: 4.6, ly: 2.6, dz: 0 }, { y: 3.8, ly: 2.6, dz: 0 }],
      sales: [{ y: SY + 0.8, ly: SY, dz: 0 }, { y: SY + 0.4, ly: SY, dz: 0 }],
      dojo: [{ y: 7.5, ly: 0.2, dz: 0 }, { y: 5, ly: 0.4, dz: narrow ? -6 : -2 }],
      more: [{ y: 4, ly: 3.4, dz: 0 }, { y: 4, ly: 3.4, dz: 0 }],
    };
    for (const sc of layout.scenes) {
      const h2 = heights[sc.name];
      if (!h2) continue;
      ks.push({ s: sc.a, ...h2[0], ease: true });
      ks.push({ s: sc.b, ...h2[1], ease: true });
    }
    const last = ks[ks.length - 1];
    ks.push({ s: layout.retB, y: last.y, ly: last.ly, dz: last.dz, ease: true });
    keys = ks.sort((a, b) => a.s - b.s);
    dirty = true;
  }

  /** The camera moves sideways exactly as fast as the page, on the scenes' plane. */
  function camX(s: number) {
    return k * (s + (L?.vw ?? 0) / 2);
  }

  const cam = { y: 0, ly: 0, dz: 0 };
  function cameraAt(s: number) {
    if (!keys.length) return;
    let a = keys[0];
    let b = keys[0];
    let t = 0;
    if (s >= keys[keys.length - 1].s) a = b = keys[keys.length - 1];
    else
      for (let i = 0; i < keys.length - 1; i++) {
        if (s <= keys[i + 1].s) {
          a = keys[i];
          b = keys[i + 1];
          t = b.s === a.s ? 1 : clamp((s - a.s) / (b.s - a.s));
          if (b.ease) t = easeInOut(t);
          break;
        }
      }
    cam.y = lerp(a.y, b.y, t);
    cam.ly = lerp(a.ly, b.ly, t);
    cam.dz = lerp(a.dz, b.dz, t);
  }

  /** 0 as the stop comes in from the right, 1 when its stage is centered. */
  const progress = (name: string, s: number) => {
    const sc = sceneOf(name);
    if (!sc) return 0;
    return clamp((s - sc.start) / Math.max(1, (sc.at ?? sc.b) - sc.start));
  };

  // ---------- Per frame ----------
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let dirty = true;
  let lastAllPaper = false;

  const lift = (s: number) => (L ? clamp((s - L.liftA) / Math.max(1, (L.liftB - L.liftA) * 0.8)) : 0);
  // The return lands a little before retB, so the ending's words arrive on settled paper.
  const ret = (s: number) => (L ? clamp((s - L.retA) / Math.max(1, (L.retB - L.retA) * 0.8)) : 0);
  /** Where the returning sheet is, at return progress p (0 to 1). */
  const retPose = (p: number) => {
    const t = easeInOut(p);
    const nearT = 1 - Math.pow(1 - t, 2.2);
    return { t, z: lerp(-64, -D, nearT) };
  };

  function frame(s: number, time: number): boolean {
    if (!L) return false;
    const fold = lift(s);
    const retP = ret(s);
    const allPaper = fold <= 0 || retP >= 1;
    if (allPaper && !dirty && lastAllPaper) return false;
    lastAllPaper = allPaper;
    dirty = false;

    cameraAt(s);
    const cx = camX(s);
    camera.position.set(cx, cam.y, zc + cam.dz);
    camera.lookAt(cx, cam.ly, PLANE_Z + Math.min(0, cam.dz * 1.6));
    sky.position.copy(camera.position);
    const near = (g: THREE.Group, extra = 0) => Math.abs(g.position.x - cx) < reach + extra;

    // The sheet: flat to the screen, then tipping back onto the floor.
    const f = easeInOut(fold);
    sheet.visible = fold < 0.995;
    sheet.rotation.x = -f * Math.PI * 0.5;
    sheetMat.uniforms.uTilt.value = smooth(clamp(fold / 0.25));
    sheetMat.uniforms.uShade.value = lerp(1, 0.6, smooth(clamp((fold - 0.2) / 0.7)));
    sheetMat.uniforms.uFade.value = smooth(clamp((fold - 0.35) / 0.5));
    // As it lies down it melts into the dusk floor, with no pale band left under the lights.
    sheetMat.uniforms.uGone.value = smooth(clamp((fold - 0.6) / 0.38));

    // Splunk
    const splP = progress('splunk', s);
    gSplunk.visible = near(gSplunk) && fold > 0.2;
    if (gSplunk.visible) {
      for (let i = 0; i < PAGES_Q; i++) {
        const d = scatter[i];
        const t = easeInOut(clamp((splP * 1.5 - d.delay * 0.5) / 0.8));
        v.lerpVectors(d.p, ordered[i], t);
        v.y += Math.sin(time * 0.7 + i) * (1 - t) * 0.3;
        q.setFromEuler(e.set(d.r.x * (1 - t) + time * 0.1 * (1 - t), d.r.y * (1 - t), d.r.z * (1 - t)));
        m4.compose(v, q, sc.set(1, 1, 1));
        splunkPages.setMatrixAt(i, m4);
      }
      splunkPages.instanceMatrix.needsUpdate = true;
    }

    // Essay: the cloud squeezes through the ring onto the page.
    const esP = progress('essay', s);
    gEssay.visible = near(gEssay);
    if (gEssay.visible) {
      const flow = clamp((esP - 0.15) / 0.45);
      const pos = cloud.geometry.getAttribute('position') as THREE.BufferAttribute;
      const al = cloud.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const sz = cloud.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < WORDS; i++) {
        const d = cloudSeed[i];
        const t = flow * ((time * d.speed + d.off) % 1);
        if (t < 0.55) {
          const u = smooth(t / 0.55);
          v.lerpVectors(d.from, pinch, u);
          v.y += Math.sin(time * 0.8 + i) * 0.08 * (1 - u);
          pos.setXYZ(i, v.x, v.y, v.z);
          al.setX(i, 0.55 + 0.35 * u);
        } else {
          const u = smooth((t - 0.55) / 0.45);
          if (d.lost) {
            // Lost in the squeeze: it drifts off and fades.
            pos.setXYZ(i, pinch.x + u * 1.2, pinch.y - u * 2 + Math.sin(i) * u, pinch.z + Math.cos(i) * u);
            al.setX(i, 0.9 * (1 - u));
          } else {
            v.lerpVectors(pinch, d.to, u);
            pos.setXYZ(i, v.x, v.y, v.z + 0.06);
            al.setX(i, 0.9);
          }
        }
        sz.setX(i, 0.2);
      }
      pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true;
      essayPage.material.opacity = 0.25 + 0.67 * clamp(esP * 1.4);
      pinchRing.rotation.x = time * 0.3;
    }

    // Workshop: the crowd comes on row by row from the front.
    const wsP = progress('workshop', s);
    gWorkshop.visible = near(gWorkshop);
    lampLight.intensity = 0;
    if (gWorkshop.visible) {
      const al = crowd.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      for (let i = 0; i < CROWD; i++) {
        const on = clamp(wsP * 16 - crowdRow[i] * 1.1 - 1);
        al.setX(i, on * (0.8 + 0.2 * Math.sin(time * 1.6 + i * 2.3)));
      }
      al.needsUpdate = true;
      const on = clamp(wsP * 3);
      const la = lamp.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      la.setX(0, 0.6 + 0.4 * on);
      la.needsUpdate = true;
      lampLight.intensity = 3 + 7 * on;
      beam.material.opacity = 0.03 + 0.045 * on;
    }

    // Pinecone: bars rise to their values, and ease to new ones when the visitor switches.
    const pineP = progress('pine', s);
    gPine.visible = near(gPine);
    const dt = lastTime < 0 ? 0 : clamp(time - lastTime, 0, 0.1);
    lastTime = time;
    if (gPine.visible) {
      const follow = 1 - Math.exp(-dt * 5.5);
      const solidTo = MODELS[pineModel];
      const ghostTo = MODELS[1 - pineModel];
      pineRisen = easeOut(clamp((pineP - 0.3) / 0.4));
      for (let i = 0; i < 4; i++) {
        solidNow[i] += (solidTo[i] - solidNow[i]) * follow;
        ghostNow[i] += (ghostTo[i] - ghostNow[i]) * follow;
        const ts = easeOut(clamp((pineP - 0.3 - i * 0.08) / 0.4));
        smallBars[i].scale.y = Math.max(0.001, solidNow[i] * BAR_H * ts);
        const tg = easeOut(clamp((pineP - 0.6 - i * 0.05) / 0.3));
        largeBars[i].scale.set(1, Math.max(0.001, ghostNow[i] * BAR_H * tg), 1);
      }
    } else {
      pineRisen = 0;
      for (let i = 0; i < 4; i++) {
        solidNow[i] = MODELS[pineModel][i];
        ghostNow[i] = MODELS[1 - pineModel][i];
      }
    }

    // Salesforce: the pages fan out, sparks stream across, the skill takes shape.
    const salesP = progress('sales', s);
    gSales.visible = near(gSales);
    if (gSales.visible) {
      for (let i = 0; i < PAGES_S; i++) {
        const pose = salesPagePose[i];
        const fan = easeOut(clamp(salesP * 2.2 - 0.3 - i * 0.04));
        v.copy(pose.p).lerp(salesHome, 1 - fan);
        v.y += Math.sin(time * 0.6 + i) * 0.06;
        q.setFromEuler(e.set(pose.r.x * fan, pose.r.y, pose.r.z * fan));
        m4.compose(v, q, sc.set(1, 1, 1));
        salesPages.setMatrixAt(i, m4);
      }
      salesPages.instanceMatrix.needsUpdate = true;
      const flow = clamp((salesP - 0.35) / 0.3);
      const pos = sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
      const al = sparks.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const sz = sparks.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < SPARKS; i++) {
        const d = sparkSeed[i];
        const from = salesPagePose[d.page].p;
        const t = (time * d.speed + d.off) % 1;
        const mid = (from.y + skillPos.y) / 2 + d.lift;
        pos.setXYZ(
          i,
          lerp(from.x, skillPos.x, t),
          (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * mid + t * t * skillPos.y,
          lerp(from.z, skillPos.z, t) + Math.sin(t * Math.PI) * d.lift * 0.5,
        );
        al.setX(i, flow * Math.sin(t * Math.PI) * 0.9);
        sz.setX(i, 0.22);
      }
      pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true;
      const build = easeOut(clamp((salesP - 0.5) / 0.45));
      skill.scale.setScalar(0.001 + build * 1.1);
      skill.rotation.set(time * 0.25, time * 0.4, 0);
      const ha = skillHalo.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const hs = skillHalo.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      ha.setX(0, build * (0.8 + 0.2 * Math.sin(time * 2)));
      hs.setX(0, 7);
      ha.needsUpdate = hs.needsUpdate = true;
    }

    // Dojo: seats rise row by row, then light up.
    const dojoP = progress('dojo', s);
    gDojo.visible = near(gDojo);
    if (gDojo.visible) {
      const rise = clamp((dojoP - 0.35) / 0.3);
      const litCount = Math.round(LIT * clamp((dojoP - 0.6) / 0.35));
      const gp = seatGlow.geometry.getAttribute('position') as THREE.BufferAttribute;
      const ga = seatGlow.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const gs = seatGlow.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < SEATS; i++) {
        const b = seatBase[i];
        const row = Math.floor(i / COLS);
        const r = easeOut(clamp(rise * 1.6 - row * 0.08));
        q.identity();
        m4.compose(b, q, sc.set(1, Math.max(0.001, r), 1));
        seats.setMatrixAt(i, m4);
        const on = litRank[i] < litCount;
        seats.setColorAt(i, on ? lit : dim);
        gp.setXYZ(i, b.x, 0.03, b.z);
        ga.setX(i, on ? (0.88 + 0.12 * Math.sin(time * 2.1 + i * 1.7)) * 0.42 * r : 0);
        gs.setX(i, 1.15);
      }
      seats.instanceMatrix.needsUpdate = true;
      if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
      gp.needsUpdate = ga.needsUpdate = gs.needsUpdate = true;
    }

    // More: cards drift and turn.
    gMore.visible = Math.abs(gMore.position.x - cx) < reach + (driftTo - driftFrom);
    if (gMore.visible) {
      for (let i = 0; i < DRIFT; i++) {
        const d = drift[i];
        q.setFromEuler(e.set(d.r.x + time * d.spin, d.r.y + time * d.spin * 0.7, d.r.z));
        v.set(lerp(driftFrom, driftTo, d.u), d.y + Math.sin(time * 0.4 + i) * 0.4, d.z);
        m4.compose(v, q, sc.set(1, 1, 1));
        driftCards.setMatrixAt(i, m4);
      }
      driftCards.instanceMatrix.needsUpdate = true;
    }

    // Return: a sheet flies in from the distance and settles flat, filling the screen.
    returnSheet.visible = retP > 0;
    if (retP > 0) {
      const { t, z } = retPose(retP);
      returnSheet.position.set(lerp(1.2, 0, t), lerp(0.9, 0, t), z);
      returnSheet.rotation.set(lerp(-0.5, 0, t), lerp(-0.4, 0, t), lerp(0.22, 0, t));
      returnSheet.material.color.copy(paperColor).multiplyScalar(lerp(0.72, 1, smooth(t)));
    }

    // The path lights up as the paper lands.
    path.visible = fold > 0.5;
    (path.material as THREE.ShaderMaterial).uniforms.uMax.value = 70 * renderer.getPixelRatio() * smooth(clamp((fold - 0.5) / 0.5));

    stars.rotation.y = time * 0.004;
    renderer.render(scene, camera);
    return true;
  }

  /** Paper or dusk on screen at this travel. */
  function groundAt(s: number): 'paper' | 'dusk' {
    if (!L) return 'paper';
    // The masthead turns light once the paper's top edge has tipped down below it.
    if (lift(s) < 0.38) return 'paper';
    const r = ret(s);
    if (r <= 0) return 'dusk';
    // Paper once the returning sheet covers about half the screen (its width scales as D / distance).
    const w = D / Math.abs(retPose(r).z);
    return w * w >= 0.5 ? 'paper' : 'dusk';
  }

  // ---------- Pinecone, played ----------
  /** Show this model (0 small, 1 large) in the solid bars and light this condition. */
  function setPine(model: number, cond: number) {
    if (model === pineModel && cond === pineCond) return;
    pineModel = model;
    pineCond = cond;
    colorBars();
    dirty = true;
  }

  /** Whether the bars are on screen and grown (never on a phone, where they sit behind the words). */
  const pinePlayable = () => !mobile && camera.aspect >= 1 && gPine.visible && pineRisen > 0.6;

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
    if (!pinePlayable()) return;
    const b = smallBars[pineCond];
    v.set(b.position.x, b.position.y, b.position.z + 0.75);
    gPine.localToWorld(v).project(camera);
    if (v.z > 1) return;
    out[0] = (v.x * 0.5 + 0.5) * canvas.clientWidth;
    out[1] = (-v.y * 0.5 + 0.5) * canvas.clientHeight;
    out[2] = out[1] > 120 && out[1] < canvas.clientHeight - 150 && out[0] > 60 && out[0] < canvas.clientWidth - 60 ? 1 : 0;
  }

  return {
    setPine,
    pickPine,
    pineTagAt,
    frame,
    setLayout,
    ground: groundAt,
    warm: () => renderer.compile(scene, camera),
    invalidate: () => (dirty = true),
  };
}

export type TimelineWorld = ReturnType<typeof createWorld>;
