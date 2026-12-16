/**
 * 07 · The workshop: Positioning Yourself to Optimize Decision-Making, July 2024, for more
 * than 200 people at an All-Team Training Retreat.
 *
 * Beat 0: a warm amphitheater of exactly 200 seats in eight raked, curved rows. A stage at
 * the center holds the photograph from the workshop on an easel, under a spotlight. Each
 * seat's lamp lights, front row first, back row last.
 * Beat 1: positioning. On the stage floor, a grid of places; one gold light moves across it,
 * a place at a time, and settles on the strongest one, which lights up. The seats stay on.
 */
import { THREE, E, V3, U, GU, ADD, col, clamp, lerp, rng } from '../core.js';
import { glowSprite, cam, loadTex, smat, canvasTex, GLN } from '../lib.js';
import { view } from '../engine.js';
import { aimAt, dayPrint } from './essay-kit.js';

const ROWS = [16, 19, 22, 24, 27, 29, 31, 32]; // 200 seats
const SPAN = (60 * Math.PI) / 180;

export default {
  id: 'workshop', title: 'The workshop',
  look: { bg: '#070403', tone: 1, exp: 1, bloom: [0.6, 0.5, 0.8], grain: 0.035, vig: 0.42 },
  music: 'warm', enterWith: 'iris', enterDur: 1.3, day: 'ink',
  beats: [
    { dur: 4.5 },
    { dur: 5, sfx: 'tick', sfxo: {} },
  ],
  create(ctx) {
    const low = view.tier === 'low';
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#070403', 34, 90);
    const camera = cam(38, V3(0, 12, 30), V3(0, 2, 0), 0.1, 400);

    const hemi = new THREE.HemisphereLight('#6b4a30', '#0a0605', 0.5);
    const key = new THREE.PointLight('#ffb77a', 60, 40, 1.4); key.position.set(0, 9, 3);
    scene.add(hemi, key);

    // ---- the room: a dark floor and a warm wall behind the stage ----
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#120b08', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const wallT = canvasTex(512, 256, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
      const r = g.createRadialGradient(256, 150, 10, 256, 150, 250);
      r.addColorStop(0, 'rgb(120,62,30)'); r.addColorStop(0.45, 'rgb(46,22,12)'); r.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, 512, 256);
      g.globalAlpha = 0.18; for (let x = 0; x < 512; x += 9) { g.fillStyle = x % 18 ? '#000' : '#3a1c10'; g.fillRect(x, 0, 4, 256); }
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshBasicMaterial({ map: wallT, ...ADD }));
    wall.position.set(0, 9, -7.5); scene.add(wall);

    // ---- the stage: a half-round platform with a lit edge ----
    const stageM = new THREE.MeshStandardMaterial({ color: '#2a1a12', roughness: 0.6 });
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.6, 48, 1, false, -Math.PI / 2, Math.PI), stageM);
    stage.position.set(0, 0.3, -1.2); scene.add(stage);
    const edgePts = [];
    for (let i = 0; i <= 80; i++) { const t = (Math.PI * i) / 80; edgePts.push(V3(Math.cos(t) * 5.42, 0.62, -1.2 + Math.sin(t) * 5.42)); }
    const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgePts), new THREE.LineBasicMaterial({ color: '#ffb36b', transparent: true, opacity: 0.55 }));
    scene.add(edge);

    // ---- the photograph, on an easel, under a spotlight ----
    const PH = 3.4, asp = 1673 / 1255;
    const print = dayPrint(loadTex(ctx.img('workshop') || ''), { aspect: asp, h: PH, border: 0.14, bottom: 0.14, lit: 0.8, warm: 0.12 });
    print.position.set(0, 0.6 + 1.2 + PH / 2 + 0.14, -2.4);
    print.rotation.x = -0.06;
    const legM = new THREE.MeshStandardMaterial({ color: '#1c130e', roughness: 0.7, transparent: true });
    const legs = [-1, 1].map((sx) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.9, 0.08), legM); l.position.set(sx * 1.1, 0.6 + 1.42, -2.5); l.rotation.z = sx * 0.06; return l; });
    const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.4, 0.08), legM); legB.position.set(0, 0.6 + 1.6, -3.15); legB.rotation.x = 0.32;
    scene.add(print, ...legs, legB);
    // The spotlight: a soft cone from above, a glow where it lands.
    const coneU = { uA: U(0), uC: U(col('#ffd7a0')) };
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 3.2, 12, 40, 1, true), smat({
      uniforms: coneU, ...ADD, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uA;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vV;void main(){float rim=pow(abs(dot(normalize(vN),normalize(vV))),1.6);float a=uA*rim*smoothstep(0.,.35,vUv.y)*(.25+.75*(1.-vUv.y))*.16;gl_FragColor=vec4(uC*a,a);}',
    }));
    // The shaft falls just behind the print, so the print covers it and is never washed out.
    cone.position.set(0, 0.6 + 6, -3.05); scene.add(cone);
    const spotGlow = glowSprite('#ffcf94', 7.5); spotGlow.position.set(0, 4.2, -3.4); scene.add(spotGlow);

    // ---- 200 seats in eight raked arcs, each with a small lamp ----
    const seats = [];
    ROWS.forEach((n, r) => {
      const R = 7.6 + r * 1.36, y = 0.25 + r * 0.5;
      for (let j = 0; j < n; j++) {
        const th = -SPAN + ((j + 0.5) / n) * SPAN * 2;
        seats.push({ x: Math.sin(th) * R, y, z: -1.2 + Math.cos(th) * R, th, r, o: (r + (Math.abs(th) / SPAN) * 0.45) / (ROWS.length + 0.45) });
      }
    });
    const NS = seats.length; // 200
    const chairM = new THREE.MeshStandardMaterial({ color: '#3b1712', roughness: 0.85 });
    const cushion = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.16, 0.58), chairM, NS);
    const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.62, 0.1), chairM, NS);
    const riser = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.5, 1.36), new THREE.MeshStandardMaterial({ color: '#160d0a', roughness: 0.9 }), ROWS.reduce((a, n) => a + n, 0));
    const d = new THREE.Object3D();
    seats.forEach((s, i) => {
      d.rotation.set(0, s.th, 0); d.scale.set(1, 1, 1);
      d.position.set(s.x, s.y + 0.44, s.z); d.updateMatrix(); cushion.setMatrixAt(i, d.matrix);
      d.position.set(s.x + Math.sin(s.th) * 0.3, s.y + 0.78, s.z + Math.cos(s.th) * 0.3); d.updateMatrix(); backs.setMatrixAt(i, d.matrix);
      // The tier under the seat reaches the floor.
      const H = s.y + 0.02;
      d.position.set(s.x, H / 2, s.z); d.scale.set(1.08, H / 0.5, 1); d.updateMatrix(); riser.setMatrixAt(i, d.matrix);
    });
    scene.add(riser, cushion, backs);
    // Seat lamps: one warm point on each seat back, lit by order (front rows first).
    const lp = new Float32Array(NS * 3), lo = new Float32Array(NS), ls = new Float32Array(NS);
    const rr = rng(7);
    seats.forEach((s, i) => { lp.set([s.x + Math.sin(s.th) * 0.36, s.y + 1.16, s.z + Math.cos(s.th) * 0.36], i * 3); lo[i] = s.o; ls[i] = rr(); });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('aO', new THREE.BufferAttribute(lo, 1)); lg.setAttribute('aS', new THREE.BufferAttribute(ls, 1));
    const lu = { uP: U(0), uPR: GU.uPR, uT: U(0), uC: U(col('#ffc27a')), uA: U(1) };
    const lamps = new THREE.Points(lg, smat({
      uniforms: lu, ...ADD,
      vertexShader: `attribute float aO,aS;uniform float uP,uPR,uT,uA;uniform vec3 uC;varying vec3 vC;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;float lit=smoothstep(aO,aO+.06,uP*1.08);
 float tw=.85+.15*sin(uT*1.3+aS*40.);gl_PointSize=(5.+lit*9.)*uPR*(22./max(4.,-mv.z));vC=uC*uA*(.07+lit*1.15*tw);}`,
      fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);a*=a;gl_FragColor=vec4(vC*a,a);}',
    }));
    lamps.frustumCulled = false; scene.add(lamps);

    // ---- beat 1: a grid of places on the stage floor ----
    const GX = 5, GZ = 3, gap = 1.25, places = [];
    for (let z = 0; z < GZ; z++) for (let x = 0; x < GX; x++) places.push(V3((x - (GX - 1) / 2) * gap, 0.62, -0.1 + z * gap * 0.82));
    const markT = canvasTex(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 7; g.strokeRect(22, 22, 84, 84); });
    const markM = new THREE.MeshBasicMaterial({ map: markT, ...ADD, color: col('#8a6a4a') });
    const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.78, 0.78), markM, places.length);
    places.forEach((p, i) => { d.position.copy(p); d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(1, 1, 1); d.updateMatrix(); marks.setMatrixAt(i, d.matrix); });
    scene.add(marks);
    // The strongest place: front and center, with a ring that lights when the light arrives.
    const best = places[2 + GX * 2];
    const ringT = canvasTex(256, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.stroke(); });
    const ringM = new THREE.MeshBasicMaterial({ map: ringT, ...ADD, color: col('#ffcf7a') });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), ringM);
    ring.rotation.x = -Math.PI / 2; ring.position.copy(best).add(V3(0, 0.005, 0)); scene.add(ring);
    // The path: a few deliberate moves across the grid, then the strong place.
    const route = [places[0], places[6], places[8], places[4 + GX], places[1 + GX * 2], best];
    const gold = glowSprite('#ffd08a', 2.1), goldHalo = glowSprite('#ff9d3c', 6);
    scene.add(gold, goldHalo);
    const goldAt = V3();

    let lastHop = -1;
    const stageAt = V3(0, 2.4, -1.5), gridAt = V3(0, 0.8, 0.9), target = V3(), camP = V3();
    // Beat 0: high behind the rows, the stage up and to the right of the words (above them
    // on a tall window). Beat 1: the camera orbits round behind the stage, to the speaker's
    // view: the grid in front, two hundred lit seats beyond it, the floor under the words.
    const placeFor = () => (view.portrait
      ? [{ az: 0.16, el: 0.66, dist: 46, nx: 0, ny: 0.4 }, { az: Math.PI - 0.2, el: 0.58, dist: 34, nx: 0, ny: 0.3 }]
      : [{ az: 0.52, el: 0.5, dist: 38, nx: 0.42, ny: 0.26 }, { az: Math.PI - 0.34, el: 0.4, dist: 22, nx: 0.34, ny: 0.06 }]);
    let place = placeFor();

    return {
      scene, camera,
      resize() { place = placeFor(); },
      // Day draws the room as ink on paper. The filmic curve is off then, so the print's
      // pre-inverted colors invert back exactly and the photograph reads true.
      setDay(on) { print.day(on); ctx.look.tone = on ? 0 : 1; },
      update(s) {
        const fill = s.k(0, 0.3, 3.6, E.io), b1 = s.e(1);
        lu.uP.value = fill + b1; lu.uT.value = s.t;
        // The photograph and its light step back for beat 1 (the camera passes behind them).
        const back = 1 - s.e(1, 0.04, 0.4);
        coneU.uA.value = (0.4 + 0.6 * s.k(0, 0, 1.2)) * (0.35 + 0.65 * back);
        spotGlow.material.opacity = (0.25 + 0.2 * s.k(0, 0, 1.2)) * back;
        print.fade(back, 0.7 + 0.3 * s.k(0, 0, 1.4));
        print.visible = back > 0.01; legM.opacity = back; legs[0].visible = legs[1].visible = legB.visible = back > 0.01;
        // Positioning: the light visits each place in turn, then holds on the strongest.
        const hop = s.k(1, 0.5, 4.3, E.lin) * (route.length - 1), hi = Math.min(route.length - 2, Math.floor(hop)), f = E.io3(hop - hi);
        const A = route[hi], B = route[hi + 1];
        goldAt.lerpVectors(A, B, f); goldAt.y = 0.95 + Math.sin(f * Math.PI) * 0.55;
        const onG = s.k(1, 0.1, 0.5) * (s.beat >= 1 ? 1 : 0);
        gold.position.copy(goldAt); goldHalo.position.copy(goldAt);
        gold.material.opacity = onG; goldHalo.material.opacity = onG * 0.5;
        const arrived = s.k(1, 4.2, 4.8);
        ringM.color.set('#ffcf7a').multiplyScalar(arrived * 1.1);
        markM.color.set('#8a6a4a').multiplyScalar(s.e(1, 0, 0.25) * (1 - 0.45 * arrived));
        if (s.beat >= 1 && Math.floor(hop) !== lastHop) { lastHop = Math.floor(hop); if (lastHop > 0) ctx.sfx('pop', { hi: lastHop === route.length - 1 }); }
        if (s.beat < 1) lastHop = -1;
        if (s.crossT(1, 4.3)) ctx.sfx('chime', { notes: [72, 76, 79] });
        // Camera, with a slow drift; on beat 1 it orbits (rising over the side as it goes).
        const o = s.e(1, 0, 0.8, E.io3), [P0, P1] = place;
        const az = lerp(P0.az, P1.az, o) + Math.sin(s.t * 0.05) * 0.04;
        const el = lerp(P0.el, P1.el, o) + Math.sin(o * Math.PI) * 0.22, dist = lerp(P0.dist, P1.dist, o);
        target.lerpVectors(stageAt, gridAt, o);
        camP.set(target.x + Math.sin(az) * Math.cos(el) * dist, target.y + Math.sin(el) * dist, target.z + Math.cos(az) * Math.cos(el) * dist);
        aimAt(camera, camP, target, lerp(P0.nx, P1.nx, o), lerp(P0.ny, P1.ny, o));
      },
    };
  },
};
