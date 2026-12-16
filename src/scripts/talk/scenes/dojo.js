/**
 * 02 · Claude Dojo. A warm night hall with a tatami floor, walked through one station per
 * beat, while a hundred small lights (the people) travel with the talk.
 *
 *   b0  the hundred lights come on in a ripple across the floor          ("100+ people")
 *   b1  49 lesson tiles rise as one staircase in belt colors, a film strip of 46 videos beside them
 *   b2  the group photo develops on an easel; seventy of the lights gather in rows in front of it
 *   b3  57 of those lights step into a grid and each lifts (all improved); a 40-tick dial fills
 *       from 15 to 30, the average score
 *   b4  an empty stage under one light, quiet, while the clip of the session plays beside it
 *   b5  the 15 terms of the rap on a slowly turning reel, through b6
 *
 * Counts are the story's own: 100 for "100+", 49, 46, 70 for "70+", 57, 15 to 30 of 40, 15.
 * Lifts are the same height for everyone, with only their timing varied: the story gives the
 * average, not anyone's score. The belt colors run as one continuous gradient, so no tier
 * boundaries are implied.
 */
import { THREE, E, V3, U, GU, ADD, PRE, col, clamp, lerp, rng } from '../core.js';
import { makeSky, makeMotes, canvasTex, cam, aim, smat, photoPrint, loadTex, glowSprite } from '../lib.js';
import { view } from '../engine.js';
import rap from '../../../data/rap.json';

// The rap's 15 terms, in its order.
const TERMS = rap.sections.filter((s) => s.term).map((s) => s.term);

const BELT = ['#f1ece1', '#f2cd4c', '#f0983c', '#4f9f58', '#3d76d1', '#7b4a27', '#161414'];
const N_PEOPLE = 100, N_ROOM = 70, N_ANSWERED = 57, N_LESSONS = 49, N_VIDEOS = 46, TICKS = 40, BEFORE = 15, AFTER = 30;

// Stations along the hall (x right, -z forward). The course climbs from right to left, so its
// low end sits clear of the words and its top (the black belt) stands above them.
const S0 = V3(12, 0, -4), S1a = V3(35, 0, -52), S1b = V3(3, 0, -61), PRINT = V3(15, 0, -124), DIAL = V3(14, 9.8, -188), GRID = V3(20.5, 0, -178), STAGE = V3(23, 0, -238), RING = V3(17.5, 3.6, -300);

/** Camera pose per beat: [position, look]. Wide windows put each subject right of the words; tall ones center it above them. */
function poses() {
  if (view.portrait) {
    // A phone sees a narrow slice, so the camera stands further back and centers each subject in
    // the band between the masthead and the words (or between a player and the words).
    return [
      [V3(12, 24, 36), V3(12, -4, -14)],
      [V3(19.5, 20, 9), V3(19.5, 1.8, -56)],
      [V3(15, 11, -90), V3(15, 1.2, -124)],
      [V3(19.5, 17, -136), V3(19.5, 1.6, -184)],
      [V3(22, 9.5, -207), V3(23, 4.2, -238)],
      [V3(17.5, 9.4, -281), V3(17.5, 3.9, -300)],
      [V3(17.5, 9.8, -281), V3(17.5, 5.2, -300)],
    ];
  }
  const w = view.asp > 1.9 ? 1 : 0;
  return [
    [V3(-11 - w * 3, 10.5, 27), V3(3 - w * 2, 1.2, -6)],
    [V3(17 - w * 3, 17.5, -13), V3(14 - w * 2, 4.6, -57)],
    [V3(-6 - w * 3, 7.6, -95), V3(7 - w * 2, 4.8, -124)],
    [V3(-4 - w * 3, 10.4, -150), V3(9.5 - w * 2, 6, -184)],
    [V3(-3 - w * 3, 8.6, -212), V3(10 - w * 2, 5.6, -244)],
    [V3(2 - w * 3, 10.4, -268), V3(11 - w * 2, 8.9, -300)],
    [V3(7 - w * 3, 8.2, -279), V3(25.5 - w * 2, 3.8, -300)],
  ];
}

// ---------- shaders ----------
const FLOOR_V = 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
// Tatami: blocks of two 1.8 by 3.6 mats, each block turned against its neighbors, with dark
// cloth borders, a faint straw grain, and warm pools of light where the stations stand.
const FLOOR_F = `varying vec3 vW;
uniform vec3 uBase,uLine,uWarm,uFog,uPaper,uInk;uniform float uDay,uFogD;uniform vec4 uPool[6];
void main(){
  vec2 p=vW.xz;vec2 q=p/3.6;vec2 bi=floor(q);vec2 bf=fract(q);
  float alt=mod(bi.x+bi.y,2.);
  float across=alt<.5?bf.x:bf.y;
  float dB=min(min(bf.x,1.-bf.x),min(bf.y,1.-bf.y))*3.6;
  float dS=abs(across-.5)*3.6;
  float d=min(dB,dS);float fw=fwidth(d);
  float line=1.-smoothstep(0.,fw*1.4+.012,d-.015);
  float longEdge=min(dS,min(across,1.-across)*3.6);
  float heri=1.-smoothstep(.07,.11+fw,longEdge);
  float dist=length(vW-cameraPosition);
  float straw=(.5+.5*sin((alt<.5?bf.y:bf.x)*3.6*55.))*(1.-smoothstep(4.,30.,dist));
  float pool=0.;for(int i=0;i<6;i++){vec2 d2=p-uPool[i].xy;pool+=uPool[i].w*exp(-dot(d2,d2)/uPool[i].z);}
  vec3 c=uBase*(1.+.07*straw);c=mix(c,uBase*.45,heri*.8);
  c+=uWarm*pool*.38;
  float near=exp(-dist*.022);
  c+=uLine*line*(.07+.16*near+pool*.85);
  float fog=1.-exp(-dist*uFogD);c=mix(c,uFog,fog);
  vec3 dc=mix(uPaper,uInk,clamp(line*.5+heri*.1+straw*.03,0.,1.)*(1.-fog));
  gl_FragColor=vec4(mix(c,dc,uDay),1.);
}`;

