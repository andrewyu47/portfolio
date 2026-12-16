/**
 * 01 · Builder Signal. Night, cool blue-black. Every count drawn here is a number from
 * story.md: 595 issues, 33 blockers, 34 reports for agent memory, 734 lines, then 38.
 *
 *   b0  a cloud of 595 points (the GitHub issues it read), drifting, noisy
 *   b1  33 rings appear (the blockers); 34 points fly into one ring that turns gold (agent
 *       memory, the top one); a selection box grabs it. The other rings hold no points,
 *       because only the memory blocker's size is known.
 *   b2  most of it goes into a memo (a document drawn as bars); a thin stream feeds a
 *       starter, whose memory sits in a store outside the server box
 *   b3  the first draft as a column of 734 line bars; one page of facts lands on it; it
 *       collapses to 38; the server blinks off and on while the memory store stays lit
 *   b4  the pieces at rest, kept clear of the video player on the right
 */
import { THREE, E, V3, U, col, clamp, lerp, rng, ADD } from '../core.js';
import { view } from '../engine.js';
import { makeSky, makeStars, glowSprite, glowTube, cam } from '../lib.js';
import { softPoints, Rig, key, Follow, panel, wireBox, rectAround, screenOf, mulberry } from './recent-kit.js';

const N = 595, MEM = 34, RINGS = 33, LINES = 734, KEEP = 38;
const COOL = [0.55, 0.69, 1.0], GOLD = [1.0, 0.74, 0.42];

