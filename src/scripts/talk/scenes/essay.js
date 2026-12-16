/**
 * 06 · The essay: LeCun, C.S. Lewis, and the limits of language. This part of the page is
 * the seed of Andrew's Limits of Language talk, so it borrows that deck's pictures.
 *
 * Beat 0: two roads to one idea. A blue path and an amber path draw themselves through a
 *   starfield and meet in a flare: LeCun and Browning's essay, and a lightning talk at
 *   Splunk, both in 2022.
 * Beat 1: compression. The flare blooms into a small voxel world, and the world is flattened
 *   into a thin strip of text; most of it is lost on the way.
 * Beat 2: the 2012 argument. Chat bubbles stream out of the dark below the quote, then calm
 *   as the line lands. The bubbles carry no words: they stand for an argument, not this one.
 * Beat 3: the words come apart into drifting letters.
 * Beat 4: the letters settle into a column of text, ragged on the right: a newsletter, the
 *   mess made sense of.
 */
import { THREE, E, V3, U, ADD, col, clamp, lerp, rng } from '../core.js';
import { makeSky, makeStars, glowTube, glowSprite, glyphField, glyphAtlas, cam, canvasTex, smat, noise2, fbm2 } from '../lib.js';
import { view } from '../engine.js';
import { aimAt } from './essay-kit.js';

// Camera stations, one per beat: distance, elevation and azimuth around the subject, and
// where on screen the subject sits (clear of that beat's words).
const WIDE = [
  { d: 34, el: 0.05, az: 0, nx: 0.36, ny: 0.24 },
  { d: 22, el: 0.5, az: 0.22, nx: 0.34, ny: 0.2 },
  { d: 26, el: 0.08, az: 0, nx: 0.42, ny: -0.38 },
  { d: 25, el: 0.1, az: -0.08, nx: 0.34, ny: 0.22 },
  { d: 31, el: 0.42, az: 0.12, nx: 0.36, ny: 0.24 },
];
const TALL = [
  { d: 52, el: 0.05, az: 0, nx: 0, ny: 0.38 },
  { d: 34, el: 0.5, az: 0.22, nx: 0, ny: 0.36 },
  { d: 40, el: 0.08, az: 0, nx: 0, ny: -0.4 },
  { d: 38, el: 0.1, az: -0.08, nx: 0, ny: 0.36 },
  { d: 46, el: 0.42, az: 0.12, nx: 0, ny: 0.38 },
];

/** Pseudo-words: letters in word-sized groups, so the strip reads as text without saying anything. */
function lettersLike(n, r) {
  const a = 'etaoinshrdlucmfwypvbgkqjxz', out = [];
  while (out.length < n) { const len = 2 + Math.floor(r() * 7); for (let i = 0; i < len && out.length < n; i++) out.push(a[Math.floor(Math.pow(r(), 1.6) * a.length)]); if (out.length < n) out.push(' '); }
  return out.join('');
}