const LIGHT_V = `attribute float aG,aS;uniform float uPR,uSize;varying float vG;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uSize*aS*uPR*40./max(.5,-mv.z);vG=aG;}`;
const LIGHT_F = `uniform vec3 uC,uCore,uInk;uniform float uDay,uHalo;varying float vG;
void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
  float core=smoothstep(.26,.04,d);float halo=exp(-d*d*5.)*uHalo;float a=clamp(core+halo,0.,1.)*min(vG,1.);
  if(uDay>.5){float ink=smoothstep(.46,.3,d)*clamp(vG*1.2,0.,1.)*uHalo*1.6;ink=clamp(ink,0.,.92);gl_FragColor=vec4(uInk*ink,ink);}
  else gl_FragColor=vec4((uCore*core*1.5+uC*halo)*vG,a);}`;

const TILE_V = `attribute float aI;attribute vec3 aCol;uniform float uP,uN;varying vec3 vN,vCol,vW;varying vec2 vUv;varying float vK;
void main(){float k=clamp((uP*(uN+9.)-aI)/9.,0.,1.);k=k*k*(3.-2.*k);
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);w.y-=(1.-k)*(3.+aI*.06);
  vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vCol=aCol;vUv=uv;vK=k;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TILE_F = `uniform vec3 uKey,uKeyCol,uAmb,uRim,uFog,uPaper,uInk;uniform float uDay,uFogD,uA;varying vec3 vN,vCol,vW;varying vec2 vUv;varying float vK;
