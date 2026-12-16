/**
 * 08 · The livestream: the whole New Testament, read aloud in 15 hours (June 2023).
 *
 * A quiet night between the warm workshop and the cool side projects. A frame of the stream
 * stands as a print on an easel in a dark field, lit by one warm lamp, and the sky turns
 * above it like a long exposure: faint star trails grow around the pole through 225 degrees,
 * because the sky turns 15 degrees an hour and the reading took 15 hours. A clock at the
 * pole counts 00:00 to 15:00 while they grow, and Greek letters rise from the lamp toward it,
 * the words read aloud going up into the night.
 *
 * Beat 0: the trails grow and the clock runs. Beat 1: the trails are complete and hold.
 */
import { THREE, E, V3, U, ADD, lerp, sstep, clamp } from '../core.js';
import { makeSky, makeTerrain, glowSprite, glyphField, loadTex, smat, GLN, canvasTex, cam } from '../lib.js';
import { view } from '../engine.js';
import { worldAt, dayPrint } from './essay-kit.js';

const HOURS = 15, TURN = (HOURS * 15 * Math.PI) / 180; // 225 degrees, in radians

// Star trails, drawn analytically on one far plane centered on the pole: rings of stars,
// each an arc from where it started to where the sky has turned it. Most are faint, a few
// bright, the way a long exposure looks; they thin out away from the pole and into the haze
// above the hills, so the words beside them stay on quiet sky.
const TRAIL_V = `varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TRAIL_F = `${GLN}
uniform float uAng,uA,uDen,uReach,uEye;uniform vec2 uSize;varying vec2 vUv;varying vec3 vW;
float hh(float a,float b){return h12(vec2(a*.731+b*1.37,b*.917+a*.113));}
void main(){
  vec2 p=(vUv-.5)*uSize;float r=length(p);float a=atan(p.y,p.x);
  float bw=13.;float px=fwidth(r);vec3 c=vec3(0.);
  for(int j=-1;j<=1;j++){
    float ri=floor(r/bw)+float(j);
    if(ri<1.)continue;
    float k=(1.+floor(min(ri*bw/320.,2.)))*uDen;
    for(int i=0;i<3;i++){
      if(float(i)>=k)break;
      float sd=ri*7.31+float(i)*1.913;
      if(hh(sd,5.)>.5)continue;
      float rr=(ri+.15+.7*hh(sd,1.))*bw;
      float br=pow(hh(sd,2.),6.)*.52+.016;
      float th0=hh(sd,3.)*6.2832;
      float d=mod(a-th0+12.5664,6.2832);
      float w=max(px*.7,.26);
      float rad=exp(-pow((r-rr)/w,2.));
      float on=step(d,uAng);
      float dh=min(abs(d-uAng),6.2832-abs(d-uAng));
      float head=exp(-pow(r*dh/(w*1.4),2.));
      vec3 tint=mix(vec3(.74,.82,1.),vec3(1.,.88,.72),step(.82,hh(sd,4.)));
      c+=tint*br*rad*(on*(.3+.7*smoothstep(0.,1.,d/max(uAng,.001)))+head*.5);
    }
  }
  // Fewer trails far from the pole, none in the haze just above the hills.
  c*=smoothstep(uReach,uReach*.32,r)*smoothstep(uEye-30.,uEye+260.,vW.y);
  c+=vec3(.85,.9,1.)*exp(-r*r/30.)*.22;
  gl_FragColor=vec4(c*uA,1.);
}`;

const GREEK = 'ΑΒΓΔΕΘΛΞΠΣΦΨΩαβγδεζηθικλμνξοπρστυφχψωάέήίόύώἀἐἦὁῇἘ';

export default {
  id: 'livestream', title: 'The livestream',
  look: { bg: '#020309', tone: 1, exp: 1, bloom: [0.42, 0.5, 0.78], grain: 0.03, vig: 0.42 },
  music: 'longing', enterWith: 'dip', enterDur: 1.6, day: 'ink',
  beats: [
    { dur: 8 },
    { dur: 2.5, sfx: 'bell', sfxo: { n: 74 } },
  ],
  create(ctx) {
    const low = view.tier === 'low';
    const scene = new THREE.Scene();
    const camera = cam(42, V3(0, 2.2, 10), V3(0, 3.2, -10), 0.1, 6000);

    // The same deep night as the essay and the side projects.
    const sky = makeSky({ top: '#03050c', mid: '#0c1430', bot: '#03040a', sun: V3(0.3, 0.02, -1), sunCol: '#142046', glow: 2.4, sunSize: 0, haze: 0.04 });
    const terrain = makeTerrain({
      size: 2600, seg: low ? 100 : 160, amp: 34, scale: 0.0034, seed: 12, sun: V3(-0.4, 0.18, -1), sunCol: '#1c1a26', ambTop: '#141d3a', ambBot: '#05060b',
      fog: '#0c142c', fogD: 0.0026, grass: '#0d1312', dry: '#121318',
      shape: (x, z, h) => lerp(-0.6, h - 6, sstep(18, 160, Math.hypot(x, z))),
    });
    scene.add(sky, terrain);

    // The trails: one plane far beyond the hills, facing the camera, centered on the pole.
    const SZ = 6400;
    const tu = { uAng: U(0.001), uA: U(0.72), uDen: U(low ? 0.7 : 1), uReach: U(1400), uEye: U(0), uSize: U(new THREE.Vector2(SZ, SZ)) };
    const trails = new THREE.Mesh(new THREE.PlaneGeometry(SZ, SZ), smat({ uniforms: tu, ...ADD, vertexShader: TRAIL_V, fragmentShader: TRAIL_F }));
    trails.renderOrder = -50;
    scene.add(trails);

    // The print on its easel, in the field, and the one lamp beside it.
    const rig = new THREE.Group();
    // The frame's burned-in caption (its bottom fifth) is cropped off, so the card shows the
    // reading itself: the picture's UVs start a fifth of the way up.
    const CROP = 0.2, PH = 1.55, ASP = (16 / 9) / (1 - CROP);
    // Until the photo arrives the card is blank paper; then the picture develops on it.
    let loaded = false, dev = 0;
    const print = dayPrint(loadTex(ctx.img('livestream') || '', () => { loaded = true; }), { aspect: ASP, h: PH, border: 0.08, bottom: 0.08, card: '#efece4', lit: 0.92, warm: 0.12 });
    print.u.uA.value = 0;
    { const uv = print.children[1].geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, CROP + uv.getY(i) * (1 - CROP)); uv.needsUpdate = true; }
    print.position.y = 1.4 + PH / 2;
    print.rotation.y = -0.12;
    const legM = new THREE.MeshBasicMaterial({ color: '#15130f' });
    const half = (PH * ASP) / 2 - 0.3;
    const legs = [-half, half].map((x) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.45, 0.05), legM); l.position.set(x * Math.cos(0.12), 0.72, -0.05 - x * Math.sin(0.12)); return l; });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, 0.05), legM);
    back.position.set(0, 1.15, -0.5); back.rotation.x = -0.24;
    rig.add(print, ...legs, back);
    const lampAt = V3(2.05, 1.05, 0.45);
    const bulb = glowSprite('#ffd49a', 1.3), halo = glowSprite('#ff9f55', 6.5);
    bulb.position.copy(lampAt); halo.position.copy(lampAt); halo.material.opacity = 0.42;
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.04), legM);
    pole.position.set(lampAt.x, 0.57, lampAt.z);
    // The pool of lamplight on the grass, and its warmth on the print.
    const poolT = canvasTex(256, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgb(120,82,46)'); r.addColorStop(0.45, 'rgb(36,24,13)'); r.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 5.2), new THREE.MeshBasicMaterial({ map: poolT, ...ADD }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(1.1, 0.02, 0.4);
    rig.add(bulb, halo, pole, pool);
    scene.add(rig);

    // Greek letters rising from the lamp toward the pole: the words read aloud, going up.
    const N = low ? 90 : 160;
    const from = V3(), to = V3();
    const river = glyphField(N, {
      seed: 23, text: GREEK, size: 0.2,
      base: (i, r) => [r(), r(), r()],
      color: (i, r) => (r() < 0.3 ? [1, 0.8, 0.52] : [1, 0.94, 0.84]),
      uniforms: { uFrom: U(from), uTo: U(to), uFlow: U(0) },
      decl: 'uniform vec3 uFrom,uTo;uniform float uFlow;',
      pos: `float u=fract(b.x+uT*.018);
        vec3 d=uTo-uFrom;vec3 side=normalize(cross(d,vec3(0.,0.,1.)));
        float arc=sin(u*3.1416)*.18*length(d);
        vec3 q=uFrom+d*(u*u*.55+u*.45)+vec3(0.,arc*.35,0.)+side*(sin(u*5.+uT*.21+b.y*6.)*(.2+u*5.)+(b.y-.5)*(.2+u*7.));
        p=q+vec3(0.,0.,(b.z-.5)*(.2+u*6.));sz=uSize*(.6+u*2.)*(.7+b.z*.6);
        a=uA*uFlow*.42*smoothstep(0.,.05,u)*(1.-smoothstep(.22,.62,u))*(.35+.65*b.y);`,
    });
    scene.add(river);

    const clock = ctx.tag('00:00', 'tag--chip');
    let laid = false;
    const P0 = V3(), L0 = V3(), poleW = V3(), tmp = V3();

    // Lay the set out for the window's shape: the print low and to the right of the words on
    // a wide window, above them on a tall one; the pole up and to the right of the print.
    const layout = () => {
      laid = true;
      const portrait = view.portrait;
      P0.set(0, 2.2, 10); L0.set(0, portrait ? 2.6 : 3.4, -10);
      camera.position.copy(P0); camera.lookAt(L0); camera.updateMatrixWorld();
      worldAt(camera, portrait ? 0.06 : 0.42, portrait ? 0.62 : 0.55, 1900, poleW);
      trails.position.copy(poleW); trails.lookAt(camera.position);
      tu.uEye.value = camera.position.y;
      const m = worldAt(camera, portrait ? -0.18 : 0.34, portrait ? 0.08 : -0.34, portrait ? 12.5 : 11, tmp);
      rig.position.set(m.x, -0.6 + (portrait ? 0.2 : 0), m.z);
      rig.rotation.y = portrait ? 0.1 : -0.1;
      rig.updateMatrixWorld();
      from.copy(lampAt).applyMatrix4(rig.matrixWorld);
      to.copy(poleW).sub(camera.position).normalize().multiplyScalar(60).add(camera.position);
    };

    return {
      scene, camera,
      resize() { laid = false; },
      // Day draws the night as ink on paper; the print pre-inverts so it stays a positive, and
      // the lamp's glow, which would invert into a cold smudge, goes out.
      setDay(on) { print.day(on); ctx.look.tone = on ? 0 : 1; bulb.visible = halo.visible = pool.visible = !on; },
      update(s) {
        if (!laid) layout();
        const grow = s.e(0, 0.04, 1, E.io), hold = s.e(1);
        tu.uAng.value = Math.max(0.001, grow * TURN);
        // The clock counts the reading's hours as the sky turns.
        const mins = Math.round(grow * HOURS * 60), hh = Math.floor(mins / 60), mm = mins % 60;
        clock.text(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
        const q = ctx.toScreen(poleW, camera);
        clock.set(q.x + 14, q.y + 16).alpha(s.k(0, 0.3, 1));
        // A slow drift; on the second beat a small push toward the print.
        camera.position.set(P0.x + Math.sin(s.t * 0.06) * 0.22, P0.y + Math.sin(s.t * 0.09) * 0.06, P0.z - hold * 0.8);
        camera.lookAt(L0.x + Math.sin(s.t * 0.05) * 0.25, L0.y, L0.z);
        camera.updateMatrixWorld();
        sky.follow(camera);
        river.u.uFlow.value = s.k(0, 0.8, 3);
        const flick = 1 + Math.sin(s.t * 6.1) * 0.012 + Math.sin(s.t * 2.7) * 0.018;
        bulb.scale.setScalar(1.3 * flick); halo.material.opacity = 0.42 * flick;
        print.u.uLit.value = 0.92 * (0.97 + 0.03 * flick);
        if (loaded && dev < 1) { dev = ctx.talk.still ? 1 : Math.min(1, dev + (s.dt || 0.016) / 0.7); print.u.uA.value = E.io(dev); }
        if (s.crossT(0, 7.9)) ctx.sfx('chime', { notes: [69, 74, 78] });
      },
    };
  },
};