export default {
  id: 'recent', title: 'Builder Signal',
  look: { bg: '#020409', tone: 1, exp: 1, bloom: [0.78, 0.5, 0.6], grain: 0.03, vig: 0.4 },
  music: 'build', enterWith: 'dip', enterDur: 1.4, day: 'ink',
  beats: [
    { dur: 3 },
    { dur: 4.5 },
    { dur: 4 },
    { dur: 6.5 },
    { dur: 3 },
  ],
  create(ctx) {
    const scene = new THREE.Scene(), r = rng(595), low = view.tier === 'low';
    const sky = makeSky({ top: '#02050d', mid: '#0a1631', bot: '#010206', sunSize: 0, glow: 2.2, sunCol: '#0f2147', sun: V3(0.4, 0.15, -1) });
    const stars = makeStars(low ? 1400 : 2600, { r: 700, seed: 21, size: 0.85 }); stars.u.uA.value = 0.55;
    // A faint cool haze behind the issues, for depth.
    const haze = glowSprite('#1c3a8c', 34); haze.position.set(0, 0, -9); haze.material.opacity = 0.32;
    scene.add(sky, stars, haze);

    // ---- the 595 issues ----
    const pts = softPoints(N);
    const home = new Float32Array(N * 4); // angle, radius, height, phase
    const memIdx = [], isMem = new Uint8Array(N), memSlot = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const a = r() * Math.PI * 2, rad = Math.pow(r(), 0.55), h = (r() - 0.5) * 2 * (1 - rad * 0.5);
      // The phase's fraction sets each point's size: a few issues read brighter than the rest.
      home.set([a, rad, h, Math.floor(r() * 100) + Math.pow(r(), 4)], i * 4);
    }
    // Which 34 issues are the agent-memory reports: drawn from all over the cloud.
    while (memIdx.length < MEM) { const i = (r() * N) | 0; if (!isMem[i]) { isMem[i] = 1; memIdx.push(i); } }
    memIdx.forEach((i, k) => memSlot.set([r() * Math.PI * 2, 0.35 + r() * 0.75, (r() - 0.5) * 1.4, k / MEM], i * 4));
    scene.add(pts);

    // ---- the 33 blockers: rings laid out like seeds in a sunflower, the top one (agent
    // memory) at the center. Every ring is the same size: only the top one's count is known. ----
    const MPOS = V3(0.5, 0.4, 1.6);
    const ringGeo = new THREE.RingGeometry(0.46, 0.53, 48);
    const ringM = new THREE.MeshBasicMaterial({ color: col('#7fa2ff'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const rings = new THREE.InstancedMesh(ringGeo, ringM, RINGS - 1);
    const ringPos = [], GA = Math.PI * (3 - Math.sqrt(5));
    for (let k = 1; k < RINGS; k++) {
      const rr = 1.18 * Math.sqrt(k + 0.9), a = k * GA + 0.6;
      ringPos.push(V3(MPOS.x + Math.cos(a) * rr * 1.3, MPOS.y + Math.sin(a) * rr * 0.86, MPOS.z + Math.sin(a * 2.3) * 0.4));
    }
    scene.add(rings);
    const memRingM = new THREE.MeshBasicMaterial({ color: col('#ffc27a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const memRing = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.42, 64), memRingM);
    memRing.position.copy(MPOS); scene.add(memRing);
    const memGlow = glowSprite('#ffb45a', 5); memGlow.position.copy(MPOS); memGlow.material.opacity = 0; scene.add(memGlow);

    // ---- the memo, the starter, the server and its memory store ----
    const memo = panel(5.2, 6.4, { seed: 11, paras: 4 }); memo.position.set(-6.2, 0.8, -0.4); memo.rotation.y = 0.12; scene.add(memo);
    const starter = panel(4.2, 3.0, { code: true, seed: 5, lines: 11 }); starter.position.set(5.4, -1.7, 0.2); starter.rotation.y = -0.1; scene.add(starter);
    const SERVER = V3(4.8, 3.5, 0), STORE = V3(8.7, 3.5, 0);
    const server = wireBox(2.6, 2.2, 2.2, col('#8fb0ff')); server.position.copy(SERVER); scene.add(server);
    const serverFill = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.1, 2.1), new THREE.MeshBasicMaterial({ color: col('#1b2c5c'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    serverFill.position.copy(SERVER); scene.add(serverFill);
    const storeM = new THREE.MeshBasicMaterial({ color: col('#ffc27a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const store = new THREE.Group();
    for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.3, 40, 1, true), storeM); d.position.y = (k - 1) * 0.42; store.add(d); const lid = new THREE.Mesh(new THREE.RingGeometry(0.0, 0.72, 40), storeM); lid.rotation.x = -Math.PI / 2; lid.position.y = (k - 1) * 0.42 + 0.15; store.add(lid); }
    store.position.copy(STORE); scene.add(store);
    const storeGlow = glowSprite('#ffb45a', 4.5); storeGlow.position.copy(STORE); storeGlow.material.opacity = 0; scene.add(storeGlow);
    const link = glowTube(new THREE.LineCurve3(V3(6.15, 3.5, 0), V3(7.95, 3.5, 0)), { color: '#ffc27a', r: 0.06, i: 1.2, seg: 40 }); scene.add(link);
    const flash = glowSprite('#ffffff', 9); flash.position.copy(SERVER); flash.material.opacity = 0; scene.add(flash);

    // ---- streams in b2: most to the memo, a thin one to the starter ----
    const memoCurve = new THREE.CatmullRomCurve3([MPOS.clone(), V3(-0.8, 2.6, 0.9), V3(-3.4, 1.6, 0)]);
    const starterCurve = new THREE.CatmullRomCurve3([MPOS.clone(), V3(4.2, 1.4, 1), V3(5.3, 0.1, 0.3)]);
    const FN = low ? 32 : 52, FS = low ? 4 : 6;
    const flow = softPoints(FN);
    for (let i = 0; i < FN; i++) { flow.size[i] = 0.2 + (i % 3) * 0.04; flow.col.set(GOLD, i * 3); }
    scene.add(flow);

    // ---- b3: the drafts, 734 lines and then 38 ----
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: col('#c9d8ff') }), LINES);
    const lr = mulberry(734), barLen = new Float32Array(LINES), barInd = new Float32Array(LINES), barDrift = new Float32Array(LINES * 2);
    let ind = 0;
    for (let i = 0; i < LINES; i++) {
      ind = clamp(ind + (lr() < 0.3 ? 1 : lr() < 0.3 ? -1 : 0), 0, 4);
      barInd[i] = ind * 0.24; barLen[i] = 0.5 + lr() * 2.4;
      barDrift.set([(lr() - 0.3) * 2, lr()], i * 2);
      bars.setColorAt(i, col(i % 9 === 0 ? '#ffd9a8' : '#c9d8ff'));
    }
    bars.instanceColor.needsUpdate = true;
    bars.frustumCulled = false; bars.visible = false; scene.add(bars);
    const COLX = -0.7, BASEY = 0.05, SP = 0.04, TH = 0.024, TOPY = BASEY + LINES * SP;
    const factsPage = panel(1.9, 2.4, { seed: 21, paras: 2 }); factsPage.position.set(COLX + 1.75, TOPY + 6, 0.4); factsPage.visible = false; scene.add(factsPage);
    const blockPts = [V3(3.4, -3.15, 0.2), V3(7.4, -3.15, 0.2), V3(7.4, -0.1, 0.2), V3(3.4, -0.1, 0.2)];

    // ---- chrome ----
    const sel = ctx.sel();
    const tIssues = ctx.tag('595 issues'.toUpperCase(), 'tag--l');
    const tBlockers = ctx.tag('33 blockers'.toUpperCase(), 'tag--l');
    const tMem = ctx.tag('Agent memory · 34 reports'.toUpperCase(), 'tag--chip tag--l');
    const tMemo = ctx.tag('MEMO'), tStarter = ctx.tag('STARTER'), tServer = ctx.tag('SERVER'), tStore = ctx.tag('MEMORY', 'tag--gold');
    const t734 = ctx.tag('734 LINES', 'tag--l'), t38 = ctx.tag('38 LINES', 'tag--chip tag--l'), tRestart = ctx.tag('SERVER RESTART', 'tag--chip');
    const camera = cam(42, V3(0, 0, 40), V3(0, 0, 0), 0.1, 3000);
    const rig = new Rig(camera);
    const K = {
      b0: key(V3(0, 0.2, 0), 22, 13, -0.34, 0.14),
      b1: key(V3(MPOS.x, MPOS.y, 0), 19.5, 13, -0.06, 0.05),
      b2: key(V3(1.2, 1.0, 0), 19.5, 9.6, -0.04, 0.07),
      tall: key(V3(3.3, 13.1, 0), 11, 33.5, 0.06, 0.03, 'high'),
      col: key(V3(6.6, 0.8, 0), 9.2, 8.8, -0.14, 0.08),
      b4: key(V3(6.6, 0.8, 0), 9.6, 9.4, 0.2, 0.12, 'left'),
    };
    const F = new Follow(['b1', 'b2', 'b3', 'b4', 'in3', 'settle', 'fly', 'fill', 'parts', 'grow', 'tall', 'col', 'page']);
    const tmp = V3(), q = { x: 0, y: 0, z: 0 }, rc = { x: 0, y: 0, w: 0, h: 0 }, dummy = new THREE.Object3D(), memCorners = [V3(), V3(), V3(), V3()];
    const ringFly = new Float32Array(RINGS - 1);
    let lastBars = -1;

    return {
      scene, camera,
      enter() { F.snap(); lastBars = -1; },
      resize() { rig.resize(); },
      update(s) {
        const t = s.t, dt = s.dt, T = F.t;
        T.b1 = s.e(1); T.b2 = s.e(2); T.b3 = s.e(3); T.b4 = s.e(4);
        // The first second of b3, by the clock: the memo and the gold cluster clear out of the drafts' way.
        T.in3 = s.k(3, 0, 1.0);
        T.settle = s.k(1, 0.6, 2.4);
        T.fly = s.k(1, 2.2, 4.0, E.lin);
        T.fill = s.k(2, 0.4, 3.6, E.io);
        T.parts = s.k(2, 0.9, 2.6);
        T.grow = s.k(3, 0.2, 1.9, E.io);
        T.tall = s.k(3, 0, 1.3) * (1 - s.k(3, 2.6, 3.8));
        T.col = s.k(3, 2.5, 3.7, E.io3);
        T.page = s.k(3, 1.9, 2.6, E.in2);
        const v = F.step(dt, 6);

        // ---- camera ----
        rig.set(K.b0).mix(K.b1, v.b1).mix(K.b2, v.b2).mix(K.tall, v.tall).mix(K.col, v.col).mix(K.b4, v.b4);
        rig.apply(Math.sin(t * 0.06) * 0.1, Math.sin(t * 0.045) * 0.025);
        sky.follow(camera);
        pts.scaleFor(camera); flow.scaleFor(camera);

        // ---- the issues ----
        const settle = v.settle, later = clamp(v.b2 + v.b3 * 0.5);
        for (let i = 0; i < N; i++) {
          const o = i * 4, a = home[o] + t * (0.05 + (1 - home[o + 1]) * 0.07), rad = home[o + 1] * (1 - 0.12 * settle), ph = home[o + 3];
          let x = Math.cos(a) * rad * 10.4, y = home[o + 2] * 5.8 * (1 - 0.1 * settle) + Math.sin(t * 0.5 + ph) * 0.16, z = Math.sin(a) * rad * 6.2;
          x += Math.sin(t * 1.3 + ph * 1.7) * 0.06; z += Math.cos(t * 1.1 + ph) * 0.06;
          let alpha = 0.85, c0 = COOL[0], c1 = COOL[1], c2 = COOL[2], sz = 1;
          if (isMem[i]) {
            const m = memSlot[o + 3], fk = E.io3(clamp(v.fly * 1.5 - m * 0.5));
            const ma = memSlot[o] + t * 0.9, mr = memSlot[o + 1];
            const tx = MPOS.x + Math.cos(ma) * mr, ty = MPOS.y + memSlot[o + 2] * 0.55 + Math.sin(t * 1.4 + ph) * 0.08, tz = MPOS.z + Math.sin(ma) * mr * 0.6;
            x = lerp(x, tx, fk); y = lerp(y, ty, fk) + Math.sin(fk * Math.PI) * 1.2; z = lerp(z, tz, fk);
            c0 = lerp(c0, GOLD[0], fk); c1 = lerp(c1, GOLD[1], fk); c2 = lerp(c2, GOLD[2], fk);
            sz = 1 + fk * 0.9; alpha = lerp(0.85, 1, fk) * (1 - 0.45 * v.b2) * (1 - v.in3);
          } else {
            alpha = lerp(0.85, 0.15, settle) * (1 - 0.5 * later);
          }
          pts.pos[i * 3] = x; pts.pos[i * 3 + 1] = y; pts.pos[i * 3 + 2] = z;
          pts.col[i * 3] = c0; pts.col[i * 3 + 1] = c1; pts.col[i * 3 + 2] = c2;
          pts.alpha[i] = alpha * (0.72 + 0.28 * Math.sin(t * 2 + ph));
          pts.size[i] = (0.15 + (ph % 1) * 0.2) * sz;
        }
        pts.flush();

        // ---- the blockers ----
        const ringIn = settle, toMemo = v.parts;
        ringM.opacity = 0.5 * ringIn * (1 - 0.4 * toMemo);
        for (let k = 0; k < RINGS - 1; k++) {
          const p = ringPos[k], f = E.io3(clamp(toMemo * 1.6 - (k / (RINGS - 1)) * 0.6));
          ringFly[k] = f;
          dummy.position.set(lerp(p.x, memo.position.x + 0.6, f), lerp(p.y, memo.position.y + 1.2, f) + Math.sin(f * Math.PI) * 1.5, lerp(p.z, memo.position.z, f));
          dummy.scale.setScalar(Math.max(0.0001, E.out3(clamp(ringIn * 1.4 - k * 0.012)) * (1 - f) * (1 + 0.06 * Math.sin(t * 2 + k))));
          dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); rings.setMatrixAt(k, dummy.matrix);
        }
        rings.instanceMatrix.needsUpdate = true; rings.visible = ringIn > 0.001;
        const memOn = clamp(v.fly * 1.2), memA = memOn * (1 - v.in3);
        memRingM.opacity = 0.85 * memA * (0.85 + 0.15 * Math.sin(t * 3));
        memRing.scale.setScalar(0.6 + 0.4 * E.out3(memOn));
        memGlow.material.opacity = 0.32 * memA; memGlow.scale.setScalar(4.5 + Math.sin(t * 2) * 0.3);

        // ---- memo, starter, server, store ----
        memo.u.uA.value = clamp(v.parts * 1.5) * (1 - v.in3);
        memo.visible = memo.u.uA.value > 0.002;
        memo.u.uFill.value = v.fill;
        const partsA = clamp(v.parts * 1.3 - 0.3);
        // Once the drafts take over, the starter panel keeps only its frame (its own lines dim) so
        // the 38 lines that land in it read on their own.
        starter.u.uA.value = partsA * (1 - 0.7 * clamp(v.grow * 3) * (1 - v.col));
        starter.u.uFill.value = 1 - clamp(v.grow * 3);
        const offA = s.beat >= 3 ? s.k(3, 4.3, 4.4, E.lin) : 0, onA = s.beat >= 3 ? s.k(3, 4.95, 5.05, E.lin) : 0;
        const power = clamp(1 - offA + onA);
        server.material.opacity = partsA * (0.15 + 0.85 * power); serverFill.material.opacity = partsA * 0.35 * power;
        server.rotation.y = Math.sin(t * 0.3) * 0.08;
        const restartGlow = s.beat >= 3 ? s.k(3, 4.3, 4.6) * (1 - s.k(3, 5.6, 6.4)) : 0;
        storeM.opacity = partsA * (0.55 + 0.15 * Math.sin(t * 2.2) + 0.25 * restartGlow);
        storeGlow.material.opacity = partsA * (0.16 + 0.3 * restartGlow); storeGlow.scale.setScalar(3.6 + restartGlow * 2);
        store.rotation.y = t * 0.4;
        link.u.uP.value = s.beat >= 2 ? E.io(clamp(s.k(2, 2.2, 3.2, E.lin))) : 0;
        link.u.uA.value = partsA * (0.4 + 0.6 * power);
        flash.material.opacity = s.beat >= 3 ? s.k(3, 4.95, 5.05, E.lin) * (1 - s.k(3, 5.05, 5.8)) * 0.9 : 0;

        // ---- streams ----
        const flowA = clamp(v.b2 * 1.4) * (1 - v.in3);
        for (let i = 0; i < FN; i++) {
          const toStarter = i < FS, u = ((i / (toStarter ? FS : FN - FS)) * 0.97 + t * (toStarter ? 0.16 : 0.22) + (toStarter ? 0.37 : 0)) % 1;
          (toStarter ? starterCurve : memoCurve).getPointAt(u, tmp);
          flow.pos[i * 3] = tmp.x; flow.pos[i * 3 + 1] = tmp.y; flow.pos[i * 3 + 2] = tmp.z;
          flow.alpha[i] = flowA * Math.sin(u * Math.PI) * (toStarter ? 0.8 : 1);
        }
        flow.flush(); flow.visible = flowA > 0.001;

        // ---- the drafts ----
        const grow = v.grow, cl = v.col;
        bars.visible = grow > 0.001;
        if (bars.visible) {
          const shown = grow * LINES;
          for (let i = 0; i < LINES; i++) {
            let sx = barLen[i], x = COLX + barInd[i] + barLen[i] / 2, y = BASEY + i * SP, z = 0.2;
            let k = clamp(shown - i);
            if (i >= KEEP) {
              const fall = E.in2(clamp(cl * 1.7 - ((i - KEEP) / (LINES - KEEP)) * 0.7));
              y -= fall * (5 + barDrift[i * 2 + 1] * 9); x += fall * barDrift[i * 2] * 3; k *= 1 - fall;
            } else {
              const j = KEEP - 1 - i, cy = -0.35 - j * 0.074;
              y = lerp(y, cy, cl); x = lerp(x, 3.75 + barInd[i] * 0.8 + barLen[i] * 0.35, cl); sx = lerp(sx, barLen[i] * 0.7, cl);
            }
            dummy.position.set(x, y, z); dummy.scale.set(Math.max(0.0001, sx * k), TH * (k > 0 ? 1 : 0.0001), 0.02); dummy.updateMatrix();
            bars.setMatrixAt(i, dummy.matrix);
          }
          bars.instanceMatrix.needsUpdate = true;
        }
        factsPage.visible = v.page > 0.001 && cl < 0.999;
        factsPage.position.y = lerp(TOPY + 7, BASEY + LINES * SP * (1 - cl) + 1.4, v.page);
        factsPage.u.uA.value = clamp(v.page * 3) * (1 - cl);

        // ---- chrome ----
        const a1 = s.beat >= 1 ? 1 : 0;
        screenOf(tmp.set(MPOS.x - 8.6, MPOS.y + 6.4, MPOS.z), camera, q);
        tIssues.set(q.x, q.y).alpha(a1 * s.k(1, 0.15, 0.6) * (1 - s.k(1, 1.7, 2.1)));
        tBlockers.set(q.x, q.y).alpha(a1 * s.k(1, 1.9, 2.4) * (1 - v.b2));
        memCorners[0].set(MPOS.x - 1.55, MPOS.y - 1.5, MPOS.z); memCorners[1].set(MPOS.x + 1.55, MPOS.y - 1.5, MPOS.z);
        memCorners[2].set(MPOS.x + 1.55, MPOS.y + 1.5, MPOS.z); memCorners[3].set(MPOS.x - 1.55, MPOS.y + 1.5, MPOS.z);
        const s1 = a1 * s.k(1, 3.7, 4.1) * (1 - v.b2), s3 = s.beat >= 3 ? s.k(3, 3.5, 3.9) * (1 - s.k(3, 4.2, 4.5)) : 0;
        if (s3 > 0) rectAround(blockPts, camera, rc); else rectAround(memCorners, camera, rc);
        sel.rect(rc, 6).alpha(Math.max(s1, s3) * (1 - v.b4));
        // Chips sit beside the selection on a wide window, and centered under it on a phone.
        const nar = view.portrait || view.narrow;
        tMem.el.classList.toggle('tag--l', !nar); t38.el.classList.toggle('tag--l', !nar);
        if (nar) tMem.set(rc.x + rc.w / 2, rc.y + rc.h + 22).alpha(s1); else tMem.set(rc.x + rc.w + 18, rc.y - 4).alpha(s1);
        const pA = clamp(v.parts * 1.4 - 0.2) * (1 - v.in3);
        screenOf(tmp.set(memo.position.x, memo.position.y - 3.75, memo.position.z), camera, q); tMemo.set(q.x, q.y).alpha(pA * (1 - v.b4));
        screenOf(tmp.set(starter.position.x, starter.position.y - 2.05, starter.position.z), camera, q); tStarter.set(q.x, q.y).alpha(pA);
        screenOf(tmp.set(SERVER.x, SERVER.y + 1.75, 0), camera, q); tServer.set(q.x, q.y).alpha(clamp(v.parts * 1.4 - 0.4) * (1 - v.b4) * (1 - s.k(3, 4.2, 4.3)));
        screenOf(tmp.set(STORE.x, STORE.y + 1.25, 0), camera, q); tStore.set(q.x, q.y).alpha(clamp(v.parts * 1.4 - 0.4) * (1 - v.b4));
        screenOf(tmp.set(COLX + 3.4, BASEY + LINES * SP * grow * (1 - cl) - 0.4, 0), camera, q);
        t734.set(nar ? Math.min(q.x, view.w - 96) : q.x, Math.max(q.y, 96)).alpha(s.beat >= 3 ? s.k(3, 1.2, 1.6) * (1 - s.k(3, 2.5, 2.8)) : 0);
        const a38 = s.beat >= 3 ? s.k(3, 3.4, 3.8) * (1 - s.k(3, 4.2, 4.4)) * (1 - v.b4) : 0;
        if (nar) t38.set(rc.x + rc.w / 2, rc.y + rc.h + 22).alpha(a38); else t38.set(rc.x + rc.w + 18, rc.y + rc.h / 2).alpha(a38);
        screenOf(tmp.set(SERVER.x, SERVER.y + 1.85, 0), camera, q);
        tRestart.set(q.x, q.y).alpha(s.beat >= 3 ? s.k(3, 4.25, 4.5) * (1 - v.b4) : 0);

        // ---- sound ----
        if (s.crossT(1, 2.3)) ctx.sfx('count', { n: 12, dur: 1.4 });
        if (s.crossT(1, 3.75)) ctx.sfx('click');
        if (s.crossT(2, 0.6)) ctx.sfx('whoosh', { dur: 1.2 });
        if (s.crossT(3, 0.2)) ctx.sfx('type', { n: 40, dur: 1.6 });
        if (s.crossT(3, 2.5)) ctx.sfx('glitch');
        if (s.crossT(3, 4.3)) ctx.sfx('boom');
        if (s.crossT(3, 4.95)) ctx.sfx('bell', { n: 81 });
      },
    };
  },
};
