/**
 * 05 · Splunk. Sixty points of light, six of them nearer and brighter: the writers, and the
 * team (b0). Then everyone's own way of using AI: the lights wander, each on its own path;
 * four rails draw themselves, the council's ground rules, and the lights fall into lanes
 * that run to a ring, the person who reviews every AI draft (b1). Last, all sixty pass
 * through the ring, which flares gold at each one, and settle in rows beyond it. None
 * strays (b2). The 25% stays in the words; the picture does not pretend to measure speed.
 *
 * Counts are read from the section's words (story.md): the writers taught ("60+") and the
 * team ("a team of six writers"). On a tall window the lanes run downward instead of across.
 */
import { THREE, E, V3, U, GU, col, clamp, lerp, range, rng, ADD } from '../core.js';
import { makeSky, makeStars, gridFloor, glowTube, glowSprite, cam, aim, smat } from '../lib.js';
import { view } from '../engine.js';

const WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const RULES = ['Approved tools', 'Data policy', 'Shared prompt library', 'A person reviews every AI draft'];
const C_WRITER = col('#cfe0ff'), C_TEAM = col('#fff0d6'), C_DONE = col('#ffc27a');

/** Where everything stands, for a wide window (lanes run left to right) or a tall one (top to bottom). */
function layout(tall) {
  if (!tall) {
    const G = V3(8.6, 4.7, -7);
    const curves = [0, 1, 2, 3].map((r) => new THREE.CatmullRomCurve3([
      V3(-11.5, 8.6 - r * 1.3, -15 + r * 3.3), V3(-4.5, 7.3 - r * 0.75, -11.6 + r * 1.85), V3(2.8, 5.7 - r * 0.28, -8.6 + r * 0.55), G.clone(),
    ]));
    return {
      G, curves, exit: V3(1, 0.04, -0.22).normalize(), gateRot: new THREE.Euler(0, Math.PI / 2 - 0.22, 0),
      F: { c: V3(13.1, 6.5, -11.5), right: V3(1, 0, -0.22).normalize(), up: V3(0, 1, 0), gap: 0.62 },
      cloud: { c: V3(2.5, 6.6, -9), h: V3(9.5, 3.2, 6) }, team: { c: V3(4.6, 6.4, 3.2), h: V3(3.6, 1.7, 2) },
      tagSide: 'tag--r',
    };
  }
  const G = V3(0, 9.3, -8);
  const curves = [0, 1, 2, 3].map((r) => new THREE.CatmullRomCurve3([
    V3(-5.7 + r * 3.8, 18.2 - (r % 2) * 1.4, -8 + (r % 2 ? -1.5 : 1.5)), V3(-2.9 + r * 1.93, 14.8, -8 + (r % 2 ? -0.7 : 0.7)), V3(-0.6 + r * 0.4, 11.7, -8), G.clone(),
  ]));
  return {
    G, curves, exit: V3(0, -1, 0), gateRot: new THREE.Euler(Math.PI / 2, 0, 0),
    F: { c: V3(4.5, 9.7, -8), right: V3(1, 0, 0), up: V3(0, 1, 0), gap: 0.42 },
    cloud: { c: V3(0, 13.8, -10), h: V3(5.2, 3.8, 5) }, team: { c: V3(0.4, 12.2, -1.5), h: V3(2.4, 1.4, 1.2) },
    tagSide: 'tag--l',
  };
}