export default {
  id: 'essay', title: 'The essay',
  look: { bg: '#020306', tone: 1, exp: 1, bloom: [0.72, 0.55, 0.62], grain: 0.03, vig: 0.4 },
  music: 'word', enterWith: 'dip', enterDur: 1.5, day: 'ink',
  beats: [
    { dur: 5 },
    { dur: 5.5, sfx: 'tick', sfxo: {} },
    { dur: 4.5, sfx: 'type', sfxo: { dur: 2.6, n: 26 } },
    { dur: 4 },
    { dur: 4.5, sfx: 'bell', sfxo: { n: 76 } },
  ],
  create(ctx) {
    const low = view.tier === 'low';
    const scene = new THREE.Scene();
    const camera = cam(40, V3(0, 2, 34), V3(0, 0, 0), 0.1, 3000);
    scene.add(camera);
    const sky = makeSky({ top: '#020309', mid: '#070c1c', bot: '#020306', sun: V3(0.2, 0.08, -1), sunCol: '#121d42', glow: 2.2, sunSize: 0 });
    const stars = makeStars(low ? 2600 : 5200, { r: 800, seed: 4, band: V3(0.3, 1, 0.2), bandAmt: 0.5 });
    scene.add(sky, stars);

    // ---- beat 0: two paths, one meeting point ----
    // Both start out of frame, well beyond the lens, so neither swells as it passes the camera.
    const cL = new THREE.CatmullRomCurve3([V3(-48, 11, 12), V3(-30, 8, 8), V3(-15, 4.4, 4), V3(-5.5, 1.6, 1.4), V3(0, 0, 0)]);
    const cR = new THREE.CatmullRomCurve3([V3(46, -10, 14), V3(27, -6.5, 9), V3(13, -2.8, 4), V3(4.5, -0.6, 1.2), V3(0, 0, 0)]);
    const tL = glowTube(cL, { color: '#5f9bff', r: 0.22, seg: low ? 160 : 300 }), tR = glowTube(cR, { color: '#ffaa3c', r: 0.22, seg: low ? 160 : 300 });
    scene.add(tL, tR);
    const flare = glowSprite('#ffffff', 1), halo = glowSprite('#ffe2b8', 1);
    scene.add(halo, flare);
    const sparks = [...Array(low ? 12 : 24)].map((_, i, a) => { const sp = glowSprite(i < a.length / 2 ? '#a8c8ff' : '#ffd29a', 0.8); scene.add(sp); return sp; });
    const tagL = ctx.tag('2022 · LeCun and Browning', 'tag--l'), tagR = ctx.tag('2022 · A lightning talk at Splunk', 'tag--r');
    tagL.el.style.color = '#9fc0ff'; tagR.el.style.color = '#ffc36b';
    const atL = V3(), atR = V3();

    // ---- beat 1: a small world, compressed into a line of text ----
    const G = low ? 16 : 22, N = G * G, pitch = 0.42, r = rng(17), nz = noise2(4), R = ((G * pitch) / 2) * 1.04;
    const lights = [new THREE.HemisphereLight('#bcd4ff', '#2a2218', 1.1), new THREE.DirectionalLight('#ffe0b8', 2.4)];
    lights[1].position.set(8, 14, 6);
    scene.add(...lights);
    const voxM = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, transparent: true });
    const vox = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), voxM, N);
    vox.frustumCulled = false;
    scene.add(vox);
    const A = [], ca = [], stag = new Float32Array(N), KEEP = 128, COLS = 64;
    for (let i = 0; i < N; i++) {
      const gx = i % G, gz = Math.floor(i / G), x = (gx - G / 2 + 0.5) * pitch, z = (gz - G / 2 + 0.5) * pitch, dd = Math.hypot(x, z), n = fbm2(nz, x * 0.17, z * 0.17);
      const land = n * 0.9 + (1 - dd / R) * 0.75 > 0.38;
      let h = 0.08, c = '#1f5d8c';
      if (!land) c = r() < 0.5 ? '#1f5d8c' : '#2a6fa6';
      else if (n * 0.9 + (1 - dd / R) * 0.75 < 0.45) { h = 0.14; c = '#d8c48c'; }
      else if (dd < R * 0.5 && r() < 0.78) { h = 0.5 + r() * 3.2 * (1 - dd / (R * 0.56)); c = ['#ebe6db', '#c7d1df', '#f2c47c', '#9aa6b8'][(r() * 4) | 0]; }
      else if (r() < 0.2) { h = 0.6 + r() * 0.55; c = '#2f6b2a'; } else { h = 0.17; c = r() < 0.5 ? '#4f8f3c' : '#5fa046'; }
      A.push([x, h / 2, z, pitch * 0.92, Math.max(0.05, h), pitch * 0.92]);
      ca.push(col(c)); stag[i] = dd / (R * 1.2);
    }
    // Where each block goes when the world is flattened: the first KEEP (front to back, left to
    // right) become the bars of two lines of text; the rest are lost, sinking as they shrink.
    const order = [...Array(N).keys()].sort((a, b) => A[a][2] - A[b][2] || A[a][0] - A[b][0]);
    const S = new Array(N), lost = new Uint8Array(N);
    order.forEach((i, k) => {
      if (k < KEEP) { const c = k % COLS, row = Math.floor(k / COLS); S[i] = [(c - (COLS - 1) / 2) * 0.17, 0.18 - row * 0.36, 0, 0.12, 0.2, 0.05]; }
      else { lost[i] = 1; const o = A[i]; S[i] = [o[0] * 1.6, -2.5 - r() * 2, o[2] * 1.6, 0.001, 0.001, 0.001]; }
    });
    const plain = col('#d9dce4'), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), P = V3(), SC = V3(), cc = new THREE.Color();
    const tmp = [0, 0, 0, 0, 0, 0];
    let lastVox = '';

    // ---- letters: the strip of text (beat 1), then drifting (beat 3), then settled (beat 4) ----
    const NL = low ? 420 : 760, rl = rng(31), stripText = lettersLike(KEEP, rl);
    const letters = glyphField(NL, {
      seed: 9, size: 0.22, text: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', seq: false,
      base: (i) => (i < KEEP ? [(i % COLS - (COLS - 1) / 2) * 0.17, 0.18 - Math.floor(i / COLS) * 0.36, 0.02] : [999, 0, 0]),
      color: (i, rr) => { const t = rr(); return t < 0.16 ? [1, 0.74, 0.38] : t < 0.3 ? [0.62, 0.76, 1] : [1, 0.96, 0.9]; },
      uniforms: { uExp: U(0) }, decl: 'uniform float uExp;',
      pos: `float isS=step(b.x,500.);
        vec3 rn=vec3(h12(vec2(s*91.7,3.1)),h12(vec2(s*47.3,7.9)),h12(vec2(s*13.1,1.7)))-.5;
        vec3 D0=vec3(rn.x*12.,rn.y*.7,rn.z*.7);
        vec3 D1=rn*vec3(17.,9.,10.);
        vec3 D=mix(D0,D1,uExp)+vec3(sin(uT*.19+s*40.),cos(uT*.15+s*33.),sin(uT*.11+s*21.))*.55*uExp;
        float id=float(gl_InstanceID);float cl=mod(id,52.),rw=floor(id/52.);
        float ln=52.-floor(h12(vec2(rw,3.7))*11.);
        float placed=step(cl,ln-1.)*step(mod(rw,6.),4.5)*step(rw,13.5);
        vec3 Rv=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Uv=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        vec3 Z=Rv*((cl-25.5)*.235)+Uv*((6.5-rw)*.5);
        vec3 L=mix(D,Z,uP3);
        p=isS>.5?mix(b,L,uP2):L;
        sz=uSize*(.75+s*.6)*mix(1.,1.08,uP3);
        a=uA*clamp(isS*uP+uP2*(.3+.7*h12(vec2(s*5.1,8.8))),0.,1.)*mix(1.,placed,smoothstep(.2,.9,uP3));`,
    });
    // The strip's letters are fixed pseudo-words with spaces, not random: set their atlas cells.
    {
      const At = glyphAtlas(), cells = letters.geometry.getAttribute('iCell');
      for (let i = 0; i < KEEP; i++) cells.setX(i, At.map[stripText[i]] ?? At.map[' ']);
      cells.needsUpdate = true;
    }
    scene.add(letters);

    // ---- beat 2: the chat storm, in camera space so it streams at the viewer ----
    const bubbles = canvasTex(1024, 1024, (g) => {
      g.clearRect(0, 0, 1024, 1024);
      const rb = rng(5);
      for (let i = 0; i < 32; i++) {
        const cx = (i % 4) * 256, cy = Math.floor(i / 4) * 128, who = i % 2, typing = i >= 28;
        const two = !typing && rb() < 0.38, w = typing ? 112 : 130 + rb() * 112, h = two ? 98 : 66;
        const x = who ? cx + 256 - w - 8 : cx + 8, y = cy + (128 - h) / 2;
        g.fillStyle = who ? '#0a84ff' : '#3b3e46';
        g.beginPath(); g.roundRect(x, y, w, h, 32); g.fill();
        g.fillStyle = who ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.4)';
        if (typing) { for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + 34 + k * 22, y + h / 2, 7, 0, Math.PI * 2); g.fill(); } continue; }
        const lines = two ? 2 : 1;
        for (let l = 0; l < lines; l++) { const bw = (w - 52) * (l === lines - 1 ? 0.45 + rb() * 0.5 : 0.95); g.beginPath(); g.roundRect(x + 26, y + (two ? 26 + l * 30 : h / 2 - 7), bw, 14, 7); g.fill(); }
      }
    });
    const NB = low ? 120 : 200, sg = new THREE.InstancedBufferGeometry(), pq = new THREE.PlaneGeometry(1, 1);
    sg.index = pq.index; sg.setAttribute('position', pq.attributes.position);
    const rs = rng(8), sd = new Float32Array(NB * 3), cell = new Float32Array(NB);
    for (let i = 0; i < NB; i++) { sd.set([rs(), rs(), rs()], i * 3); cell[i] = Math.floor(rs() * 32); }
    sg.setAttribute('iS', new THREE.InstancedBufferAttribute(sd, 3)); sg.setAttribute('iCell', new THREE.InstancedBufferAttribute(cell, 1));
    sg.instanceCount = NB;
    const su = { map: U(bubbles), uOff: U(0), uA: U(0), uT: U(0), uCalm: U(0), uC: U(new THREE.Vector2(0.3, -0.3)), uTan: U(new THREE.Vector2(0.6, 0.36)), uMask: U(new THREE.Vector4(9, 9, 9, 9)) };
    // Each bubble streams toward the viewer around an axis aimed below and to the right of the
    // quote; inside the quote's box (plus a margin) bubbles all but vanish. As the line lands,
    // most bubbles fade out for good (uCalm) and the rest slow down.
    const storm = new THREE.Mesh(sg, smat({
      uniforms: su, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: `attribute vec3 iS;attribute float iCell;uniform float uOff,uA,uT,uCalm;uniform vec2 uC,uTan;uniform vec4 uMask;varying vec2 vUv;varying float vA;
void main(){float ang=iS.x*6.2832+uT*.1*(iS.y-.5);float rad=1.6+iS.y*5.5;float z=mod(iS.z*150.+uOff,150.)-156.;
 vec3 p=vec3(cos(ang)*rad*1.5,sin(ang)*rad*.72,z);p.xy+=uC*uTan*(-z);
 vec4 mv=modelViewMatrix*vec4(p,1.);mv.xy+=position.xy*vec2(3.4,1.7);gl_Position=projectionMatrix*mv;
 float cx=mod(iCell,4.),cy=floor(iCell/4.);vUv=vec2((cx+position.x+.5)/4.,1.-(cy+.5-position.y)/8.);
 vA=uA*smoothstep(-156.,-118.,z)*smoothstep(-8.,-20.,z);
 float th=1.-uCalm*.7;vA*=1.-smoothstep(th-.06,th+.06,fract(iS.y*13.7+iS.z*5.1));
 vec2 nd=gl_Position.xy/gl_Position.w;
 float m=smoothstep(uMask.x-.3,uMask.x,nd.x)*smoothstep(uMask.z+.3,uMask.z,nd.x)*smoothstep(uMask.y-.25,uMask.y,nd.y)*smoothstep(uMask.w+.25,uMask.w,nd.y);vA*=1.-.98*m;}`,
      fragmentShader: 'uniform sampler2D map;varying vec2 vUv;varying float vA;void main(){vec4 c=texture2D(map,vUv);gl_FragColor=vec4(c.rgb,c.a*vA);}',
    }));
    storm.frustumCulled = false; storm.renderOrder = 10;
    camera.add(storm);
    const quote = ctx.el.querySelector('.bt[data-b="2"]');
    let maskKey = '';
    const measureMask = () => {
      if (!quote) return;
      const b = quote.getBoundingClientRect();
      if (!b.width) return;
      su.uMask.value.set((b.left / view.w) * 2 - 1, 1 - (b.bottom / view.h) * 2, (b.right / view.w) * 2 - 1, 1 - (b.top / view.h) * 2);
    };

    // ---- the camera ----
    const at = { d: 0, el: 0, az: 0, nx: 0, ny: 0 }, origin = V3(), camP = V3();
    const blend = (s) => {
      const st = view.portrait ? TALL : WIDE;
      Object.assign(at, st[0]);
      for (let i = 1; i < st.length; i++) {
        const w = s.e(i, 0, 0.7, E.io3);
        if (w <= 0) continue;
        const t = st[i];
        at.d = lerp(at.d, t.d, w); at.el = lerp(at.el, t.el, w); at.az = lerp(at.az, t.az, w); at.nx = lerp(at.nx, t.nx, w); at.ny = lerp(at.ny, t.ny, w);
      }
    };

    return {
      scene, camera,
      resize() { maskKey = ''; },
      // In day the grade inverts the picture: the blue path prints tan and the amber one blue,
      // so each label takes its path's printed ink.
      setDay(on) { tagL.el.style.color = on ? '#8a5a1c' : '#9fc0ff'; tagR.el.style.color = on ? '#2c55d6' : '#ffc36b'; },
      update(s) {
        // Paths and their meeting.
        const pl = s.k(0, 0.3, 2.5, E.io3), pr = s.k(0, 1.2, 3.4, E.io3), meet = s.k(0, 3.2, 3.9, E.out3);
        const b1 = s.e(1), w0 = 1 - s.e(1, 0, 0.25);
        tL.u.uP.value = pl; tR.u.uP.value = pr; tL.u.uA.value = tR.u.uA.value = w0;
        const grow = s.e(1, 0.04, 0.34), comp = s.e(1, 0.42, 0.86), stripIn = s.e(1, 0.7, 1) * (1 - s.e(2, 0, 0.35));
        const pulse = 1 + 0.08 * Math.sin(s.t * 3);
        const fl = meet * (1 - grow);
        flare.scale.setScalar((0.4 + fl * 3) * pulse); flare.material.opacity = Math.max(pl, pr) > 0.98 ? 0.35 + fl * 0.65 : 0.25 * w0;
        halo.scale.setScalar(fl * 15 + 0.01); halo.material.opacity = fl * 0.3;
        sparks.forEach((sp, i) => {
          const left = i < sparks.length / 2, Pp = left ? pl : pr, u = ((s.t * 0.09 + (i % (sparks.length / 2)) / (sparks.length / 2)) % 1) * Pp;
          (left ? cL : cR).getPointAt(u, sp.position); sp.material.opacity = Pp > 0.02 ? 0.9 * w0 : 0;
        });
        // Tags ride the paths, out where the words are not.
        cL.getPointAt(view.portrait ? 0.86 : 0.74, atL); cR.getPointAt(view.portrait ? 0.9 : 0.86, atR);
        const qL = ctx.toScreen(atL, camera), qR = ctx.toScreen(atR, camera);
        // Keep both labels inside the window, below the masthead.
        const wL = tagL.el.offsetWidth || 220, wR = tagR.el.offsetWidth || 260;
        tagL.set(clamp(qL.x + 10, 16, view.w - wL - 16), Math.max(72, qL.y - 26)).alpha(s.k(0, 1.5, 2.2) * w0);
        tagR.set(clamp(qR.x - 6, wR + 16, view.w - 16), Math.max(72, qR.y + 30)).alpha(s.k(0, 2.6, 3.3) * w0);

        // The world: grows out of the flare, then flattens into two lines; most of it is lost.
        const barsA = 1 - s.e(1, 0.78, 1);
        const key = grow.toFixed(3) + comp.toFixed(3) + barsA.toFixed(3);
        vox.visible = b1 > 0.001 && barsA > 0.001;
        if (vox.visible && key !== lastVox) {
          lastVox = key;
          for (let i = 0; i < N; i++) {
            const st = stag[i], g = E.out3(clamp(grow * 1.7 - st * 0.7)), c = E.io3(clamp(comp * 1.6 - (lost[i] ? st * 0.3 : st * 0.6)));
            const a = A[i], b = S[i];
            for (let j = 0; j < 6; j++) tmp[j] = a[j] + (b[j] - a[j]) * c;
            // Growing, a block rises from the ground (its base stays put); compressing, it flies to its slot.
            const hgt = c > 0 ? tmp[4] : tmp[4] * g;
            P.set(tmp[0], c > 0 ? tmp[1] : tmp[1] * g, tmp[2]); SC.set(tmp[3] * (0.4 + 0.6 * g), Math.max(0.001, hgt), tmp[5] * (0.4 + 0.6 * g));
            m4.compose(P, q, SC); vox.setMatrixAt(i, m4);
            cc.copy(ca[i]).lerp(plain, c); vox.setColorAt(i, cc);
          }
          vox.instanceMatrix.needsUpdate = true; vox.instanceColor.needsUpdate = true;
        }
        voxM.opacity = barsA;
        // A slow turn while the world stands; it unwinds as the world is flattened to face us.
        vox.rotation.y = (1 - comp) * (1 - comp) * (0.35 + Math.min(s.since[1], 12) * 0.07);

        // The storm: in fast, then calm as the line lands.
        const stormIn = s.e(2, 0, 0.2) * (1 - Math.max(s.e(3, 0, 0.22), s.k(3, 0, 0.35))), calm = s.k(2, 1.6, 4.2);
        su.uT.value = s.t; su.uCalm.value = calm;
        su.uOff.value += (3 + 40 * stormIn * (1 - 0.88 * calm)) * s.dt;
        su.uA.value = stormIn * 0.9 * (1 - 0.35 * calm);
        storm.visible = su.uA.value > 0.002;
        if (storm.visible) {
          const k = view.w + 'x' + view.h + ':' + s.beat;
          if (k !== maskKey) { maskKey = k; measureMask(); }
          const st = view.portrait ? TALL[2] : WIDE[2], tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          su.uC.value.set(st.nx, st.ny); su.uTan.value.set(tv * camera.aspect, tv);
        }

        // Letters: the strip; then the words come apart; then they settle into a column of text.
        const lettersIn = s.e(3, 0, 0.45);
        letters.u.uP.value = stripIn;
        letters.u.uP2.value = lettersIn;
        letters.u.uExp.value = s.e(3, 0.1, 1, E.io3);
        letters.u.uP3.value = s.e(4, 0, 1, E.io3);
        letters.visible = stripIn > 0.001 || lettersIn > 0.001;

        // Camera. While the world flattens, it levels out and comes in to face the line of text.
        blend(s);
        const face = comp * (1 - s.e(2, 0, 0.7));
        at.el = lerp(at.el, 0.06, face); at.az = lerp(at.az, 0, face); at.d -= face * (view.portrait ? 5 : 4);
        const az = at.az + Math.sin(s.t * 0.07) * 0.03, el = at.el + Math.sin(s.t * 0.05) * 0.015;
        camP.set(Math.sin(az) * Math.cos(el) * at.d, Math.sin(el) * at.d, Math.cos(az) * Math.cos(el) * at.d);
        aimAt(camera, camP, origin, at.nx, at.ny);
        sky.follow(camera);
        if (s.crossT(0, 3.25)) ctx.sfx('chime', { notes: [79, 83, 86] });
        if (s.crossT(1, 2.4)) ctx.sfx('whoosh', { dur: 1.4 });
      },
    };
  },
};