void main(){if(vK<.01)discard;vec3 n=normalize(vN);float dif=max(dot(n,normalize(uKey)),0.);
  vec3 c=vCol*(uAmb+uKeyCol*dif);
  float e=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));float rim=1.-smoothstep(0.,.08,e);
  float dark=1.-clamp(dot(vCol,vec3(.4)),0.,1.);c+=uRim*rim*(.55+1.1*dark);
  float fog=1.-exp(-length(vW-cameraPosition)*uFogD);c=mix(c,uFog,fog);
  vec3 dc=mix(vCol*(.8+.3*dif),uInk,rim*.55);dc=mix(dc,uPaper,fog);
  gl_FragColor=vec4(mix(c,dc,uDay),vK*uA);}`;

const TICK_V = `attribute float aI;uniform float uBase,uFill;varying float vL,vB;
void main(){float lit=clamp(uFill-aI,0.,1.);vB=aI<uBase?1.:0.;vL=aI<uBase?.62:mix(.07,1.45,lit);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const TICK_F = `uniform vec3 uGold,uDim,uInk;uniform float uA,uDay;varying float vL,vB;
void main(){vec3 c=mix(uGold,uDim,vB)*vL*uA;if(uDay>.5){float a=clamp(vL,0.,1.)*uA;gl_FragColor=vec4(uInk*a,a);}else gl_FragColor=vec4(c,1.);}`;

// The terms on a reel: a ring turning about a level axis, so every word stays level and readable
// as it comes round to the front, and folds away over the top and under the bottom.
const RING_V = `attribute float aI,aAsp,aW;uniform float uRot,uR,uH,uA,uN,uRows;uniform vec3 uC;varying vec2 vUv;varying float vA,vF;
void main(){float ang=uRot-aI/uN*6.2831853;float cs=cos(ang),sn=sin(ang);
  vec3 c=uC+vec3(0.,sn*uR,cs*uR);vec4 mv=viewMatrix*vec4(c,1.);
  float sz=uH*mix(.8,1.,max(cs,0.));mv.xy+=vec2(position.x*aAsp,position.y*max(cs,.04))*sz;gl_Position=projectionMatrix*mv;
  vUv=vec2((position.x+.5)*aW,(uRows-1.-aI+position.y+.5)/uRows);vA=uA*smoothstep(.04,.62,cs);vF=smoothstep(.93,.995,cs);}`;
const RING_F = `uniform sampler2D map;uniform vec3 uCol,uHot,uInk;uniform float uDay;varying vec2 vUv;varying float vA,vF;
void main(){float a=texture2D(map,vUv).a*vA;if(a<.004)discard;vec3 c=mix(uCol,uHot,vF)*(1.+.5*vF);gl_FragColor=uDay>.5?vec4(uInk*a,a):vec4(c*a,a);}`;

const STRIP_V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const STRIP_F = `uniform sampler2D map;uniform float uP,uA,uDay;uniform vec3 uGlow,uPaper;varying vec2 vUv;
void main(){float x=1.-vUv.x;if(x>uP)discard;vec4 t=texture2D(map,vUv);float head=exp(-abs(x-uP)*90.)*step(uP,.998);
  vec3 c=t.rgb+uGlow*head*1.5;float a=t.a*uA;
  vec3 dc=mix(uPaper,t.rgb*.9,.85);gl_FragColor=vec4(mix(c,dc,uDay)*a,a);}`;

export default {
  id: 'dojo', title: 'Claude Dojo',
  look: { bg: '#070509', tone: 1, exp: 1.05, bloom: [0.72, 0.55, 0.72], grain: 0.03, vig: 0.42 },
  music: 'warm', enterWith: 'wipe', enterDur: 1.3, day: 'pencil',
  beats: [
    { dur: 3 },
    { dur: 3.2 },
    { dur: 3.6, sfx: 'shutter' },
    { dur: 3.6 },
    { dur: 2.8 },
    { dur: 3.2, sfx: 'chime', sfxo: { notes: [74, 79, 83] } },
    { dur: 2.4 },
  ],
  create(ctx) {
    const low = view.tier === 'low';
    const scene = new THREE.Scene();
    const r = rng(46);
    const uDay = U(0);
    const BG = col('#070509'), PAPER = col('#f3efe6'), INK = col('#3a2a1c'), FOG = col('#0a0708');

    // ----- the hall -----
    const sky = makeSky({ top: '#040306', mid: '#1c1009', bot: '#050307', sunSize: 0, glow: 2.2, sunCol: '#3a1d0c', sun: V3(0, 0.02, -1), haze: 0.04 });
    scene.add(sky);
    const pools = [V3(S0.x, S0.z, 150), V3(18, -52, 190), V3(PRINT.x, PRINT.z + 4, 110), V3(GRID.x, GRID.z, 120), V3(RING.x, RING.z + 2, 120), V3(STAGE.x, STAGE.z, 40)];
    const poolU = pools.map((p) => new THREE.Vector4(p.x, p.y, p.z, 0));
    const floorU = { uBase: U(col('#120c08')), uLine: U(col('#8f5d2c')), uWarm: U(col('#ff9a4a')), uFog: U(FOG), uPaper: U(PAPER), uInk: U(col('#7a6a58')), uDay, uFogD: U(0.0085), uPool: U(poolU) };
    const floorG = new THREE.PlaneGeometry(260, 520, 1, 1); floorG.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorG, smat({ uniforms: floorU, vertexShader: FLOOR_V, fragmentShader: FLOOR_F }));
    floor.position.set(12, 0, -150);
    scene.add(floor);

    // Pillars down both sides, each with a lantern: the hall's depth, as the camera walks.
    const PIL = [];
    for (let z = 34; z > -340; z -= 27) { PIL.push(V3(-24, 0, z)); PIL.push(V3(50, 0, z - 13)); }
    const pilM = new THREE.MeshBasicMaterial({ color: '#0b0705' });
    const pil = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 26, 1.1), pilM, PIL.length);
    const dm = new THREE.Object3D();
    PIL.forEach((p, i) => { dm.position.set(p.x, 13, p.z); dm.updateMatrix(); pil.setMatrixAt(i, dm.matrix); });
    scene.add(pil);
    const lantG = new THREE.BufferGeometry();
    lantG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PIL.flatMap((p) => [p.x + (p.x < 0 ? 1.2 : -1.2), 10.5, p.z])), 3));
    lantG.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(PIL.length).fill(0.75), 1));
    lantG.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(PIL.length).fill(14), 1));
    const lantU = { uPR: GU.uPR, uSize: U(1), uC: U(col('#ff9a4a')), uCore: U(col('#ffd9a0')), uInk: U(INK), uDay, uHalo: U(0.75) };
    const lanterns = new THREE.Points(lantG, smat({ uniforms: lantU, ...ADD, vertexShader: LIGHT_V, fragmentShader: LIGHT_F }));
    lanterns.frustumCulled = false;
    scene.add(lanterns);
    const motes = makeMotes(low ? 380 : 900, { box: V3(84, 22, 430), color: '#ffcf96', color2: '#ff9d5c', size: 1.6, fall: 0.05, swirl: 0.5, seed: 9 });
    motes.position.set(12, 11, -140);
    scene.add(motes);

    // ----- the people: one set of lights that travels the whole scene -----
    const F0 = [], F2 = [], F3 = [], J = new Float32Array(N_PEOPLE), J3 = new Float32Array(N_PEOPLE), RD = new Float32Array(N_PEOPLE), FL = new Float32Array(N_PEOPLE);
    for (let i = 0; i < N_PEOPLE; i++) {
      // A sunflower spiral: even spacing without a grid, wider than deep.
      const t = Math.sqrt((i + 0.5) / N_PEOPLE), a = i * 2.39996323;
      const p = V3(S0.x + Math.cos(a) * t * 14 + (r() - 0.5) * 0.7, 0.62, S0.z + Math.sin(a) * t * 8.5 + (r() - 0.5) * 0.7);
      F0.push(p); RD[i] = Math.hypot(p.x - S0.x, (p.z - S0.z) * 1.4); J[i] = r(); J3[i] = r(); FL[i] = r() * 50;
    }
    // Seventy stand in two arcs in front of the group photo, the way a group stands for one.
    const PRINT_YAW = -0.32, cy = Math.cos(PRINT_YAW), sy = Math.sin(PRINT_YAW);
    for (let i = 0; i < N_PEOPLE; i++) {
      if (i >= N_ROOM) { F2.push(F0[i]); continue; }
      const row = i < 35 ? 0 : 1, k = (i % 35) / 34, ang = lerp(-0.95, 0.95, k) + (row ? 0.025 : 0);
      const rad = row ? 10.4 : 8.2;
      const lx = Math.sin(ang) * rad, lz = -3.4 + Math.cos(ang) * rad;
      F2.push(V3(PRINT.x + lx * cy + lz * sy, 0.62, PRINT.z - lx * sy + lz * cy));
    }
    // Fifty-seven answered the rating both times: a grid of 3 rows of 19, no order implied.
    for (let i = 0; i < N_PEOPLE; i++) {
      if (i >= N_ANSWERED) { F3.push(F2[i]); continue; }
      const row = Math.floor(i / 19), c = i % 19;
      F3.push(V3(GRID.x - 8.55 + c * 0.95 + row * 0.32, 0.62, GRID.z + 1.6 - row * 1.6));
    }
    const pos = new Float32Array(N_PEOPLE * 3), glow = new Float32Array(N_PEOPLE), size = new Float32Array(N_PEOPLE).fill(1);
    const pg = new THREE.BufferGeometry();
    const posA = new THREE.BufferAttribute(pos, 3), glowA = new THREE.BufferAttribute(glow, 1);
    posA.setUsage(THREE.DynamicDrawUsage); glowA.setUsage(THREE.DynamicDrawUsage);
    pg.setAttribute('position', posA); pg.setAttribute('aG', glowA); pg.setAttribute('aS', new THREE.BufferAttribute(size, 1));
    const peopleU = { uPR: GU.uPR, uSize: U(10), uC: U(col('#ff9f52')), uCore: U(col('#fff0d2')), uInk: U(col('#5b3514')), uDay, uHalo: U(0.62) };
    const people = new THREE.Points(pg, smat({ uniforms: peopleU, ...ADD, vertexShader: LIGHT_V, fragmentShader: LIGHT_F }));
    people.frustumCulled = false;
    scene.add(people);
    // Their glow on the mats.
    const shadowPos = new Float32Array(N_PEOPLE * 3), shadowA = new THREE.BufferAttribute(shadowPos, 3);
    shadowA.setUsage(THREE.DynamicDrawUsage);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', shadowA); sg.setAttribute('aG', glowA); sg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N_PEOPLE).fill(3.4), 1));
    const shadowU = { uPR: GU.uPR, uSize: U(8), uC: U(col('#ff8a3d')), uCore: U(col('#000000')), uInk: U(col('#d9cbb6')), uDay, uHalo: U(0.16) };
    const pools2 = new THREE.Points(sg, smat({ uniforms: shadowU, ...ADD, vertexShader: LIGHT_V, fragmentShader: LIGHT_F }));
    pools2.frustumCulled = false;
    scene.add(pools2);
    // Stems for the 57: how far each one lifted (the same for all).
    const stemM = new THREE.MeshBasicMaterial({ color: col('#ffb468'), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const stems = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1, 0.06), stemM, N_ANSWERED);
    stems.frustumCulled = false;
    scene.add(stems);

    // ----- b1: the course -----
    const dir = S1b.clone().sub(S1a); const len = dir.length(); dir.normalize();
    const stepLen = len / (N_LESSONS - 1), yaw = -Math.atan2(dir.z, dir.x);
    const beltColor = (t) => {
      const f = t * (BELT.length - 1), i = Math.min(BELT.length - 2, Math.floor(f));
      return col(BELT[i]).lerp(col(BELT[i + 1]), f - i);
    };
    const tileG = new THREE.BoxGeometry(stepLen * 0.88, 0.3, 3.8);
    const tileI = new Float32Array(N_LESSONS), tileC = new Float32Array(N_LESSONS * 3);
    const tileU = { uP: U(0), uN: U(N_LESSONS), uKey: U(V3(-0.4, 1, 0.55)), uKeyCol: U(col('#ffcf9a').multiplyScalar(0.95)), uAmb: U(col('#3a2a22')), uRim: U(col('#ffb25c').multiplyScalar(0.9)), uFog: U(FOG), uPaper: U(PAPER), uInk: U(col('#2b2018')), uDay, uFogD: U(0.0085), uA: U(1) };
    const tiles = new THREE.InstancedMesh(tileG, smat({ uniforms: tileU, vertexShader: TILE_V, fragmentShader: TILE_F, transparent: true }), N_LESSONS);
    for (let i = 0; i < N_LESSONS; i++) {
      const p = S1a.clone().addScaledVector(dir, i * stepLen);
      dm.position.set(p.x, 0.45 + i * 0.27, p.z); dm.rotation.set(0, yaw, 0); dm.updateMatrix(); tiles.setMatrixAt(i, dm.matrix);
      tileI[i] = i; const c = beltColor(i / (N_LESSONS - 1)); tileC.set([c.r, c.g, c.b], i * 3);
    }
    tileG.setAttribute('aI', new THREE.InstancedBufferAttribute(tileI, 1));
    tileG.setAttribute('aCol', new THREE.InstancedBufferAttribute(tileC, 3));
    tiles.frustumCulled = false;
    scene.add(tiles);
    const topTile = S1a.clone().addScaledVector(dir, len).setY(0.45 + (N_LESSONS - 1) * 0.27 + 1.4);
    // The film strip: 46 frames on one ribbon, lower and in front of the stairs.
    const FW = 64, FH = 60, GAP = 10, SH = 108;
    const stripTex = canvasTex(N_VIDEOS * (FW + GAP) + GAP, SH, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(24,15,10,0.92)'; g.fillRect(0, 0, w, h);
      for (let x = 6; x < w; x += 18) { g.fillStyle = 'rgba(255,214,160,0.5)'; g.fillRect(x, 6, 9, 7); g.fillRect(x, h - 13, 9, 7); }
      for (let i = 0; i < N_VIDEOS; i++) {
        const x = GAP + i * (FW + GAP), y = (h - FH) / 2;
        const gr = g.createLinearGradient(x, y, x + FW, y + FH);
        const v = 0.75 + 0.25 * Math.sin(i * 1.7);
        gr.addColorStop(0, `rgba(255,${Math.round(190 * v)},${Math.round(120 * v)},1)`); gr.addColorStop(1, `rgba(${Math.round(210 * v)},${Math.round(120 * v)},70,1)`);
        g.fillStyle = gr; g.fillRect(x, y, FW, FH);
        g.fillStyle = 'rgba(40,20,10,0.55)'; g.beginPath(); g.moveTo(x + FW * 0.42, y + FH * 0.32); g.lineTo(x + FW * 0.42, y + FH * 0.68); g.lineTo(x + FW * 0.64, y + FH * 0.5); g.closePath(); g.fill();
      }
    });
    stripTex.anisotropy = 8;
    // Long and thin, as a strip of 46 frames is; its length over its height matches the drawing.
    const A = V3(33.5, 0.75, -45.5), B = V3(8.5, 4.9, -52.5), sh = A.distanceTo(B) / ((N_VIDEOS * (FW + GAP) + GAP) / SH);
    const stripG = new THREE.BufferGeometry();
    stripG.setAttribute('position', new THREE.BufferAttribute(new Float32Array([A.x, A.y - sh / 2, A.z, B.x, B.y - sh / 2, B.z, B.x, B.y + sh / 2, B.z, A.x, A.y + sh / 2, A.z]), 3));
    // The strip runs from its low end (A, at the right) up to B; u reads left to right on screen.
    stripG.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0, 0, 1, 1, 1]), 2));
    stripG.setIndex([0, 1, 2, 0, 2, 3]);
    const stripU = { map: U(stripTex), uP: U(0), uA: U(1), uDay, uGlow: U(col('#ffd7a0')), uPaper: U(PAPER) };
    const strip = new THREE.Mesh(stripG, smat({ uniforms: stripU, ...PRE, side: THREE.DoubleSide, vertexShader: STRIP_V, fragmentShader: STRIP_F }));
    scene.add(strip);
    const stripEnd = B.clone().add(V3(-0.6, -1.7, 0.4));

    // ----- b2: the group photo on an easel -----
    const groupPrint = photoPrint(loadTex(ctx.img('dojo-group') || ''), { aspect: 1440 / 1080, h: 9.4, warm: 0.3 });
    groupPrint.position.set(PRINT.x, 6.6, PRINT.z);
    groupPrint.rotation.y = PRINT_YAW;
    const easelM = new THREE.MeshBasicMaterial({ color: '#1a120c' });
    const easel = [-3.2, 3.2].map((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 7, 0.22), easelM); l.position.set(x, -4.2, -0.25); return l; });
    groupPrint.add(...easel);
    scene.add(groupPrint);
    groupPrint.updateMatrixWorld(true);
    const gw = groupPrint.pw / 2, gh = groupPrint.ph / 2;
    const groupCorners = [V3(-gw, -gh, 0.02), V3(gw, -gh, 0.02), V3(gw, gh, 0.02), V3(-gw, gh, 0.02)].map((v) => v.applyMatrix4(groupPrint.matrixWorld));
    const groupTagAt = V3(PRINT.x, 6.6 + groupPrint.h / 2 + 1.3, PRINT.z);
    // Warm light behind the easel.
    const halo = glowSprite('#ff7a2a', 30);
    halo.position.set(PRINT.x + 1, 7.5, PRINT.z - 4);
    halo.material.opacity = 0;
    scene.add(halo);

    // ----- b3: the dial of 40 ticks -----
    const tickG = new THREE.BoxGeometry(0.16, 1.15, 0.08);
    const tickI = new Float32Array(TICKS);
    const tickU = { uBase: U(BEFORE), uFill: U(BEFORE), uGold: U(col('#ffc37a')), uDim: U(col('#c77a3a')), uInk: U(INK), uA: U(0), uDay };
    const ticks = new THREE.InstancedMesh(tickG, smat({ uniforms: tickU, ...ADD, vertexShader: TICK_V, fragmentShader: TICK_F }), TICKS);
    const SWEEP = Math.PI * 1.5, A0 = Math.PI * 1.25, DR = 5.6;
    // Ticks are laid out around the dial's own center; the dial turns to face the camera.
    const tickLocal = (i, rad = DR) => { const a = A0 - (SWEEP * (i + 0.5)) / TICKS; return V3(Math.cos(a) * rad, Math.sin(a) * rad, 0); };
    for (let i = 0; i < TICKS; i++) {
      const a = A0 - (SWEEP * (i + 0.5)) / TICKS;
      dm.position.copy(tickLocal(i)); dm.rotation.set(0, 0, a - Math.PI / 2); dm.updateMatrix(); ticks.setMatrixAt(i, dm.matrix); tickI[i] = i;
    }
    tickG.setAttribute('aI', new THREE.InstancedBufferAttribute(tickI, 1));
    ticks.frustumCulled = false;
    ticks.position.copy(DIAL);
    scene.add(ticks);
    const t15At = V3(), t30At = V3(), t40At = V3(), avgAt = V3(), t57At = V3();
    const L15 = tickLocal(BEFORE - 1, DR + 1.6), L30 = tickLocal(AFTER - 1, DR + 1.6), L40 = tickLocal(TICKS - 1, DR + 1.25).add(V3(0.9, -0.2, 0)), LAVG = V3(0, -0.1, 0);

    // ----- b4: an empty stage under one light, while the clip of the session plays -----
    const daisM = new THREE.MeshBasicMaterial({ color: '#2a1a0f', transparent: true, opacity: 0 });
    const dais = new THREE.Mesh(new THREE.BoxGeometry(9, 0.55, 5.2), daisM);
    dais.position.set(STAGE.x, 0.27, STAGE.z);
    dais.rotation.y = -0.3;
    const daisEdgeM = new THREE.LineBasicMaterial({ color: col('#ffb468'), transparent: true, opacity: 0 });
    const daisEdge = new THREE.LineSegments(new THREE.EdgesGeometry(dais.geometry), daisEdgeM);
    dais.add(daisEdge);
    scene.add(dais);
    // A cone of light from above: brightest at the top, fading toward the floor.
    const coneU = { uA: U(0), uC: U(col('#ffb873')), uDay };
    const coneG = new THREE.ConeGeometry(4.6, 13, 48, 1, true);
    const cone = new THREE.Mesh(coneG, smat({
      uniforms: coneU, ...ADD, side: THREE.DoubleSide,
      vertexShader: 'varying float vY;varying vec3 vN,vV;void main(){vY=position.y/13.+.5;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uA,uDay;uniform vec3 uC;varying float vY;varying vec3 vN,vV;void main(){float f=1.-abs(dot(vN,vV));float a=uA*pow(vY,1.6)*(.25+.75*f)*.42;if(uDay>.5)discard;gl_FragColor=vec4(uC*a,a);}',
    }));
    cone.position.set(STAGE.x, 6.5 + 0.55, STAGE.z);
    scene.add(cone);

    // ----- b5 and b6: the 15 terms on a turning ring -----
    const ROWS = 16, RW = 1024, RH = 128;
    const widths = new Float32Array(TERMS.length);
    const atlas = canvasTex(RW, ROWS * RH, () => {});
    const drawAtlas = () => {
      const g = atlas.g;
      g.clearRect(0, 0, RW, ROWS * RH);
      g.font = '300 76px "Unbounded Deck", Unbounded, system-ui, sans-serif'; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
      TERMS.forEach((t, i) => { const w = Math.min(RW - 24, g.measureText(t).width + 40); widths[i] = w; g.fillText(t, 20, i * RH + RH / 2 + 4); });
      atlas.needsUpdate = true;
    };
    drawAtlas();
    const quad = new THREE.PlaneGeometry(1, 1), ringG = new THREE.InstancedBufferGeometry();
    ringG.index = quad.index; ringG.setAttribute('position', quad.attributes.position); ringG.setAttribute('uv', quad.attributes.uv);
    const aI = new Float32Array(TERMS.length).map((_, i) => i), aAsp = new Float32Array(TERMS.length), aW = new Float32Array(TERMS.length);
    const setWidths = () => { for (let i = 0; i < TERMS.length; i++) { aAsp[i] = widths[i] / RH; aW[i] = widths[i] / RW; } ringG.attributes.aAsp && (ringG.attributes.aAsp.needsUpdate = true, ringG.attributes.aW.needsUpdate = true); };
    setWidths();
    ringG.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 1));
    ringG.setAttribute('aAsp', new THREE.InstancedBufferAttribute(aAsp, 1));
    ringG.setAttribute('aW', new THREE.InstancedBufferAttribute(aW, 1));
    ringG.instanceCount = TERMS.length;
    const REEL_R = 3.5;
    const ringU = { map: U(atlas), uRot: U(0), uR: U(REEL_R), uH: U(1.0), uA: U(0), uN: U(TERMS.length), uRows: U(ROWS), uC: U(RING), uCol: U(col('#f3dcc0')), uHot: U(col('#ffc27a')), uInk: U(col('#2b1d12')), uDay };
    const terms = new THREE.Mesh(ringG, smat({ uniforms: ringU, ...ADD, vertexShader: RING_V, fragmentShader: RING_F }));
    terms.frustumCulled = false;
    scene.add(terms);
    // If the display face was not ready when this scene was built, draw the words again once it is.
    if (document.fonts && !document.fonts.check('300 76px "Unbounded Deck"')) document.fonts.ready.then(() => { drawAtlas(); setWidths(); });
    // Two short rules either side of the front, where each term comes round.
    const ringLineM = new THREE.MeshBasicMaterial({ color: col('#ff9f52'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const sgn of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.025, 0.025), ringLineM); m.position.set(RING.x + sgn * 5.6, RING.y, RING.z + REEL_R); scene.add(m); }
    // The count sits beside the front of the reel, clear of the players above it.
    const termsTagAt = V3();
    // On a phone the 57 tag sits over the middle of the grid, so the narrow frame does not cut it.
    const placeTermsTag = () => {
      termsTagAt.set(RING.x + 7.4, RING.y, RING.z + REEL_R);
      if (view.portrait) t57At.set(GRID.x, 3.9, GRID.z - 2.6); else t57At.set(GRID.x + 4.6, 3.6, GRID.z - 2.2);
    };
    placeTermsTag();

    // ----- chrome -----
    const tag = (t, c = 'tag--chip') => ctx.tag(t, c);
    const tags = {
      lessons: tag('49 LESSONS'), videos: tag('46 VIDEOS'), july: tag('JULY 2026 · TWO DAYS · 70+ PEOPLE'),
      t15: tag('15', 'tag--big tag--gold'), t30: tag('30', 'tag--big tag--gold'), t40: tag('OUT OF 40', 'tag--l'), avg: tag('AVERAGE SCORE'), t57: tag('57 PEOPLE · ALL IMPROVED'),
      terms: tag('15 TERMS', 'tag--chip tag--l'),
    };
    const sel = ctx.sel();
    const place = (t, p, a, camera) => {
      if (a <= 0.001) { t.alpha(0); return; }
      const q = ctx.toScreen(p, camera);
      if (q.z > 1 || q.x < -200 || q.x > view.w + 200) { t.alpha(0); return; }
      t.set(q.x, q.y).alpha(a);
    };

    // ----- camera -----
    const camera = cam(42, V3(0, 10, 30), V3(0, 2, 0), 0.1, 900);
    let P = poses();
    const p = V3(), l = V3();
    const lerpPose = (k, pose) => { p.lerp(pose[0], k); l.lerp(pose[1], k); };
    /** Turn the dial toward where the camera stands for beat 3, and put its labels where its ticks are. */
    const orientDial = () => {
      const c = P[3][0];
      ticks.rotation.y = Math.atan2(c.x - DIAL.x, c.z - DIAL.z) * 0.8;
      ticks.updateMatrixWorld(true);
      t15At.copy(L15).applyMatrix4(ticks.matrixWorld); t30At.copy(L30).applyMatrix4(ticks.matrixWorld);
      t40At.copy(L40).applyMatrix4(ticks.matrixWorld); avgAt.copy(LAVG).applyMatrix4(ticks.matrixWorld);
    };
    orientDial();
    /** A tag's opacity: up between a0 and a1 seconds into beat b, gone as beat b + 1 begins. */
    const inBeat = (s, b, a0, a1) => s.k(b, a0, a1) * (1 - s.e(b + 1, 0, 0.25));
    const LIFT_DUR = 3.6;

    const setDay = (on) => {
      uDay.value = on ? 1 : 0;
      sky.u.uPencil.value = on ? 1 : 0;
      ctx.look.bg.copy(on ? PAPER : BG);
      for (const m of [people.material, lanterns.material, pools2.material, terms.material, ticks.material]) {
        Object.assign(m, on ? { blending: PRE.blending, blendSrc: PRE.blendSrc, blendDst: PRE.blendDst } : { blending: ADD.blending, blendSrc: ADD.blendSrc, blendDst: ADD.blendDst });
      }
      pools2.visible = !on; halo.visible = !on; motes.visible = !on; lanterns.visible = true;
      pilM.color.set(on ? '#cfc6b6' : '#0b0705');
      easelM.color.set(on ? '#8a7a66' : '#1a120c');
      daisM.color.set(on ? '#e4dccd' : '#2a1a0f'); daisEdgeM.color.set(on ? '#3a2a1c' : '#ffb468');
      stemM.blending = on ? THREE.NormalBlending : THREE.AdditiveBlending; stemM.color.set(on ? '#5b3514' : '#ffb468');
      ringLineM.blending = on ? THREE.NormalBlending : THREE.AdditiveBlending; ringLineM.color.set(on ? '#5b3514' : '#ff9f52');
      for (const m of [people.material, lanterns.material, pools2.material, terms.material, ticks.material, stemM, ringLineM]) m.needsUpdate = true;
    };

    const glowRow = new Float32Array(N_PEOPLE);
    return {
      scene, camera, setDay,
      resize() { P = poses(); orientDial(); placeTermsTag(); },
      update(s) {
        const t = s.t;
        // Camera: walk the hall, one station per beat, with a slow drift.
        p.copy(P[0][0]); l.copy(P[0][1]);
        for (let b = 1; b < 7; b++) lerpPose(s.e(b, 0, 1, E.io3), P[b]);
        p.x += Math.sin(t * 0.11) * 0.7; p.y += Math.sin(t * 0.17) * 0.25;
        aim(camera, p, l); sky.follow(camera);

        // Light pools on the floor follow the stations in turn.
        const w0 = 1 - s.e(1, 0, 0.6), w1 = s.e(1) * (1 - s.e(2, 0, 0.6)), w2 = s.e(2) * (1 - s.e(3, 0, 0.6)), w3 = s.e(3) * (1 - s.e(4, 0, 0.6)), w5 = s.e(5);
        poolU[0].w = 0.55 * w0 * s.k(0, 0.9, 2.6); poolU[1].w = 0.5 * w1; poolU[2].w = 0.75 * w2; poolU[3].w = 0.55 * w3; poolU[4].w = 0.5 * w5;

        // The people.
        // Once the camera walks on to the course, the field it left behind settles low.
        const R0 = s.k(0, 0.9, 2.9, E.io) * 17, e1 = s.e(1), e2 = s.p[2], e3 = s.p[3], t3 = s.beat >= 3 ? s.since[3] : 0;
        for (let i = 0; i < N_PEOPLE; i++) {
          let x = F0[i].x, y = F0[i].y, z = F0[i].z, g;
          const on = clamp((R0 - RD[i]) / 2.2);
          g = (0.09 + 0.95 * on * on) * (1 - 0.65 * e1);
          if (e2 > 0 && i < N_ROOM) {
            const k = E.io3(clamp(e2 * 1.7 - J[i] * 0.7));
            x = lerp(x, F2[i].x, k); z = lerp(z, F2[i].z, k); y += Math.sin(k * Math.PI) * (3 + J[i] * 3);
            g = lerp(g, 1.12, k);
          } else if (e2 > 0) g *= 1 - 0.55 * e2;
          if (e3 > 0 && i < N_ANSWERED) {
            const k = E.io3(clamp(e3 * 1.7 - J3[i] * 0.7));
            x = lerp(x, F3[i].x, k); z = lerp(z, F3[i].z, k); y += Math.sin(k * Math.PI) * (2.5 + J3[i] * 2.5);
            // Each one lifts once it has arrived: the same height for all, only the moment differs.
            const arrive = (LIFT_DUR * (1 + 0.7 * J3[i])) / 1.7;
            const lift = E.out3(clamp((t3 - arrive - 0.15) / 0.8));
            y += lift * 1.6;
            g = lerp(g, 0.5, k) + lift * 0.85;
            glowRow[i] = lift;
          } else if (e3 > 0 && i < N_ROOM) g *= 1 - 0.4 * e3;
          g *= 0.92 + 0.08 * Math.sin(t * 2.3 + FL[i]);
          pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
          shadowPos[i * 3] = x; shadowPos[i * 3 + 1] = 0.05; shadowPos[i * 3 + 2] = z;
          glow[i] = g;
        }
        posA.needsUpdate = true; glowA.needsUpdate = true; shadowA.needsUpdate = true;
        // Stems under the 57, as tall as the lift.
        const showStems = e3 > 0.05;
        stems.visible = showStems;
        if (showStems) {
          for (let i = 0; i < N_ANSWERED; i++) {
            const h = Math.max(0.001, glowRow[i] * 1.6);
            dm.position.set(pos[i * 3], 0.62 + h / 2, pos[i * 3 + 2]); dm.rotation.set(0, 0, 0); dm.scale.set(1, h, 1); dm.updateMatrix();
            stems.setMatrixAt(i, dm.matrix);
          }
          dm.scale.set(1, 1, 1);
          stems.instanceMatrix.needsUpdate = true;
          stemM.opacity = 0.5 * clamp(e3 * 2);
        }

        // b1: the stairs rise, the strip unrolls. Each station fades as the camera walks past it,
        // so the walk between stations never pushes a set through the frame.
        tileU.uP.value = s.k(1, 0.5, 2.9, E.io);
        tileU.uA.value = 1 - s.e(2, 0, 0.32);
        stripU.uP.value = s.k(1, 0.9, 3.1, E.io);
        stripU.uA.value = 1 - s.e(2, 0, 0.32);
        tiles.visible = strip.visible = s.p[1] > 0.001 && s.e(2, 0, 0.32) < 0.999;

        // b2: the photo develops on its easel.
        const dev = s.k(2, 0.7, 2.9, E.io);
        const gone = s.e(3, 0.04, 0.38);
        groupPrint.u.uDev.value = s.beat >= 2 ? dev : 0;
        groupPrint.fade(clamp(s.e(2, 0, 0.35) * 1.2) * (1 - gone), 1);
        // Keep the white border from flaring under bloom; the picture itself stays true.
        groupPrint.card.color.setScalar(uDay.value ? 0.93 : 0.5 * (0.5 + 0.5 * dev));
        // An undeveloped print is plain white paper; at night keep it from flaring until the picture comes up.
        groupPrint.u.uLit.value = uDay.value ? 1 : 0.92 * (0.25 + 0.75 * dev);
        groupPrint.visible = s.p[2] > 0.001 && gone < 0.999;
        halo.material.opacity = 0.26 * s.e(2) * (1 - gone) * dev;

        // b3: the dial.
        tickU.uA.value = s.e(3, 0.1, 0.6) * (1 - s.e(4, 0, 0.42));
        ticks.visible = s.p[3] > 0.001 && s.e(4, 0, 0.42) < 0.999;
        tickU.uFill.value = BEFORE + (AFTER - BEFORE) * s.k(3, 1.3, 3.3, E.io3);

        // b4: the stage light comes up, and goes before the camera walks past it.
        const st = s.k(4, 0.3, 1.6, E.io) * (1 - s.e(5, 0, 0.3));
        coneU.uA.value = st; daisEdgeM.opacity = 0.7 * st; poolU[5].w = 1.1 * st;
        // The dais exists only around its own beat: unlit, far off, it would read as a stray mark on paper.
        const daisA = s.e(4, 0, 0.35) * (1 - s.e(5, 0, 0.3));
        daisM.opacity = daisA; dais.visible = daisA > 0.001; cone.visible = st > 0.001;

        // b5: the terms turn.
        // The reel spins in and settles with the first term, Terminal, at the front, then rolls on
        // slowly upward, one term after another in the rap's order.
        const since5 = s.beat >= 5 ? s.since[5] : 0;
        ringU.uRot.value = -1.6 * (1 - s.k(5, 0, 2.6, E.out3)) + Math.max(0, since5 - 2.6) * 0.1;
        ringU.uA.value = s.e(5, 0.2, 0.9);
        ringLineM.opacity = 0.3 * s.e(5, 0.2, 0.9);

        // Chrome, each in its beat.
        place(tags.lessons, topTile, inBeat(s, 1, 2.4, 2.9), camera);
        place(tags.videos, stripEnd, inBeat(s, 1, 2.8, 3.3), camera);
        place(tags.july, groupTagAt, inBeat(s, 2, 2.4, 3), camera);
        const dialA = inBeat(s, 3, 0.9, 1.4);
        place(tags.avg, avgAt, dialA, camera);
        place(tags.t15, t15At, dialA, camera);
        place(tags.t30, t30At, inBeat(s, 3, 3.0, 3.5), camera);
        place(tags.t40, t40At, dialA * 0.85, camera);
        place(tags.t57, t57At, inBeat(s, 3, 4.4, 4.9), camera);
        // On a phone the players fill the top of the frame and the words say "15", so no tag there.
        place(tags.terms, termsTagAt, s.beat >= 5 && !view.portrait ? s.k(5, 1.2, 1.8) : 0, camera);
        // The editor selects the photo as it develops, then lets it go.
        const sa = s.k(2, 1.1, 1.35) * (1 - s.k(2, 2.3, 2.7));
        if (sa > 0.001) sel.rect(ctx.rectOf(groupCorners, camera), 6).alpha(sa); else sel.alpha(0);
        if (s.crossT(1, 0.6)) ctx.sfx('count', { n: 12, dur: 2.2 });
        if (s.crossT(3, 1.4)) ctx.sfx('rise', { dur: 2 });
      },
    };
  },
};