export default {
  id: 'splunk', title: 'Splunk',
  look: { bg: '#020306', tone: 1, exp: 1, bloom: [0.62, 0.55, 0.68], grain: 0.03, vig: 0.42 },
  music: 'tense', enterWith: 'dissolve', enterDur: 1.4, day: 'ink',
  beats: [
    { dur: 3 },
    { dur: 5.5, sfx: 'glitch' },
    { dur: 5, music: 'bloom', sfx: 'count', sfxo: { n: 30, dur: 3.4 } },
  ],
  create(ctx) {
    // How many lights: the writers taught and the team, from the section's own words.
    const text = ctx.el.textContent || '';
    const dd = [...ctx.el.querySelectorAll('.nums div')].find((d) => /writers/i.test(d.textContent));
    const N = dd ? parseInt(dd.querySelector('dd').textContent, 10) || 60 : 60;
    const tm = /team of (\w+) writers/i.exec(text);
    const TEAM = tm ? WORDS[tm[1].toLowerCase()] || +tm[1] || 6 : 6;
    const low = view.tier === 'low';

    const scene = new THREE.Scene();
    const sky = makeSky({ top: '#03050c', mid: '#0b1124', bot: '#020306', sun: V3(0.3, 0.08, -1), sunCol: '#141c3c', glow: 4, sunSize: 1e-7, stars: 0.25 });
    const stars = makeStars(low ? 500 : 1100, { r: 800, seed: 9, upper: true, size: 0.7 });
    stars.u.uA.value = 0.4;
    const floor = gridFloor({ color: '#4f6fae', a: 0.2, step: 2, size: 320, fade: 55 });
    scene.add(sky, stars, floor);

    // Both layouts are built once; the window's shape picks one every frame.
    const L = [layout(false), layout(true)];
    const rails = L.map((lay) => lay.curves.map((c) => { const t = glowTube(c, { color: '#8fb8ff', r: 0.05, i: 1.05, seg: 220 }); t.u.uP.value = 0; scene.add(t); return t; }));
    const ringM = new THREE.MeshBasicMaterial({ color: C_DONE.clone(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const rings = L.map((lay) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.055, 12, 140), ringM); m.position.copy(lay.G); m.rotation.copy(lay.gateRot); scene.add(m); return m; });
    const flare = glowSprite('#ffc27a', 1); scene.add(flare);

    // ---- the lights ----
    const r = rng(23);
    const home = [L[0], L[1]].map((lay) => Array.from({ length: N }, (_, i) => {
      const box = i < TEAM ? lay.team : lay.cloud;
      return V3(box.c.x + (r() * 2 - 1) * box.h.x, box.c.y + (r() * 2 - 1) * box.h.y, box.c.z + (r() * 2 - 1) * box.h.z);
    }));
    // Each light wanders its own way: its own speeds, phases, and how jagged its path is.
    const wand = Array.from({ length: N }, () => ({ f: [0.25 + r() * 0.7, 0.2 + r() * 0.8, 0.3 + r() * 0.6], ph: [r() * 6.28, r() * 6.28, r() * 6.28], a: [0.6 + r() * 1.4, 0.4 + r() * 1.1, 0.6 + r() * 1.4], zig: r() < 0.35 }));
    // Lanes: light i rides rail i % 4. Front of each lane first, so the team leads.
    const lane = Array.from({ length: N }, (_, i) => ({ rail: i % 4, u: 0.8 - Math.floor(i / 4) * (0.74 / Math.ceil(N / 4)) }));
    // Order through the ring: front of the lanes first.
    const order = [...Array(N).keys()].sort((a, b) => lane[b].u - lane[a].u || a - b);
    const rank = new Int16Array(N); order.forEach((i, k) => { rank[i] = k; });
    const passT = (i) => 0.45 + rank[i] * (3.4 / N);

    const pos = new Float32Array(N * 3), colA = new Float32Array(N * 3), size = new Float32Array(N);
    for (let i = 0; i < N; i++) size[i] = i < TEAM ? 2.1 : 1;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(colA, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const pts = new THREE.Points(g, smat({
      uniforms: { uPR: GU.uPR, uS: U(400) }, ...ADD,
      vertexShader: `attribute float aSize;attribute vec3 aCol;uniform float uPR,uS;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uPR*uS/max(1.,-mv.z);vC=aCol;}`,
      fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float core=smoothstep(.13,.02,d);float halo=smoothstep(.5,.0,d);halo*=halo;float a=max(core,halo*.55);gl_FragColor=vec4(vC*(halo*.5+core*1.1),a);}`,
    }));
    pts.frustumCulled = false; scene.add(pts);
    const halos = Array.from({ length: TEAM }, () => { const h = glowSprite('#ffe2b8', 2.2); scene.add(h); return h; });

    const tags = RULES.map(() => ctx.tag('', 'tag--chip'));
    RULES.forEach((t, k) => tags[k].text(t));

    // ---- camera poses: [b0, b1, b2] per layout ----
    const POSES = [
      [[V3(-3, 7.6, 21), V3(2.6, 6.3, -6)], [V3(-3.6, 8.6, 18.5), V3(-0.2, 6.0, -7.5)], [V3(-0.8, 8.2, 16.5), V3(3.6, 6.2, -8)]],
      [[V3(0, 11.5, 19), V3(0, 9.6, -8)], [V3(0, 12, 21.5), V3(0, 8.8, -8)], [V3(0.8, 11.6, 19.5), V3(1.4, 9.0, -8)]],
    ];
    const camera = cam(40, POSES[0][0][0], POSES[0][0][1], 0.1, 5000);
    const cp = V3(), cl = V3(), p = V3(), q = V3(), slotP = V3(), mid = V3();
    let pulse = 0, tagTall = null;

    return {
      scene, camera,
      // Day inverts this scene to ink on paper; soft halos would invert to smudges, so they rest.
      setDay(on) { for (const h of halos) h.visible = !on; flare.visible = !on; },
      update(s) {
        const k = view.portrait ? 1 : 0, lay = L[k], PS = POSES[k];
        rails[1 - k].forEach((t) => { t.visible = false; }); rings[1 - k].visible = false;
        rails[k].forEach((t) => { t.visible = true; }); rings[k].visible = true;

        cp.copy(PS[0][0]); cl.copy(PS[0][1]);
        for (let i = 1; i < 3; i++) { const w = s.e(i, 0, 1, E.io3); cp.lerp(PS[i][0], w); cl.lerp(PS[i][1], w); }
        cp.x += Math.sin(s.t * 0.07) * 0.6; cp.y += Math.sin(s.t * 0.1) * 0.25;
        aim(camera, cp, cl); sky.follow(camera);

        // b1: the rails draw themselves, one after another, and the ring appears.
        const t1 = s.beat >= 1 ? s.since[1] : 0, t2 = s.beat >= 2 ? s.since[2] : 0;
        for (let j = 0; j < 4; j++) rails[k][j].u.uP.value = s.k(1, 1.3 + j * 0.28, 2.9 + j * 0.28, E.io3);
        const ringA = s.k(1, 2.6, 3.6);
        // b2: each pass through the ring makes it flare.
        if (s.beat >= 2 && s.dt > 0) for (let i = 0; i < N; i++) { const T = passT(i); if (t2 - s.dt < T && t2 >= T) pulse += 1; }
        pulse *= Math.exp(-s.dt * 7);
        if (s.beat < 2) pulse = 0;
        ringM.opacity = ringA * (0.32 + 0.12 * Math.sin(s.t * 1.6)) + Math.min(1, pulse * 0.45);
        flare.position.copy(lay.G);
        flare.scale.setScalar(1.4 + Math.min(5, pulse * 2.2));
        flare.material.opacity = Math.min(1, pulse * 0.5) * ringA;

        // The lights.
        const chaos = 0.55 + 1.5 * s.k(1, 0, 0.6) * (1 - s.k(1, 2.4, 4.4));
        let h = 0;
        for (let i = 0; i < N; i++) {
          const w = wand[i], hm = home[k][i];
          // Its own way: three sines, some of them jagged.
          const sx = Math.sin(s.t * w.f[0] * (1 + chaos * 0.5) + w.ph[0]), sy = Math.sin(s.t * w.f[1] * (1 + chaos * 0.5) + w.ph[1]), sz = Math.cos(s.t * w.f[2] * (1 + chaos * 0.5) + w.ph[2]);
          p.set(hm.x + (w.zig ? Math.abs(sx) * 2 - 1 : sx) * w.a[0] * chaos, hm.y + sy * w.a[1] * chaos * 0.7, hm.z + sz * w.a[2] * chaos);
          // Into its lane, then (b2) along it, through the ring, and into the rows.
          const ln = lane[i], crv = lay.curves[ln.rail];
          const into = s.k(1, 2.4 + rank[i] * 0.012, 4.2 + rank[i] * 0.012, E.io3);
          let u = ln.u + Math.sin(s.t * 0.9 + i) * 0.006;
          const T = passT(i), start = Math.max(0, T - (1 - ln.u) * 2.6);
          if (s.beat >= 2) u = lerp(ln.u, 1, E.in2(range(t2, start, T)));
          crv.getPointAt(clamp(u, 0, 1), q);
          p.lerp(q, into);
          let done = 0;
          if (s.beat >= 2 && t2 > T) {
            done = E.out3(range(t2, T, T + 0.95));
            const sl = rank[i], c = sl % 10, rw = Math.floor(sl / 10), F = lay.F;
            slotP.copy(F.c).addScaledVector(F.right, (c - 4.5) * F.gap).addScaledVector(F.up, (2.5 - rw) * F.gap);
            mid.copy(lay.G).addScaledVector(lay.exit, 1.4);
            // A short curve: out of the ring along its axis, then over to the light's place in the rows.
            const a = done, b = 1 - a;
            p.set(b * b * lay.G.x + 2 * a * b * mid.x + a * a * slotP.x, b * b * lay.G.y + 2 * a * b * mid.y + a * a * slotP.y, b * b * lay.G.z + 2 * a * b * mid.z + a * a * slotP.z);
            p.y += Math.sin(s.t * 1.3 + i) * 0.03 * a;
          }
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          const base = i < TEAM ? C_TEAM : C_WRITER, br = i < TEAM ? 1.25 : 0.95;
          const gold = s.beat >= 2 ? done : 0;
          colA[i * 3] = lerp(base.r, C_DONE.r, gold) * br; colA[i * 3 + 1] = lerp(base.g, C_DONE.g, gold) * br; colA[i * 3 + 2] = lerp(base.b, C_DONE.b, gold) * br;
          if (i < TEAM) { halos[h].position.copy(p); halos[h].material.color.setRGB(colA[i * 3], colA[i * 3 + 1], colA[i * 3 + 2]).multiplyScalar(0.5); halos[h].scale.setScalar(view.portrait ? 1.6 : 2.2); h++; }
        }
        g.attributes.position.needsUpdate = true; g.attributes.aCol.needsUpdate = true;

        // The rules, named at the start of each rail as it draws.
        const tagFade = 1 - s.e(2, 0.1, 0.6);
        for (let j = 0; j < 4; j++) {
          const a = s.k(1, 1.5 + j * 0.28, 2.1 + j * 0.28) * tagFade;
          // The name sits just above where its rail begins, reading along it.
          const st = ctx.toScreen(lay.curves[j].getPointAt(0, q), camera);
          const tg = tags[j];
          if (tagTall !== view.portrait && j === 0) {
            tagTall = view.portrait;
            for (const t of tags) { t.el.classList.toggle('tag--l', !tagTall); Object.assign(t.el.style, tagTall ? { whiteSpace: 'normal', maxWidth: '86px', textAlign: 'center' } : { whiteSpace: '', maxWidth: '', textAlign: '' }); }
          }
          // On a tall window the starts are close together, so the names alternate high and low.
          if (tagTall) tg.set(st.x, st.y - (j % 2 ? 20 : 30)); else tg.set(st.x + 4, st.y - 15);
          tg.alpha(a);
        }
        if (s.crossT(1, 1.3)) ctx.sfx('rise', { dur: 2 });
        if (s.crossT(2, 0.45 + 3.4 + 0.6)) ctx.sfx('chime', { notes: [72, 76, 79] });
      },
    };
  },
};
