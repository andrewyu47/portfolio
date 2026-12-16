/**
 * 04 · Pinecone. Blue hour over dark water. Fifteen tasks float above the sea (b0); four
 * platforms rise, one per setup, and the tasks line up at each (b1). Then the bars, as voxel
 * columns standing in the water: the small model's (b2, with the MCP bar selected), the
 * large model's beside them (b3). The camera pulls back over the finished chart (b4).
 *
 * The numbers are read from the section's own table (built from story.md's chart data), so
 * the picture cannot drift from the words. Every bar is one scale from a zero baseline:
 * 1 percentage point is 0.1 world units. The voxel look is drawn by the shader as grid lines
 * on an exact-height box, so no bar is rounded to a whole cube.
 */
import { THREE, E, V3, U, GU, col, clamp, lerp, ADD } from '../core.js';
import { makeSky, makeWater, makeStars, cam, aim, smat } from '../lib.js';
import { view } from '../engine.js';

const UNIT = 0.1; // world units per percentage point: 100% stands 10 units tall
const BASE = 0.42; // top of a platform, where every bar starts
const XS = [-9, -3, 3, 9]; // platform centers
const OFF = 0.98; // half the gap between a pair of bars
const BW = 1.46; // a bar's width and depth
// Series colors. Night: the small model pale blue, the large model gold (a result). Day, on
// paper: the small model graphite, the large model the editor's selection blue.
const PAL = { night: ['#a9c8ff', '#ffc27a'], day: ['#7f8aa1', '#2b5cff'] };

/** The chart as the page states it: rows of { name, v: [small, large] }. */
function readChart(el) {
  const t = el.querySelector('table.chart');
  if (!t) throw new Error('pinecone: the section has no chart table to draw');
  const series = [...t.tHead.rows[0].cells].slice(1).map((c) => c.textContent.trim());
  const rows = [...t.tBodies[0].rows].map((r) => ({ name: r.cells[0].textContent.trim(), v: [parseInt(r.cells[1].textContent, 10), parseInt(r.cells[2].textContent, 10)] }));
  return { series, rows };
}

