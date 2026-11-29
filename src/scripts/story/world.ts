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
 *   pine          bars rise to 11, 89, 18 and 4 (small model), the large model as ghosts behind
 *   splunk        60+ scattered pages snap into order
 *   workshop      a crowd of 216 lights facing one lamp on a small stage; the camera
 *                 cranes down over them toward the lamp
 *   more          pages drift past while the cards travel sideways
 *   return        the paper flies back from the middle distance and fills the screen,
 *                 with the dotted path and its dot where they were at the break
 *
 * The sets sit close enough together that the next one is already in the fog while the
 * last one is still in frame, so each move between acts travels through one world.
 *
 * The page hands over its layout (scroll offsets of each part) with setLayout(), then calls
 * frame(scrollY, seconds) every animation frame. frame() returns false when nothing needed
 * drawing (the screen is all paper), so the caller can idle.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type ActLayout = { scene: string; top: number; bottom: number; stageTop: number; stageH: number };
export type Layout = {
  vh: number;
  breakTop: number;
  breakH: number;
  acts: ActLayout[];
  more?: { top: number; trip: number; bottom: number };
  returnTop: number;
  returnH: number;
  /** Draws the opening, as it looked at the start of the break, onto the paper sheet (CSS px, scaled by k). */
  drawPaper?: (g: CanvasRenderingContext2D, k: number) => void;
};

type Station = { pos: THREE.Vector3; look: THREE.Vector3 };
type Key = { y: number; st: Station; ease: boolean };

