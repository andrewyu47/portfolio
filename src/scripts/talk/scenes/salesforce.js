/**
 * 03 · Salesforce. A cool blue night in the manner of the deck's constellation scenes: a
 * network of nodes inside a faint wire shell, and gold paths that draw themselves.
 *
 *   b0  a developer's question (a point of light) sends a gold path hopping node to node
 *       until it reaches an answer
 *   b1  the plugin: Claude Code at the center, spokes to skills, MCP servers and other
 *       plugins; then one task run twice, with the docs and without them, side by side.
 *       No outcome is drawn: story.md gives none.
 *   b2  telemetry: skill calls stream past; some turn cyan and gather into an atom (React);
 *       fourteen day ticks run out, and on the last one the guide lands
 */
import { THREE, E, V3, col, clamp, lerp, rng } from '../core.js';
import { view } from '../engine.js';
import { makeSky, makeStars, glowSprite, glowTube, cam } from '../lib.js';
import { softPoints, Rig, key, Follow, panel, segments, rectAround, screenOf, insideX } from './recent-kit.js';

export default {
  id: 'salesforce', title: 'Salesforce',
  look: { bg: '#020409', tone: 1, exp: 1, bloom: [0.8, 0.55, 0.55], grain: 0.03, vig: 0.4 },
  music: 'cool', enterWith: 'iris', enterDur: 1.3, day: 'ink',
  beats: [{ dur: 4 }, { dur: 6 }, { dur: 5 }],
  create(ctx) {
    const scene = new THREE.Scene(), r = rng(13), low = view.tier === 'low';
    const sky = makeSky({ top: '#02050e', mid: '#081430', bot: '#010206', sunSize: 0, glow: 2, sunCol: '#0d2350', sun: V3(-0.3, 0.1, -1) });
    const stars = makeStars(low ? 1400 : 2600, { r: 700, seed: 31, size: 0.8 }); stars.u.uA.value = 0.5;
    scene.add(sky, stars);

    // ---- the constellation ----
    const NN = low ? 96 : 132, P = [];
    for (let i = 0; i < NN; i++) { let p; do { p = V3((r() - 0.5) * 22, (r() - 0.5) * 13, (r() - 0.5) * 12); } while ((p.x / 11) ** 2 + (p.y / 6.5) ** 2 + (p.z / 6) ** 2 > 1); P.push(p); }
    const pairs = [], adj = P.map(() => []);
    for (let i = 0; i < NN; i++) {
      const near = P.map((p, j) => [p.distanceToSquared(P[i]), j]).sort((a, b) => a[0] - b[0]);
      for (let k = 1; k <= 2; k++) { const j = near[k][1]; pairs.push([P[i], P[j]]); adj[i].push(j); adj[j].push(i); }
    }
    const nodeM = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 12, 8), nodeM, NN);
    const m4 = new THREE.Matrix4(), base = col('#8fa6d8'), gold = col('#ffcf6a'), cc = new THREE.Color();
    P.forEach((p, i) => { m4.makeTranslation(p.x, p.y, p.z); nodes.setMatrixAt(i, m4); nodes.setColorAt(i, base); });
    const edges = segments(pairs, col('#3f5a9a'), 1);
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 2), new THREE.MeshBasicMaterial({ color: col('#2f8fb0'), wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    const net = new THREE.Group(); net.add(nodes, edges, cage); scene.add(net);

    // b0: the question finds its way. Breadth-first from the node nearest the question to one far to the right.
    const Q = V3(-13.5, 1.6, 3.5);
    const entry = P.map((p, j) => [p.distanceTo(Q), j]).sort((a, b) => a[0] - b[0])[0][1];
    const target = P.map((p, j) => [p.x - Math.abs(p.y) * 0.4, j]).sort((a, b) => b[0] - a[0])[2][1];
    const prev = new Array(NN).fill(-1), seen = new Set([entry]), qu = [entry];
    while (qu.length) { const a = qu.shift(); for (const b of adj[a]) if (!seen.has(b)) { seen.add(b); prev[b] = a; qu.push(b); } }
    const route = []; for (let v = target; v !== -1; v = prev[v]) route.unshift(v);
    if (route[0] !== entry) route.unshift(entry);
    const routeCurve = new THREE.CatmullRomCurve3([Q.clone(), ...route.map((i) => P[i].clone())], false, 'catmullrom', 0.1);
    const hop = glowTube(routeCurve, { color: '#ffcf6a', r: 0.09, i: 1.5, seg: 420 }); scene.add(hop);
    const qGlow = glowSprite('#ffffff', 2.6); qGlow.position.copy(Q); scene.add(qGlow);
    const aGlow = glowSprite('#ffc86a', 4); aGlow.position.copy(P[target]); aGlow.material.opacity = 0; scene.add(aGlow);
    const routeSet = new Map(route.map((n, k) => [n, k]));

    // ---- b1: the plugin, drawn in front of the network ----
    const plug = new THREE.Group(); plug.position.z = 2.6; scene.add(plug);
    const CC = V3(0, 2.4, 2.2);
    const HUBS = [['SKILLS', V3(-6.6, 3.4, 1.2)], ['MCP SERVERS', V3(6.6, 3.6, 1.2)], ['OTHER PLUGINS', V3(0.2, 7.2, 0.6)]];
    const ccGlow = glowSprite('#cfe0ff', 5); ccGlow.position.copy(CC); plug.add(ccGlow);
    const ccCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: col('#e8f0ff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); ccCore.position.copy(CC); plug.add(ccCore);
    const spokes = HUBS.map(([, p], k) => { const mid = V3().lerpVectors(CC, p, 0.5).add(V3(0, 0.5, 0.6)); const t = glowTube(new THREE.QuadraticBezierCurve3(CC.clone(), mid, p.clone()), { color: '#9fc0ff', r: 0.06, i: 1.3, seg: 80 }); plug.add(t); return t; });
    const hubRingM = new THREE.MeshBasicMaterial({ color: col('#9fc0ff'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const hubs = HUBS.map(([, p]) => { const g = new THREE.Group(); g.position.copy(p); const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 48), hubRingM); const dot = glowSprite('#bcd2ff', 1.8); g.add(ring, dot); plug.add(g); return { g, dot }; });
    // The same task, run twice. Same path, same color: only the docs differ.
    const runShape = (y0) => new THREE.CatmullRomCurve3([V3(-7.2, y0, 1.4), V3(-3.6, y0 + 0.7, 2), V3(0, y0 - 0.35, 2.4), V3(3.6, y0 + 0.55, 2), V3(7.2, y0, 1.4)]);
    const runA = runShape(-1.9), runB = runShape(-4.5);
    const tubeA = glowTube(runA, { color: '#ffd59a', r: 0.07, i: 1.3, seg: 200 }), tubeB = glowTube(runB, { color: '#ffd59a', r: 0.07, i: 1.3, seg: 200 });
    plug.add(tubeA, tubeB);
    const endsM = new THREE.MeshBasicMaterial({ color: col('#ffe3b8'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ends = [runA, runB].flatMap((c) => [0, 1].map((u) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), endsM); m.position.copy(c.getPointAt(u)); plug.add(m); return m; }));
    const docs = panel(1.15, 1.45, { seed: 4, paras: 2 }); docs.position.copy(runA.getPointAt(0.5)).add(V3(0, 0.15, 0.08)); plug.add(docs);
    const runBox = [V3(-7.6, -0.9, 1.4), V3(7.6, -0.9, 1.4), V3(7.6, -5.2, 1.4), V3(-7.6, -5.2, 1.4)];

    // ---- b2: telemetry, React, the guide ----
    const SN = low ? 100 : 170, stream = softPoints(SN), sSeed = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) { sSeed.set([r(), r(), r()], i * 3); stream.size[i] = 0.2 + r() * 0.12; }
    scene.add(stream);
    const ATOM = V3(4.8, 2.7, 1.6);
    const atom = new THREE.Group(); atom.position.copy(ATOM); scene.add(atom);
    const orbitCurves = [0, 1, 2].map((k) => {
      const pts = [], rot = (k * Math.PI) / 3;
      for (let j = 0; j <= 96; j++) { const a = (j / 96) * Math.PI * 2, x = Math.cos(a) * 2.3, y = Math.sin(a) * 0.86; pts.push(V3(x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot), Math.sin(a) * 0.25)); }
      return new THREE.CatmullRomCurve3(pts, true);
    });
    const orbits = orbitCurves.map((c) => { const t = glowTube(c, { color: '#5fe1ff', r: 0.045, i: 1.2, seg: 200 }); atom.add(t); return t; });
    const nucleus = glowSprite('#7fe9ff', 2.4); atom.add(nucleus);
    const electrons = softPoints(9); for (let i = 0; i < 9; i++) { electrons.size[i] = 0.34; electrons.col.set([0.45, 0.9, 1], i * 3); } atom.add(electrons);
    const guide = panel(3.0, 3.8, { seed: 17, paras: 3 }); guide.position.set(9.2, 2.4, 0.8); guide.rotation.y = -0.16; scene.add(guide);
    const DAYS = 14, tickM = new THREE.MeshBasicMaterial({ color: col('#9fb4e8'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ticks = []; for (let d = 0; d < DAYS; d++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.5), tickM); m.position.set(-8 + (d / (DAYS - 1)) * 16, -3.6, 1.2); scene.add(m); ticks.push(m); }
    const headM = new THREE.MeshBasicMaterial({ color: col('#ffd59a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const head = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.0), headM); head.position.set(-8, -3.6, 1.25); scene.add(head);
    const streamCurve = new THREE.CatmullRomCurve3([V3(-15, -1.2, 0.5), V3(-7, -0.4, 1.4), V3(0, -0.9, 1.8), V3(7, -0.2, 1.4), V3(15, -0.9, 0.5)]);

    // ---- chrome ----
    const sel = ctx.sel();
    const tCC = ctx.tag('CLAUDE CODE', 'tag--chip');
    // Each hub's name sits on its outer side, away from its spoke.
    const HUB_TAG = [['tag--r', -24, 0], ['tag--l', 24, 0], ['', 0, -30]];
    const tHubs = HUBS.map(([name], k) => ctx.tag(name, HUB_TAG[k][0]));
    const tWith = ctx.tag('WITH DOCS', 'tag--r'), tWithout = ctx.tag('WITHOUT DOCS', 'tag--r');
    const tGuide = ctx.tag('BUILD AN INTERNAL REACT APP', 'tag--chip'), tLive = ctx.tag('LIVE · TWO WEEKS IN', 'tag--chip tag--gold');
    const camera = cam(44, V3(0, 3, 34), V3(0, 0, 0), 0.1, 3000);
    const rig = new Rig(camera);
    const K = {
      b0: key(V3(-1.2, 0.4, 0), 26, 14, -0.3, 0.12),
      b1: key(V3(0, 1.3, 1), 17.5, 13.6, -0.05, 0.06, 'main', 25),
      b2: key(V3(1.6, 1.2, 1), 23, 11.5, 0.05, 0.07, 'main', 28),
    };
    const F = new Follow(['b1', 'b2', 'in1', 'in2', 'path', 'hub', 'runs', 'flow', 'gather', 'days', 'land']);
    const tmp = V3(), q = { x: 0, y: 0, z: 0 }, rc = { x: 0, y: 0, w: 0, h: 0 };

    return {
      scene, camera,
      enter() { F.snap(); },
      resize() { rig.resize(); },
      update(s) {
        const t = s.t, T = F.t;
        T.b1 = s.e(1); T.b2 = s.e(2);
        // How far into a beat, by the clock: what the last beat drew clears in its first second.
        T.in1 = s.k(1, 0, 1.1); T.in2 = s.k(2, 0, 1.0);
        T.path = s.k(0, 0.5, 3.2, E.io);
        T.hub = s.k(1, 0.3, 2.0);
        T.runs = s.k(1, 2.4, 4.6, E.io);
        T.flow = s.k(2, 0, 1.2);
        T.gather = s.k(2, 0.8, 3.0);
        T.days = s.k(2, 0.4, 3.4, E.lin);
        T.land = s.k(2, 3.3, 4.1, E.out3);
        const v = F.step(s.dt, 6);

        rig.set(K.b0).mix(K.b1, v.b1).mix(K.b2, v.b2);
        rig.apply(Math.sin(t * 0.055) * 0.22, Math.sin(t * 0.04) * 0.03);
        sky.follow(camera); stream.scaleFor(camera); electrons.scaleFor(camera);

        // ---- the network: bright for the question, then a quiet ground for what follows ----
        const later = clamp(v.in1 + v.in2);
        const lit = v.path * route.length;
        for (let i = 0; i < NN; i++) {
          cc.copy(base).multiplyScalar(0.78);
          const k = routeSet.get(i);
          if (k !== undefined && lit > k) cc.lerp(gold, 0.9 * (1 - later));
          cc.multiplyScalar(1 - 0.74 * later);
          nodes.setColorAt(i, cc);
        }
        nodes.instanceColor.needsUpdate = true;
        edges.material.opacity = 0.85 * (1 - 0.72 * later);
        cage.material.opacity = 0.17 * (1 - 0.7 * later) * (0.6 + 0.4 * clamp(v.path * 2));
        net.rotation.y = t * 0.02;
        hop.u.uP.value = v.path; hop.u.uA.value = 1 - later; hop.visible = later < 0.999;
        hop.rotation.y = net.rotation.y; qGlow.position.copy(Q).applyAxisAngle(tmp.set(0, 1, 0), net.rotation.y);
        aGlow.position.copy(P[target]).applyAxisAngle(tmp.set(0, 1, 0), net.rotation.y);
        qGlow.material.opacity = (0.75 + 0.25 * Math.sin(t * 3)) * (1 - later);
        aGlow.material.opacity = clamp(v.path * 1.2 - 0.95) * 4 * 0.55 * (1 - later); aGlow.scale.setScalar(3.6 + Math.sin(t * 2.4) * 0.4);

        // ---- the plugin and the two runs ----
        const gone = v.in2, hubA = v.hub * (1 - gone);
        ccCore.material.opacity = hubA; ccGlow.material.opacity = 0.55 * hubA; ccGlow.scale.setScalar(4.6 + Math.sin(t * 2) * 0.3);
        spokes.forEach((sp, k) => { sp.u.uP.value = clamp(v.hub * 1.5 - k * 0.18); sp.u.uA.value = 1 - gone; });
        hubRingM.opacity = 0.75 * clamp(v.hub * 1.5 - 0.5) * (1 - gone);
        hubs.forEach((h, k) => { h.dot.material.opacity = clamp(v.hub * 1.5 - 0.4 - k * 0.1) * 0.8 * (1 - gone); h.g.rotation.z = t * 0.2 + k; });
        tubeA.u.uP.value = tubeB.u.uP.value = v.runs;
        tubeA.u.uA.value = tubeB.u.uA.value = 1 - gone;
        endsM.opacity = clamp(v.runs * 4) * (1 - gone);
        docs.u.uA.value = clamp(v.runs * 3 - 0.2) * (1 - gone);
        plug.visible = v.b1 > 0.001 && gone < 0.999;

        // ---- telemetry ----
        const flowA = v.flow;
        for (let i = 0; i < SN; i++) {
          const o = i * 3, u = (sSeed[o] + t * (0.05 + sSeed[o + 1] * 0.035)) % 1;
          streamCurve.getPointAt(u, tmp);
          let x = tmp.x, y = tmp.y + (sSeed[o + 2] - 0.5) * 2.2, z = tmp.z + (sSeed[o + 1] - 0.5) * 2;
          const react = i % 4 === 0;
          let c0 = 0.52, c1 = 0.64, c2 = 1, a = flowA * Math.sin(u * Math.PI);
          if (react) {
            // A React call peels off toward the atom once it passes the middle.
            const g = clamp((u - 0.42) * 4) * v.gather;
            const ang = t * 1.6 + sSeed[o] * 20, ox = ATOM.x + Math.cos(ang) * 2.0 * (1 - 0.4 * sSeed[o + 2]), oy = ATOM.y + Math.sin(ang) * 0.8, oz = ATOM.z + Math.sin(ang) * 0.3;
            x = lerp(x, ox, E.io3(g)); y = lerp(y, oy, E.io3(g)); z = lerp(z, oz, E.io3(g));
            c0 = lerp(0.5, 0.36, g); c1 = lerp(0.62, 0.9, g); c2 = 1;
            a = flowA * (u > 0.42 ? lerp(Math.sin(u * Math.PI), 1, g) : Math.sin(u * Math.PI)) * 0.95;
          }
          stream.pos[o] = x; stream.pos[o + 1] = y; stream.pos[o + 2] = z;
          stream.col[o] = c0; stream.col[o + 1] = c1; stream.col[o + 2] = c2; stream.alpha[i] = a;
        }
        stream.flush(); stream.visible = flowA > 0.001;
        const atomA = clamp(v.gather * 1.4);
        orbits.forEach((o, k) => { o.u.uP.value = clamp(v.gather * 1.6 - k * 0.2); o.u.uA.value = atomA; });
        nucleus.material.opacity = 0.7 * atomA; nucleus.scale.setScalar(2.2 + Math.sin(t * 3) * 0.2);
        for (let i = 0; i < 9; i++) {
          const c = orbitCurves[i % 3], u = (i / 9 + t * 0.12 * (1 + (i % 3) * 0.2)) % 1;
          c.getPointAt(u, tmp); electrons.pos[i * 3] = tmp.x; electrons.pos[i * 3 + 1] = tmp.y; electrons.pos[i * 3 + 2] = tmp.z; electrons.alpha[i] = atomA;
        }
        electrons.flush();
        atom.rotation.set(0.25, Math.sin(t * 0.3) * 0.25, t * 0.08);
        tickM.opacity = 0.55 * clamp(v.flow * 2) * (1 - v.land * 0.5);
        const day = v.days * (DAYS - 1);
        ticks.forEach((m, d) => { m.scale.y = d <= day ? 1.6 : 1; });
        head.position.x = -8 + v.days * 16; headM.opacity = clamp(v.flow * 2) * (1 - v.land * 0.6);
        guide.position.y = lerp(9.5, 2.4, v.land); guide.u.uA.value = clamp(v.land * 2); guide.visible = v.land > 0.001;

        // ---- chrome ----
        // Plugin pieces live in the group (moved toward the camera), so place tags from world positions.
        plug.updateMatrixWorld();
        screenOf(tmp.copy(CC).applyMatrix4(plug.matrixWorld), camera, q); tCC.set(q.x, q.y - 38).alpha(clamp(v.hub * 2 - 0.6) * (1 - gone));
        // Hub names sit on each hub's outer side; on a phone, centered under it (above, for the top one).
        const nar = view.portrait || view.narrow;
        HUBS.forEach(([, p], k) => {
          const tg = tHubs[k], side = HUB_TAG[k][0];
          if (side) { tg.el.classList.toggle(side, !nar); }
          screenOf(tmp.copy(p).applyMatrix4(plug.matrixWorld), camera, q);
          const x = nar ? q.x : q.x + HUB_TAG[k][1], y = nar ? q.y + (HUB_TAG[k][2] || 30) : q.y + HUB_TAG[k][2];
          tg.set(nar ? insideX(tg, x) : x, y).alpha(clamp(v.hub * 1.6 - 0.6 - k * 0.12) * (1 - gone));
        });
        // On a wide window the run labels sit before each path; on a phone, just above its start.
        const runA_ = clamp(v.runs * 3) * (1 - gone);
        for (const tg of [tWith, tWithout]) { tg.el.classList.toggle('tag--r', !nar); tg.el.classList.toggle('tag--l', nar); }
        screenOf(runA.getPointAt(0, tmp).applyMatrix4(plug.matrixWorld), camera, q); tWith.set(nar ? q.x - 4 : q.x - 16, nar ? q.y - 18 : q.y).alpha(runA_);
        screenOf(runB.getPointAt(0, tmp).applyMatrix4(plug.matrixWorld), camera, q); tWithout.set(nar ? q.x - 4 : q.x - 16, nar ? q.y - 18 : q.y).alpha(runA_);
        for (const p of runBox) p.z = 1.4 + plug.position.z;
        rectAround(runBox, camera, rc);
        sel.rect(rc, 4).alpha(s.k(1, 4.6, 5.1) * (1 - gone));
        screenOf(tmp.set(guide.position.x, guide.position.y + 2.3, guide.position.z), camera, q); tGuide.set(insideX(tGuide, q.x), q.y).alpha(clamp(v.land * 2 - 0.8));
        screenOf(tmp.set(guide.position.x, guide.position.y - 2.35, guide.position.z), camera, q); tLive.set(insideX(tLive, q.x), q.y).alpha(clamp(v.land * 2 - 1));

        // ---- sound ----
        if (s.crossT(0, 0.5)) ctx.sfx('rise', { dur: 2.6 });
        if (s.crossT(0, 3.2)) ctx.sfx('bell', { n: 79 });
        if (s.crossT(1, 0.4)) ctx.sfx('chime', { notes: [74, 79, 83] });
        if (s.crossT(1, 2.4)) ctx.sfx('rise', { dur: 2.2 });
        if (s.crossT(1, 4.6)) ctx.sfx('click');
        if (s.crossT(2, 0.4)) ctx.sfx('count', { n: 14, dur: 3 });
        if (s.crossT(2, 3.4)) ctx.sfx('bell', { n: 84 });
      },
    };
  },
};