const BAR_V = `varying vec3 vL,vN,vS;
void main(){vS=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
 vL=position*vS;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// Voxel faces: grid lines every 5 points up the sides and in thirds across, a lit top, and
// a brighter top layer while the bar is still growing.
const BAR_F = `uniform vec3 uCol;uniform float uLit,uGrow,uDay;varying vec3 vL,vN,vS;
float ln(float x,float st){float f=abs(fract(x/st+.5)-.5)*st;float w=fwidth(x)*.9+.006;return 1.-smoothstep(w*.5,w*1.6,f);}
void main(){vec3 n=normalize(vN);float dif=max(dot(n,normalize(vec3(-.45,.8,.6))),0.);
 float top=step(.5,n.y);float yb=vL.y+vS.y*.5;
 float ax=abs(n.z)>.5?vL.x+vS.x*.5:vL.z+vS.z*.5;float aw=abs(n.z)>.5?vS.x:vS.z;
 float g=top>.5?max(ln(vL.x+vS.x*.5,vS.x/3.),ln(vL.z+vS.z*.5,vS.z/3.)):max(ln(yb,.5),ln(ax,aw/3.));
 vec3 c=uCol*(.26+.5*dif);c*=1.-.55*g;
 c+=uCol*top*.42;
 c+=uCol*smoothstep(.35,0.,vS.y-yb)*(1.-top)*.3*uGrow;
 c*=uLit;
 vec3 lit=mix(vec3(.97,.96,.93),uCol,.5+.5*uLit);vec3 d=lit*(.74+.26*dif);d*=1.-.62*g;d=mix(d,lit*1.06,top*.4);
 gl_FragColor=vec4(mix(c,d,uDay),1.);}`;
// The bar's mirror image under the surface: faint, rippling, fading with depth.
const REFL_V = `uniform float uT;varying float vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vD=max(-w.y,0.);w.x+=sin(w.y*2.6+uT*1.7)*.06*vD;gl_Position=projectionMatrix*viewMatrix*w;}`;
// Broken into ripple bands and gone within a few units, so no one reads it as more bar.
const REFL_F = `uniform vec3 uCol;uniform float uA,uT;varying float vD;void main(){float band=.55+.45*sin(vD*9.-uT*2.2);float a=exp(-vD*.5)*uA*band;gl_FragColor=vec4(uCol*a,a);}`;

export default {
  id: 'pinecone', title: 'Pinecone',
  look: { bg: '#03060d', tone: 1, exp: 1, bloom: [0.5, 0.5, 0.74], grain: 0.03, vig: 0.4 },
  // Day is drawn, not inverted: an inverted chart would swap its series colors away from its labels.
  music: 'glass', enterWith: 'wipe', enterDur: 1.3, day: 'pencil',
  beats: [
    { dur: 3 },
    { dur: 3.4, sfx: 'rise', sfxo: { dur: 1.8 } },
    { dur: 4.4, sfx: 'count', sfxo: { n: 14, dur: 2.6 } },
    { dur: 4.4, sfx: 'count', sfxo: { n: 14, dur: 2.6 } },
    { dur: 3.6, sfx: 'whoosh', sfxo: { dur: 2.4 } },
  ],
  create(ctx) {
    const chart = readChart(ctx.el);
    const m = /(\d+) real developer tasks/.exec(ctx.el.textContent || '');
    const TASKS = m ? +m[1] : 15;
    const NP = chart.rows.length;
    const low = view.tier === 'low';
    let cols = PAL.night;

    const scene = new THREE.Scene();
    const sunD = V3(-0.42, -0.03, -1);
    // Blue hour: a deep blue sky, the last of the light low on the left.
    const sky = makeSky({ top: '#030a1d', mid: '#1d3159', bot: '#03060d', sun: sunD, sunCol: '#5f5a86', glow: 7, sunSize: 1e-7, stars: 0.7, haze: 0.01 });
    const stars = makeStars(low ? 700 : 1400, { r: 900, seed: 5, upper: true, size: 0.8 });
    stars.u.uA.value = 0.55;
    const water = makeWater({ level: 0, sun: V3(-0.42, 0.04, -1), sunCol: '#6f6a96', skyHi: '#122142', skyLo: '#2c4170', deep: '#02050c', fog: '#1a2848', fogD: 0.0042, amp: 0.5, spec: [240, 1.4, 26, 0.14] });
    // The water draws first and writes no depth, so the bars' reflections show through it.
    water.material.depthWrite = false; water.renderOrder = -1;
    scene.add(sky, stars, water);
    scene.add(new THREE.HemisphereLight('#9fb6ff', '#04060b', 0.75));
    const key = new THREE.DirectionalLight('#ffe2c8', 1.5); key.position.set(-8, 12, 14); scene.add(key);

    // ---- four platforms, one per setup ----
    const platM = new THREE.MeshStandardMaterial({ color: '#0c1426', roughness: 0.45, metalness: 0.25, emissive: col('#070c18') });
    const edgeM = new THREE.LineBasicMaterial({ color: '#7f9fe0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const platGeo = new THREE.BoxGeometry(4.6, 0.6, 3), edgeGeo = new THREE.EdgesGeometry(platGeo);
    const plats = chart.rows.map((r, p) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(platGeo, platM), new THREE.LineSegments(edgeGeo, edgeM));
      g.position.set(XS[p], -1.6, 0);
      scene.add(g);
      return g;
    });

    // ---- bars: [platform][series] ----
    const boxG = new THREE.BoxGeometry(1, 1, 1);
    const bars = chart.rows.map((r, p) => [0, 1].map((k) => {
      const u = { uCol: U(col(cols[k])), uLit: U(1), uGrow: U(0), uDay: U(0) };
      const mesh = new THREE.Mesh(boxG, smat({ uniforms: u, vertexShader: BAR_V, fragmentShader: BAR_F }));
      const ru = { uCol: U(col(cols[k])), uA: U(0), uT: GU.uTime };
      const refl = new THREE.Mesh(boxG, smat({ uniforms: ru, vertexShader: REFL_V, fragmentShader: REFL_F, ...ADD }));
      const x = XS[p] + (k ? OFF : -OFF), H = r.v[k] * UNIT;
      mesh.visible = refl.visible = false;
      scene.add(mesh, refl);
      return { mesh, refl, u, ru, x, H, v: r.v[k], k, p, h: 0 };
    }));
    let day = false;
    const setBar = (b, f, lit) => {
      const h = Math.max(0.0001, b.H * f);
      b.h = h;
      b.mesh.visible = f > 0.002;
      b.refl.visible = f > 0.002 && !day; // a reflection is light, and paper has none to give
      b.mesh.scale.set(BW, h, BW); b.mesh.position.set(b.x, BASE + h / 2, 0);
      b.refl.scale.set(BW, h, BW); b.refl.position.set(b.x, -BASE - h / 2, 0);
      b.u.uLit.value = lit; b.u.uGrow.value = f < 1 ? 1 : 0;
      b.ru.uA.value = 0.12 * lit;
    };

    // ---- the tasks: one set of fifteen, copied to every setup ----
    const N = TASKS * NP;
    const tokM = new THREE.MeshBasicMaterial({ color: '#eef4ff' });
    const toks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), tokM, N);
    toks.frustumCulled = false;
    scene.add(toks);
    const CL = V3(5.2, 5.6, 3.5);
    const cloud = Array.from({ length: TASKS }, (_, t) => {
      const a = (t / TASKS) * Math.PI * 2 + Math.sin(t * 7.1) * 0.4, rr = 1.2 + ((t * 37) % 11) / 11 * 1.4;
      return V3(CL.x + Math.cos(a) * rr, CL.y + Math.sin(t * 3.3) * 0.9, CL.z + Math.sin(a) * rr * 0.7);
    });
    const slot = (p, t) => V3(XS[p] - 2.1 + (t + 0.5) * (4.2 / TASKS), BASE + 0.1, 1.2);
    const slots = Array.from({ length: N }, (_, i) => slot(Math.floor(i / TASKS), i % TASKS));
    const dummy = new THREE.Object3D(), tp = V3();

    // ---- words drawn over the picture ----
    const nameTags = chart.rows.map((r) => ctx.tag(r.name, 'tag--chip'));
    // Each value has a big tag (the series being told) and a small one (the series at rest, or any phone).
    const vTag = (b, big) => { const t = ctx.tag(b.v + '%', big ? 'tag--big' : ''); t.el.style.color = cols[b.k]; return t; };
    const valBig = bars.map((pair) => pair.map((b) => vTag(b, true)));
    const valSm = bars.map((pair) => pair.map((b) => vTag(b, false)));
    const wrapNames = () => nameTags.forEach((t) => { const s = t.el.style; s.whiteSpace = view.narrow ? 'normal' : ''; s.maxWidth = view.narrow ? '88px' : ''; s.textAlign = 'center'; });
    wrapNames();
    // The setup that did worst for the small model gets the editor's selection box.
    const worst = chart.rows.reduce((a, r, p) => (r.v[0] < chart.rows[a].v[0] ? p : a), 0);
    const sel = ctx.sel();
    const chip = ctx.tag(`${chart.rows[worst].name} · ${chart.rows[worst].v[0]}%`, 'tag--chip tag--l');
    const legend = chart.series.map((name, k) => { const t = ctx.tag(name, 'tag--l'); t.el.style.color = cols[k]; return t; });
    const b3block = ctx.el.querySelector('.bt[data-b="3"]');

    // ---- camera, one pose per beat; wide windows and tall ones are framed apart ----
    let POSES;
    const poses = () => {
      if (view.portrait) {
        POSES = [
          [V3(0, 2.6, 34), V3(3, 8.2, 0)],
          [V3(0, 12.5, 43), V3(0, 9.4, 0)],
          [V3(0, 13.5, 44), V3(0, 11.0, 0)],
          [V3(0, 14, 45), V3(0, 11.8, 0)],
          [V3(-2, 24, 52), V3(0, -1.5, -2)],
        ];
      } else {
        POSES = [
          [V3(-1.5, 2.3, 31), V3(3.5, 4.6, 0)],
          [V3(-2.5, 6.4, 25), V3(-2.6, 3.0, 0)],
          [V3(-2.5, 8.2, 31), V3(-3.6, 6.5, 0)],
          [V3(-2.5, 8.8, 32), V3(-3.6, 7.2, 0)],
          [V3(-15.5, 12, 49), V3(-12.5, 4.9, 0)],
        ];
      }
    };
    poses();
    const cp = V3(), cl = V3(), corners = Array.from({ length: 8 }, () => V3());
    let legendAt = null, chipNarrow = null;
    const measureLegend = () => {
      if (!b3block) return;
      const r = b3block.getBoundingClientRect();
      legendAt = r.width ? { x: r.left, y: r.bottom + 26 } : null;
    };
    const camera = cam(36, POSES[0][0], POSES[0][1], 0.1, 5000);

    // Day: the sea and sky in pencil, the bars as drawn blocks, everything in ink colors.
    const TOK_DAY = col('#3a4258');
    const setDay = (on) => {
      day = on; cols = on ? PAL.day : PAL.night;
      sky.u.uPencil.value = water.u.uPencil.value = on ? 1 : 0;
      stars.visible = !on;
      platM.color.set(on ? '#e4e0d6' : '#0c1426'); platM.emissive.set(on ? '#000000' : '#070c18');
      edgeM.color.set(on ? '#2c3344' : '#7f9fe0'); edgeM.blending = on ? THREE.NormalBlending : THREE.AdditiveBlending; edgeM.needsUpdate = true;
      for (const pair of bars) for (const b of pair) { b.u.uCol.value.set(cols[b.k]); b.ru.uCol.value.set(cols[b.k]); b.u.uDay.value = on ? 1 : 0; }
      for (const set of [valBig, valSm]) for (const pair of set) pair.forEach((t, k) => { t.el.style.color = cols[k]; });
      legend.forEach((t, k) => { t.el.style.color = cols[k]; });
    };

    return {
      scene, camera, setDay,
      resize() { poses(); measureLegend(); wrapNames(); },
      enter() { measureLegend(); },
      update(s) {
        // Camera: each beat blends toward its pose.
        cp.copy(POSES[0][0]); cl.copy(POSES[0][1]);
        // The chart beats frame first and fast, so no bar ever rises behind the words.
        for (let i = 1; i < POSES.length; i++) { const w = s.e(i, 0, i === 2 || i === 3 ? 0.42 : 1, E.io3); cp.lerp(POSES[i][0], w); cl.lerp(POSES[i][1], w); }
        cp.x += Math.sin(s.t * 0.06) * 0.7; cp.y += Math.sin(s.t * 0.09) * 0.2;
        aim(camera, cp, cl); sky.follow(camera);

        // Platforms rise out of the water.
        for (let p = 0; p < NP; p++) {
          const up = s.k(1, 0.1 + p * 0.12, 1.3 + p * 0.12, E.out3);
          plats[p].position.y = lerp(-1.6, BASE - 0.3, up);
          plats[p].visible = up > 0.001;
        }
        edgeM.opacity = 0.55 * s.k(1, 0.6, 1.6);

        // Tasks: a floating cloud, then fifteen in a row at the front of every platform.
        for (let i = 0; i < N; i++) {
          const p = Math.floor(i / TASKS), t = i % TASKS, c = cloud[t];
          const go = s.k(1, 0.7 + p * 0.12 + t * 0.025, 1.7 + p * 0.12 + t * 0.025, E.io3);
          tp.copy(c); tp.y += Math.sin(s.t * 0.8 + t * 1.7) * 0.14;
          tp.lerp(slots[i], go); tp.y += Math.sin(go * Math.PI) * 1.6;
          dummy.position.copy(tp); dummy.rotation.set(s.t * 0.3 * (1 - go) + t, s.t * 0.4 * (1 - go), 0);
          const sc = s.beat === 0 || go > 0 || p === 0 ? 1 : 0;
          dummy.scale.setScalar(sc * (1 - 0.35 * go));
          dummy.updateMatrix(); toks.setMatrixAt(i, dummy.matrix);
        }
        toks.instanceMatrix.needsUpdate = true;
        if (day) tokM.color.copy(TOK_DAY); else tokM.color.setScalar(1.25 - 0.55 * s.e(2));

        // Bars: the small model at b2, the large model beside it at b3.
        const quiet = 1 - 0.45 * s.e(3, 0, 0.6);
        for (let p = 0; p < NP; p++) {
          const f0 = s.k(2, 0.9 + p * 0.3, 2.6 + p * 0.3, E.out3), f1 = s.k(3, 0.7 + p * 0.3, 2.4 + p * 0.3, E.out3);
          setBar(bars[p][0], f0, quiet);
          setBar(bars[p][1], f1, 1);
        }

        // The selection box and its chip on the worst bar.
        const wb = bars[worst][0], top = BASE + Math.max(wb.h, 0.05);
        for (let c = 0; c < 8; c++) corners[c].set(wb.x + (c & 1 ? BW : -BW) / 2, c & 2 ? top : BASE, (c & 4 ? BW : -BW) / 2);
        const selA = s.k(2, 3.5, 3.85) * (1 - s.e(3, 0, 0.35));
        const r = ctx.rectOf(corners, camera);
        sel.rect(r, 9).alpha(selA);
        // Beside the box on a wide window; above it on a phone, kept inside the screen's edge.
        if (chipNarrow !== view.narrow) { chipNarrow = view.narrow; chip.el.classList.toggle('tag--l', !chipNarrow); }
        if (chipNarrow) { const hw = (chip.el.offsetWidth || 120) / 2 + 10; chip.set(clamp(r.x + r.w / 2, hw, view.w - hw), r.y - 60); }
        else chip.set(r.x + r.w + 22, r.y + r.h / 2);
        chip.alpha(selA);
        if (s.crossT(2, 3.55)) ctx.sfx('click');

        // Words over the picture: setup names under the platforms, a value over every bar.
        // Pulled back (b4) the platforms are too close together to name, so the names go.
        const named = s.k(1, 0.9, 1.8) * (1 - s.e(4, 0, 0.4));
        const rest = s.e(3, 0, 0.5), phone = view.narrow ? 1 : 0;
        for (let p = 0; p < NP; p++) {
          const q = ctx.toScreen(tp.set(XS[p], -0.25, 1.9), camera);
          nameTags[p].set(q.x, q.y + 14).alpha(named);
          for (let k = 0; k < 2; k++) {
            const b = bars[p][k], done = k === 0 ? s.k(2, 2.6 + p * 0.3, 3.0 + p * 0.3) : s.k(3, 2.4 + p * 0.3, 2.8 + p * 0.3);
            const at = ctx.toScreen(tp.set(b.x, BASE + b.h + 0.25, 0), camera);
            // The small model is told big at b2, then rests small; the large model is told big at b3.
            const bigA = k === 0 ? 1 - rest : 1, worstHide = k === 0 && p === worst ? selA : 0;
            valBig[p][k].set(at.x, at.y - 20).alpha(done * bigA * (1 - phone) * (1 - worstHide));
            valSm[p][k].set(at.x, at.y - 10).alpha(done * (phone ? 1 : 1 - bigA) * (1 - worstHide));
          }
        }

        // Legend under the b3 words.
        const la = s.k(3, 0.6, 1.2) * (1 - s.e(4, 0, 0.5));
        if (legendAt) { legend[0].set(legendAt.x, legendAt.y).alpha(la); legend[1].set(legendAt.x + 150, legendAt.y).alpha(la); }
        else { legend[0].alpha(0); legend[1].alpha(0); }
      },
    };
  },
};