const PAPER = '#eee8dc';
const AMBER = '#e7a33e';
const AMBER_INK = '#8a4f0f';
const FOV = 40;
const D = 10; // camera distance to the paper sheet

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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color('#1d2145');
  scene.background = new THREE.Color('#15192f');
  scene.fog = new THREE.FogExp2(fogColor, mobile ? 0.026 : 0.022);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 700);
  scene.add(camera);

  // ---------- Sky: indigo overhead, a warm glow low in the distance ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(500, 64, 32),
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
          // Dither: dark gradients band badly in 8 bits.
          float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          gl_FragColor.rgb += (n - 0.5) / 160.0;
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  // ---------- Light ----------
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
  const starCount = mobile ? 500 : 1300;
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

  // ---------- Paper ----------
  const paperColor = new THREE.Color(PAPER);
  function paperCanvas(withPath: boolean, draw?: (g: CanvasRenderingContext2D, k: number) => void) {
    const c = document.createElement('canvas');
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.min(2048, Math.round(canvas.clientWidth * pr));
    const h = Math.min(2048, Math.round(canvas.clientHeight * pr));
    const k = w / canvas.clientWidth;
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    if (draw) {
      try {
        draw(g, k);
      } catch (err) {
        console.warn('paper snapshot skipped:', err);
      }
    }
    if (withPath) {
      g.strokeStyle = AMBER_INK;
      g.lineWidth = 1.6 * k;
      g.lineCap = 'round';
      g.setLineDash([5 * k, 7 * k]);
      g.beginPath();
      g.moveTo(w * 0.72, 0);
      g.lineTo(w * 0.72, h * 0.5);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = AMBER_INK;
      g.beginPath();
      g.arc(w * 0.72, h * 0.5, 10 * k, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = AMBER;
      g.beginPath();
      g.arc(w * 0.72, h * 0.5, 8 * k, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  let texPage = paperCanvas(false);
  let texPath = paperCanvas(true);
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
      uFade: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        vec3 c = uHasMap > 0.5 ? texture2D(map, vUv).rgb : uPaper;
        c *= uShade;
        float far = smoothstep(0.3, 1.0, vUv.y);
        float side = 1.0 - smoothstep(0.0, 0.14, min(vUv.x, 1.0 - vUv.x));
        float a = 1.0 - uFade * max(far, side);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  scene.add(sheet);
  const back = new THREE.Mesh(
    sheetGeo,
    new THREE.MeshLambertMaterial({ color: paperColor, side: THREE.BackSide }),
  );
  sheet.add(back);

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
  const dim = new THREE.Color('#59608c');
  const lit = new THREE.Color(AMBER);
  const tmpC = new THREE.Color();
  for (let i = 0; i < SEATS; i++) seats.setColorAt(i, dim);

  // ---------- Salesforce: pages stream into one skill ----------
  const S = new THREE.Vector3(44, 2.2, -26);
  const PAGES_S = 14;
  const pageGeo = new THREE.PlaneGeometry(1, 1.32);
  const pageMat = new THREE.MeshLambertMaterial({ color: paperColor, side: THREE.DoubleSide });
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
    new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.85 }),
  );
  skillCore.scale.setScalar(0.62);
  const skillEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: '#f6e7c8' }),
  );
  skill.add(skillCore, skillEdges);
  const SPARKS = mobile ? 160 : 260;
  const sparks = glow(SPARKS, '#f3d7a0');
  const sparkSeed = Array.from({ length: SPARKS }, (_, i) => ({ page: i % PAGES_S, off: rand(), lift: (rand() - 0.5) * 2.2, speed: 0.18 + rand() * 0.16 }));
  const skillHalo = glow(1);
  (skillHalo.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, skillPos.x, skillPos.y, skillPos.z);
  scene.add(salesPages, skill, sparks, skillHalo);

  // ---------- Pinecone: the bars ----------
  const P = new THREE.Vector3(44, 0, -56);
  const small = [11, 89, 18, 4];
  const large = [84, 100, 84, 51];
  const BAR_H = 0.055;
  const barGeo = new THREE.BoxGeometry(0.9, 1, 0.9).translate(0, 0.5, 0);
  const smallBars = small.map((v, i) => {
    const m = new THREE.Mesh(
      barGeo,
      new THREE.MeshLambertMaterial({ color: i === 1 ? AMBER : '#8e93b8', emissive: i === 1 ? '#6b3c08' : '#000000' }),
    );
    m.position.set(P.x + (i - 1.5) * 1.6, P.y, P.z);
    scene.add(m);
    return m;
  });
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#9db8da', transparent: true, opacity: 0.12, depthWrite: false });
  const ghostLine = new THREE.LineBasicMaterial({ color: '#9db8da', transparent: true, opacity: 0.55 });
  const largeBars = large.map((v, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(barGeo, ghostMat), new THREE.LineSegments(new THREE.EdgesGeometry(barGeo), ghostLine));
    g.position.set(P.x + (i - 1.5) * 1.6 + 0.35, P.y, P.z - 1.5);
    scene.add(g);
    return g;
  });
  const grid = new THREE.GridHelper(16, 16, '#3a4070', '#2a2f58');
  grid.position.copy(P).add(new THREE.Vector3(0, 0.001, -0.6));
  scene.add(grid);

  // ---------- Splunk: scattered pages snap into order ----------
  const Q = new THREE.Vector3(20, 16, -74);
  const PAGES_Q = 64;
  const splunkPages = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.74, 0.96), pageMat, PAGES_Q);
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
  scene.add(splunkPages);

  // ---------- Workshop: 200+ lights facing one lamp ----------
  const W = new THREE.Vector3(0, 0, -112);
  const CROWD = 216;
  const crowd = glow(CROWD);
  const crowdRow = new Float32Array(CROWD);
  {
    const pos = crowd.geometry.getAttribute('position') as THREE.BufferAttribute;
    const size = crowd.geometry.getAttribute('aSize') as THREE.BufferAttribute;
    const r = rng(200);
    let placed = 0;
    for (let row = 0; placed < CROWD; row++) {
      const radius = 4 + row * 1.15;
      const n = Math.min(CROWD - placed, Math.round(radius * 2.1));
      for (let k = 0; k < n; k++) {
        const a = -1.1 + (k / Math.max(1, n - 1)) * 2.2 + (r() - 0.5) * 0.04;
        pos.setXYZ(placed, W.x + Math.sin(a) * radius, W.y + 1.05 + (r() - 0.5) * 0.18 + row * 0.12, W.z - 8 + Math.cos(a) * radius);
        size.setX(placed, 0.72 + r() * 0.2);
        crowdRow[placed] = row;
        placed++;
      }
    }
  }
  const lamp = glow(1, '#ffe3b0');
  (lamp.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, W.x, W.y + 2.6, W.z - 8);
  (lamp.geometry.getAttribute('aSize') as THREE.BufferAttribute).setX(0, 3.2);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 2.4), new THREE.MeshLambertMaterial({ color: '#3a3f72' }));
  stage.position.set(W.x, W.y + 0.2, W.z - 9);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshLambertMaterial({ color: '#2a2f5c' }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W.x, W.y, W.z);
  // The lamp itself: a post, a shade, a soft cone of light, and a warm pool on the floor.
  const lampAt = new THREE.Vector3(W.x, W.y + 2.6, W.z - 8);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.2, 10), new THREE.MeshLambertMaterial({ color: '#15182e' }));
  post.position.set(lampAt.x, W.y + 1.5, lampAt.z - 0.05);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.26, 24, 1, true), new THREE.MeshBasicMaterial({ color: AMBER, side: THREE.DoubleSide }));
  lampShade.position.copy(lampAt).add(new THREE.Vector3(0, 0.1, 0));
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 2.4, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffc46e', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
  );
  beam.position.copy(lampAt).add(new THREE.Vector3(0, -1.2, 0));
  const lampLight = new THREE.PointLight('#ffc98a', 0, 34, 1.1);
  lampLight.position.copy(lampAt);
  scene.add(floor, stage, post, lampShade, beam, lampLight, crowd, lamp);

  // ---------- More: pages drifting past ----------
  const M = new THREE.Vector3(0, 4, -160);
  const DRIFT = mobile ? 26 : 44;
  const driftPages = new THREE.InstancedMesh(pageGeo, pageMat, DRIFT);
  const drift: { p: THREE.Vector3; r: THREE.Euler; spin: number }[] = [];
  {
    const r = rng(9);
    for (let i = 0; i < DRIFT; i++) {
      drift.push({
        // On a phone the heading takes the top of the screen, so the pages keep to the lower half.
        p: new THREE.Vector3(M.x + (r() - 0.5) * 110, mobile ? M.y - 2.5 - r() * 6 : M.y + (r() - 0.5) * 12, M.z - 6 - r() * 26),
        r: new THREE.Euler(r() * 6, r() * 6, r() * 6),
        spin: (r() - 0.5) * 0.4,
      });
    }
  }
  scene.add(driftPages);

  // ---------- Return: the sheet that flies back ----------
  const returnSheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff', map: texPath, fog: false, side: THREE.DoubleSide, depthTest: false, transparent: true }),
  );
  returnSheet.renderOrder = 10;
  returnSheet.visible = false;
  camera.add(returnSheet);

  // ---------- Layout ----------
  let sheetW = 1;
  let sheetH = 1;
  let seatCols = 13;
  let keys: Key[] = [];
  let L: Layout | null = null;
  const actOf = (name: string) => L?.acts.find((a) => a.scene === name);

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
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const m of glowMats) {
      m.uniforms.uScale.value = scaleFor();
      m.uniforms.uMax.value = 70 * renderer.getPixelRatio();
    }

    sheetH = 2 * D * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    sheetW = sheetH * camera.aspect;
    sheet.scale.set(sheetW * 1.004, sheetH * 1.004, 1);
    texPath.dispose();
    texPage.dispose();
    texPath = paperCanvas(true);
    texPage = paperCanvas(false, layout.drawPaper);
    returnSheet.material.map = texPath;
    returnSheet.material.needsUpdate = true;
    placeSeats();

    const narrow = camera.aspect < 1;
    const sheetView: Station = { pos: new THREE.Vector3(0, sheetH / 2, D), look: new THREE.Vector3(0, sheetH / 2, 0) };
    const roomC = new THREE.Vector3(0, 0, -sheetH * 0.5);
    const dojoA = station(roomC, new THREE.Vector3(sheetW * 0.06, sheetH * (narrow ? 1.25 : 0.72), sheetH * (narrow ? 1.0 : 0.82)), 0.5);
    const dojoB = station(roomC.clone().add(new THREE.Vector3(0, 0, -sheetH * 0.12)), new THREE.Vector3(sheetW * 0.2, sheetH * (narrow ? 1.0 : 0.5), sheetH * (narrow ? 0.85 : 0.6)), 0.5);
    const salesA = station(S.clone().add(new THREE.Vector3(-0.4, 0, 0)), new THREE.Vector3(-1.2, 0.8, narrow ? 24 : 10.5));
    const salesB = station(S.clone().add(new THREE.Vector3(0.2, 0, 0)), new THREE.Vector3(1.4, 0.4, narrow ? 23 : 9.5));
    const pineC = P.clone().add(new THREE.Vector3(0, 2.4, -0.7));
    const pineA = station(pineC, new THREE.Vector3(3.6, 1.2, narrow ? 17 : 11));
    const pineB = station(pineC, new THREE.Vector3(-2.2, 1.4, narrow ? 16 : 10.5));
    // Splunk's page grid sits well right of the reading column, so text never lands on a light page.
    const splA = station(Q, new THREE.Vector3(0, -1.5, narrow ? 21 : 14.5), 0.52);
    const splB = station(Q, new THREE.Vector3(1.6, 0.5, narrow ? 19 : 13), 0.52);
    const wsA = station(W.clone().add(new THREE.Vector3(0, 1, -4)), new THREE.Vector3(0, 9, narrow ? 26 : 20), 0.3);
    const wsB = station(W.clone().add(new THREE.Vector3(0, 1.6, -8)), new THREE.Vector3(0, 1.4, narrow ? 12 : 8.5), 0.26);
    const moreA = { pos: new THREE.Vector3(M.x - 34, M.y + 1, M.z + 10), look: new THREE.Vector3(M.x - 34, M.y, M.z - 14) };
    const moreB = { pos: new THREE.Vector3(M.x + 34, M.y + 1, M.z + 10), look: new THREE.Vector3(M.x + 34, M.y, M.z - 14) };

    const k: Key[] = [];
    const vh = layout.vh;
    k.push({ y: layout.breakTop, st: sheetView, ease: true });
    const foldEnd = layout.breakTop + layout.breakH - vh;
    k.push({ y: foldEnd, st: dojoA, ease: true });
    const stations: Record<string, [Station, Station]> = {
      dojo: [dojoA, dojoB],
      sales: [salesA, salesB],
      pine: [pineA, pineB],
      splunk: [splA, splB],
      workshop: [wsA, wsB],
    };
    for (const a of layout.acts) {
      const st = stations[a.scene];
      if (!st) continue;
      if (a.scene !== 'dojo') k.push({ y: a.top, st: st[0], ease: true });
      k.push({ y: Math.max(a.top + 1, a.bottom - vh), st: st[1], ease: a.scene === 'workshop' });
    }
    if (layout.more) {
      k.push({ y: layout.more.top, st: moreA, ease: true });
      k.push({ y: layout.more.top + layout.more.trip, st: moreB, ease: false });
    }
    k.push({ y: layout.returnTop + layout.returnH - vh, st: moreB, ease: false });
    keys = k.sort((a, b) => a.y - b.y);
    returnSheet.scale.set(sheetW * 1.01, sheetH * 1.01, 1);
    dirty = true;
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  function cameraAt(y: number) {
    if (!keys.length) return;
    if (y <= keys[0].y) {
      camPos.copy(keys[0].st.pos);
      camLook.copy(keys[0].st.look);
      return;
    }
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
      if (y <= b.y) {
        let t = b.y === a.y ? 1 : (y - a.y) / (b.y - a.y);
        t = b.ease ? easeInOut(t) : t;
        camPos.lerpVectors(a.st.pos, b.st.pos, t);
        camLook.lerpVectors(a.st.look, b.st.look, t);
        return;
      }
    }
    const last = keys[keys.length - 1];
    camPos.copy(last.st.pos);
    camLook.copy(last.st.look);
  }

  const stageProgress = (name: string, y: number) => {
    const a = actOf(name);
    if (!a || !L) return 0;
    return clamp((y - a.stageTop) / Math.max(1, a.stageH - L.vh));
  };

  // ---------- Per-frame ----------
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let dirty = true;
  let lastAllPaper = false;

  function frame(y: number, time: number): boolean {
    if (!L) return false;
    const fold = clamp((y - L.breakTop) / Math.max(1, (L.breakH - L.vh) * 0.75));
    const retP = clamp((y - L.returnTop) / Math.max(1, L.returnH - L.vh));
    // While the screen is all paper nothing moves: draw it once, then idle.
    const allPaper = fold <= 0 || retP >= 1;
    if (allPaper && !dirty && lastAllPaper) return false;
    lastAllPaper = allPaper;
    dirty = false;

    // Camera
    cameraAt(y);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    sky.position.copy(camera.position);

    // The sheet: flat to the screen, then tipping back onto the floor.
    const f = easeInOut(fold);
    sheet.rotation.x = -f * Math.PI * 0.5;
    sheet.rotation.z = Math.sin(f * Math.PI) * 0.035;
    // Flat, the sheet is plain paper under the page's own text. From the first pixel of the
    // fold it carries the picture of that text, and the page hides its copy.
    sheetMat.uniforms.map.value = texPage;
    sheetMat.uniforms.uHasMap.value = fold > 0 ? 1 : 0;
    sheetMat.uniforms.uShade.value = lerp(1, 0.5, smooth(clamp((fold - 0.5) / 0.5)));
    sheetMat.uniforms.uFade.value = smooth(clamp((fold - 0.55) / 0.45));

    // Dojo seats rise as the paper lands, then light up.
    const dojoP = stageProgress('dojo', y);
    const rise = clamp((fold - 0.55) / 0.45);
    const litCount = Math.round(LIT * clamp((dojoP - 0.12) / 0.7));
    const seatVisible = rise > 0 && y < (actOf('dojo')?.bottom ?? 0) + L.vh;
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
        const on = litRank[i] < litCount;
        tmpC.copy(on ? lit : dim);
        seats.setColorAt(i, tmpC);
        // A warm pool on the floor under each lit seat, not a sprite on its back.
        gp.setXYZ(i, b.x, 0.03, b.z);
        const flicker = 0.88 + 0.12 * Math.sin(time * 2.1 + i * 1.7);
        ga.setX(i, on ? flicker * 0.42 * r : 0);
        gs.setX(i, 1.15 * seatScale.v);
      }
      seats.instanceMatrix.needsUpdate = true;
      if (seats.instanceColor) seats.instanceColor.needsUpdate = true;
      gp.needsUpdate = ga.needsUpdate = gs.needsUpdate = true;
    }

    // Salesforce: the pages fan out, sparks stream across, the skill takes shape.
    const salesP = stageProgress('sales', y);
    const nearSales = camera.position.distanceTo(S) < 60;
    salesPages.visible = skill.visible = sparks.visible = skillHalo.visible = nearSales;
    if (nearSales) {
      for (let i = 0; i < PAGES_S; i++) {
        const pose = salesPagePose[i];
        const fan = easeOut(clamp(salesP * 2.2 - i * 0.04));
        v.copy(pose.p).lerp(new THREE.Vector3(S.x - 3.6, S.y, S.z), 1 - fan);
        v.y += Math.sin(time * 0.6 + i) * 0.06;
        q.setFromEuler(new THREE.Euler(pose.r.x * fan, pose.r.y, pose.r.z * fan));
        m4.compose(v, q, sc.set(1, 1, 1));
        salesPages.setMatrixAt(i, m4);
      }
      salesPages.instanceMatrix.needsUpdate = true;
      const flow = clamp((salesP - 0.15) / 0.35);
      const pos = sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
      const al = sparks.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const sz = sparks.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      for (let i = 0; i < SPARKS; i++) {
        const s = sparkSeed[i];
        const from = salesPagePose[s.page].p;
        const t = (time * s.speed + s.off) % 1;
        const mid = (from.y + skillPos.y) / 2 + s.lift;
        const x = lerp(from.x, skillPos.x, t);
        const yy = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * mid + t * t * skillPos.y;
        const z = lerp(from.z, skillPos.z, t) + Math.sin(t * Math.PI) * s.lift * 0.5;
        pos.setXYZ(i, x, yy, z);
        al.setX(i, flow * Math.sin(t * Math.PI) * 0.9);
        sz.setX(i, 0.22);
      }
      pos.needsUpdate = al.needsUpdate = sz.needsUpdate = true;
      const build = easeOut(clamp((salesP - 0.35) / 0.5));
      skill.scale.setScalar(0.001 + build * 1.15);
      skill.rotation.set(time * 0.25, time * 0.4, 0);
      const ha = skillHalo.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const hs = skillHalo.geometry.getAttribute('aSize') as THREE.BufferAttribute;
      ha.setX(0, build * (0.8 + 0.2 * Math.sin(time * 2)));
      hs.setX(0, 7);
      ha.needsUpdate = hs.needsUpdate = true;
    }

    // Pinecone: bars rise to their values.
    const pineP = stageProgress('pine', y);
    smallBars.forEach((b, i) => {
      const t = easeOut(clamp((pineP - 0.08 - i * 0.1) / 0.45));
      b.scale.y = Math.max(0.001, small[i] * BAR_H * t);
    });
    largeBars.forEach((g, i) => {
      const t = easeOut(clamp((pineP - 0.4 - i * 0.06) / 0.4));
      g.scale.set(1, Math.max(0.001, large[i] * BAR_H * t), 1);
    });

    // Splunk: scattered pages fall into a grid.
    const splP = stageProgress('splunk', y);
    const nearSplunk = camera.position.distanceTo(Q) < 70;
    splunkPages.visible = nearSplunk;
    if (nearSplunk) {
      for (let i = 0; i < PAGES_Q; i++) {
        const s = scatter[i];
        const t = easeInOut(clamp((splP * 1.5 - s.delay * 0.5) / 0.8));
        v.lerpVectors(s.p, ordered[i], t);
        const wob = (1 - t) * 0.3;
        v.y += Math.sin(time * 0.7 + i) * wob;
        q.setFromEuler(new THREE.Euler(s.r.x * (1 - t) + time * 0.1 * (1 - t), s.r.y * (1 - t), s.r.z * (1 - t)));
        m4.compose(v, q, sc.set(1, 1, 1));
        splunkPages.setMatrixAt(i, m4);
      }
      splunkPages.instanceMatrix.needsUpdate = true;
    }

    // Workshop: the crowd comes on row by row from the front.
    const wsP = stageProgress('workshop', y);
    const nearWs = camera.position.distanceTo(W) < 80;
    crowd.visible = lamp.visible = floor.visible = stage.visible = post.visible = lampShade.visible = beam.visible = nearWs;
    lampLight.intensity = 0;
    if (nearWs) {
      const al = crowd.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      for (let i = 0; i < CROWD; i++) {
        const on = clamp(wsP * 14 - crowdRow[i] * 1.1);
        al.setX(i, on * (0.8 + 0.2 * Math.sin(time * 1.6 + i * 2.3)));
      }
      al.needsUpdate = true;
      const la = lamp.geometry.getAttribute('aAlpha') as THREE.BufferAttribute;
      const on = clamp(wsP * 3);
      la.setX(0, 0.6 + 0.4 * on);
      la.needsUpdate = true;
      lampLight.intensity = 3 + 7 * on;
      beam.material.opacity = 0.03 + 0.045 * on;
    }

    // More: pages drift and turn.
    const nearMore = camera.position.distanceTo(M) < 90;
    driftPages.visible = nearMore;
    if (nearMore) {
      for (let i = 0; i < DRIFT; i++) {
        const d = drift[i];
        q.setFromEuler(new THREE.Euler(d.r.x + time * d.spin, d.r.y + time * d.spin * 0.7, d.r.z));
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
      // It starts small in the middle of the frame, already recognisably the same sheet with
      // its path and dot, turns square to the screen, and grows until it covers it.
      const t = easeInOut(retP);
      const near = 1 - Math.pow(1 - t, 2.2);
      returnSheet.position.set(0, lerp(0.9, 0, t), lerp(-64, -D, near));
      returnSheet.rotation.set(lerp(-0.62, 0, t), lerp(0.34, 0, t), lerp(0.22, 0, t));
      returnSheet.material.color.setScalar(lerp(0.72, 1, smooth(t)));
    }

    stars.rotation.y = time * 0.004;
    renderer.render(scene, camera);
    return true;
  }

  /** Paper or dusk under the masthead at this scroll position. */
  function ground(y: number): 'paper' | 'dusk' {
    if (!L) return 'paper';
    if (y < L.breakTop) return 'paper';
    const fold = clamp((y - L.breakTop) / Math.max(1, (L.breakH - L.vh) * 0.75));
    if (y < L.breakTop + L.breakH) return fold > 0.06 ? 'dusk' : 'paper';
    const retP = clamp((y - L.returnTop) / Math.max(1, L.returnH - L.vh));
    if (y >= L.returnTop) return retP > 0.97 ? 'paper' : 'dusk';
    return 'dusk';
  }

  function warm() {
    renderer.compile(scene, camera);
  }

  function invalidate() {
    dirty = true;
  }

  return { frame, setLayout, ground, warm, invalidate, renderer };
}

export type World = ReturnType<typeof createWorld>;
