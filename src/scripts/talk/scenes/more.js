/**
 * 09 · Other things I've made. A slide carousel turning in the dark: one plain slide for
 * each card on the page (fourteen, from story.md), each drawn like a deck's default
 * thumbnail, a title bar and three bullet lines. Point at a card and its slide lights up in
 * selection blue; the cards scroll past in front.
 */
import { THREE, V3, U, E, ADD, GU } from '../core.js';
import { makeSky, makeStars, gridFloor, canvasTex, cam, aim, smat, PLANE_V } from '../lib.js';
import { view } from '../engine.js';

/** One thumbnail drawn white on black, for additive light: an outline, a title bar, bullets. */
function thumbTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff'; g.fillRect(44, 48, w * 0.56, 26);
    for (let i = 0; i < 3; i++) { g.fillRect(60, 122 + i * 50, 12, 12); g.fillRect(90, 122 + i * 50, w * (0.62 - i * 0.12), 12); }
    g.fillRect(w - 62, h - 46, 22, 12);
  });
}

export default {
  id: 'more', title: 'Other things I have made',
  look: { bg: '#03050c', bloom: [0.62, 0.5, 0.74], grain: 0.03, vig: 0.4 },
  music: 'shed', enterWith: 'fade', enterDur: 1.1, day: 'ink',
  beats: [{ dur: 3, sfx: 'chime', sfxo: { notes: [74, 79, 83] } }, { dur: 2 }],
  create(ctx) {
    const scene = new THREE.Scene();
    const low = view.tier === 'low';
    const cards = [...ctx.el.querySelectorAll('.card')];
    const n = Math.max(1, cards.length);
    const sky = makeSky({ top: '#03060f', mid: '#0d1430', bot: '#020308', sun: V3(0, 0.1, -1), sunCol: '#26386e', glow: 2.6, sunSize: 0 });
    const stars = makeStars(low ? 1500 : 3000, { r: 800, seed: 17, size: 0.8 });
    stars.u.uA.value = 0.55;
    const grid = gridFloor({ color: '#46609e', a: 0.32, step: 5, size: 900, fade: 160 });
    grid.position.y = -9;
    scene.add(sky, stars, grid);

    // The carousel: n slides on a ring, as instanced quads sharing one thumbnail.
    const tex = thumbTex();
    const q = new THREE.PlaneGeometry(6.4, 4), geo = new THREE.InstancedBufferGeometry();
    geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
    const idx = new Float32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
    geo.setAttribute('iI', new THREE.InstancedBufferAttribute(idx, 1));
    geo.instanceCount = n;
    const u = { map: U(tex), uN: U(n), uR: U(12), uSpin: U(0), uHi: U(-1), uHiK: U(0), uA: U(1), uT: GU.uTime, uRise: U(0) };
    const ring = new THREE.Mesh(geo, smat({
      uniforms: u, ...ADD, side: THREE.DoubleSide,
      vertexShader: `attribute float iI;uniform float uN,uR,uSpin,uRise,uT;varying vec2 vUv;varying float vI,vF;
        void main(){vUv=uv;vI=iI;float a=iI/uN*6.28318+uSpin;
          float lift=(1.-uRise)*(6.+fract(iI*.618)*10.);
          vec3 c=vec3(sin(a)*uR,sin(a*2.+uT*.2)*.6-lift,cos(a)*uR);
          vec3 fwd=normalize(vec3(c.x,0.,c.z));vec3 rt=normalize(cross(vec3(0.,1.,0.),fwd));
          vec3 p=c+rt*position.x+vec3(0.,1.,0.)*position.y;
          vF=.35+.65*smoothstep(-uR,uR*.6,c.z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D map;uniform float uHi,uHiK,uA,uRise;varying vec2 vUv;varying float vI,vF;
        void main(){vec3 t=texture2D(map,vUv).rgb;float on=step(abs(vI-uHi),.5)*uHiK;
          vec3 cool=vec3(.7,.78,1.)*.34,sel=vec3(.17,.36,1.)*1.7;
          gl_FragColor=vec4(t*mix(cool,sel,on)*vF*uA*uRise,1.);}`,
    }));
    ring.frustumCulled = false;
    scene.add(ring);

    // Pointing at a card (or tabbing to it) lights its slide.
    let hi = -1, hiK = 0;
    cards.forEach((c, i) => {
      const on = () => { hi = i; }, off = () => { if (hi === i) hi = -1; };
      c.addEventListener('pointerenter', on); c.addEventListener('pointerleave', off);
      c.addEventListener('focusin', on); c.addEventListener('focusout', off);
    });
    const camera = cam(44, V3(0, 6, 40), V3(0, 0, 0));
    const P = V3(), L = V3();
    let spin = 0, shown = -1, lastF = null;
    return {
      scene, camera,
      update(s) {
        const rise = s.e(0, 0, 1, E.out3);
        u.uRise.value = rise;
        // The ring turns slowly, and a little faster while the page scrolls through the cards.
        const df = lastF == null ? 0 : Math.abs(s.f - lastF);
        lastF = s.f;
        spin += s.dt * 0.06 + Math.min(df * 2.2, 0.05);
        // A card in focus turns its slide toward the camera.
        if (hi >= 0) { const want = -(hi / n) * Math.PI * 2; let d = want - spin; d = Math.atan2(Math.sin(d), Math.cos(d)); spin += d * (1 - Math.exp(-s.dt * 3)); }
        u.uSpin.value = spin;
        if (hi >= 0) shown = hi;
        hiK += ((hi >= 0 ? 1 : 0) - hiK) * (1 - Math.exp(-s.dt * 8));
        u.uHi.value = shown; u.uHiK.value = hiK;
        // Header beat: the ring to the right of the heading (above it on a phone); with the
        // cards: centered behind them, farther off and quieter.
        const k = s.e(1, 0, 1, E.io3);
        const side = view.portrait ? 0 : 1;
        u.uA.value = 1 - k * 0.45;
        P.set(-21 * side * (1 - k) + Math.sin(s.t * 0.08) * 1.5, 15 + k * 2, (view.portrait ? 72 : 50) + k * 12);
        L.set(-21 * side * (1 - k), (view.portrait ? -17 : -1) + k * 2, 0);
        aim(camera, P, L); sky.follow(camera);
      },
    };
  },
};
