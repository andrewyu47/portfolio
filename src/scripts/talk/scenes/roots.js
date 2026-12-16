/**
 * 11 · Where I come from. A galaxy made of letters, Latin and Greek, turning slowly: an
 * English degree. On the second beat the same letters leave their spiral and build a tower,
 * a campanile like the one at Berkeley, the way words become something built.
 */
import { THREE, V3, E, clamp, rng } from '../core.js';
import { makeStars, glyphField, glowSprite, cam, aim } from '../lib.js';
import { view } from '../engine.js';

const LATIN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GREEK = 'αβγδεζηθικλμνξοπρστυφχψωΑΒΓΔΘΛΞΠΣΦΨΩ';

export default {
  id: 'roots', title: 'Where I come from',
  look: { bg: '#020309', bloom: [0.55, 0.5, 0.7], grain: 0.03, vig: 0.42 },
  music: 'rosetta', enterWith: 'dissolve', enterDur: 1.4, day: 'ink',
  beats: [
    { dur: 3, sfx: 'bell', sfxo: { n: 79 } },
    { dur: 4.2, sfx: 'pencil', sfxo: { dur: 3 } },
  ],
  create(ctx) {
    const scene = new THREE.Scene();
    const low = view.tier === 'low';
    const N = low ? 3200 : 6400;
    const r = rng(14);
    // The tower the letters build on the second beat: a plinth, a slender square shaft, a
    // belfry with two arched openings on each face, a cornice, a pyramid roof and a finial.
    // Letters sit on its four faces; letters with no place on it go out.
    const slots = [];
    const SP = 0.46;
    const faces = (w, y0, y1, hole) => {
      const n = Math.round(w / SP);
      for (let y = y0; y <= y1 + 1e-6; y += SP * 1.15) for (let f = 0; f < 4; f++) for (let k = 0; k < n; k++) {
        const u = -w / 2 + (k + 0.5) * (w / n);
        if (hole && hole(u, y)) continue;
        slots.push(f === 0 ? [u, y, w / 2] : f === 1 ? [w / 2, y, -u] : f === 2 ? [-u, y, -w / 2] : [-w / 2, y, u]);
      }
    };
    faces(6.2, -13, -11.6);
    faces(5, -11, 7);
    faces(5, 7.5, 10.7, (u, y) => { const c = Math.abs(Math.abs(u) - 1.25); return c < 0.62 && y < 9.6 + Math.sqrt(Math.max(0, 0.62 * 0.62 - c * c)); });
    faces(5.8, 11, 11.5);
    for (let y = 12, w = 5.1; w > 0.35; y += 0.44, w -= 0.6) {
      const n = Math.max(1, Math.round(w / SP));
      for (let f = 0; f < 4; f++) for (let k = 0; k < n; k++) { const u = -w / 2 + (k + 0.5) * (w / n); slots.push(f === 0 ? [u, y, w / 2] : f === 1 ? [w / 2, y, -u] : f === 2 ? [-u, y, -w / 2] : [-w / 2, y, u]); }
    }
    for (let y = 16.4; y < 18.2; y += 0.45) slots.push([0, y, 0]);
    const towerOf = (i) => slots[i] || [0, 0, -400];
    const field = glyphField(N, {
      seed: 21, size: 0.78, text: LATIN + GREEK,
      base: (i, rr) => {
        // Three arms of a spiral, thicker near the core, a little vertical spread.
        const arm = i % 3, t = Math.pow(rr(), 0.9), rad = 1.6 + t * 24;
        const ang = arm * (Math.PI * 2 / 3) + rad * 0.21 + (rr() - 0.5) * (0.55 + t * 0.4);
        const y = (rr() - 0.5) * 2.2 * (1.2 - t) + (rr() - 0.5) * 0.6;
        return [Math.cos(ang) * rad, y, Math.sin(ang) * rad];
      },
      color: (i, rr) => { const g = rr(); return g < 0.18 ? [1, 0.82, 0.55] : g < 0.3 ? [0.62, 0.74, 1] : [0.92, 0.9, 0.86]; },
      extra: { iTo: { size: 3, fn: towerOf } },
      decl: 'attribute vec3 iTo;',
      pos: `float rad=length(b.xz);float spin=uT*.045/(.35+rad*.03);float cs=cos(spin),sn=sin(spin);
        vec3 g=vec3(b.x*cs-b.z*sn,b.y,b.x*sn+b.z*cs);
        float k=smoothstep(s*.45,s*.45+.55,uP);
        float tw=uT*.07;vec3 to=vec3(iTo.x*cos(tw)-iTo.z*sin(tw),iTo.y,iTo.x*sin(tw)+iTo.z*cos(tw));
        to.z=iTo.z<-300.?-400.:to.z;
        p=mix(g,to,k);sz*=mix(1.,.6,k);
        float face=iTo.z<-300.?1.:.55+.45*smoothstep(-3.,3.,to.z);
        a*=mix(.34+.4*smoothstep(24.,3.,rad),.95*face,k)*step(-150.,mix(g.z,to.z,k));
        tint=mix(tint,iTo.y>7.4&&iTo.y<10.8?vec3(1.,.8,.52):vec3(.95,.92,.86),k*.7);`,
    });
    const core = glowSprite('#ffd79a', 10), halo = glowSprite('#7d8fd8', 54);
    halo.material.opacity = 0.32;
    const stars = makeStars(low ? 1800 : 3600, { r: 700, seed: 9, size: 0.8 });
    stars.u.uA.value = 0.55;
    const tilt = new THREE.Group();
    // A warm light in the belfry once the tower stands.
    const bell = glowSprite('#ffbe78', 8);
    bell.position.set(0, 9.1, 0); bell.material.opacity = 0;
    tilt.add(field, core, halo, bell);
    tilt.rotation.x = 0.38; tilt.rotation.z = -0.18;
    scene.add(stars, tilt);
    const camera = cam(42, V3(0, 6, 56), V3(0, 0, 0));
    const P = V3(), L = V3(), qG = new THREE.Quaternion(), qR = new THREE.Quaternion(), eul = new THREE.Euler();
    return {
      scene, camera,
      update(s) {
        const k = s.e(1, 0, 1, E.io3);
        field.u.uP.value = k;
        // The galaxy sits upper right on a wide window, top center on a tall one; the page
        // it becomes hangs in the same place, facing us.
        const off = view.portrait ? V3(0, 12, 0) : V3(11.5, 6.5, 0);
        eul.set(0.42 * (1 - k), 0, -0.2 * (1 - k)); qG.setFromEuler(eul); tilt.quaternion.copy(qG);
        tilt.position.copy(off); tilt.position.y -= k * (view.portrait ? 2 : 4.5);
        core.material.opacity = 0.75 * (1 - k * 0.9); halo.material.opacity = 0.2 * (1 - k * 0.75);
        bell.material.opacity = k * (0.7 + 0.1 * Math.sin(s.t * 1.3));
        core.scale.setScalar(11 + Math.sin(s.t * 0.8) * 1);
        const d = view.portrait ? 92 : 60;
        P.set(Math.sin(s.t * 0.05) * 2.5, 4 + Math.sin(s.t * 0.07) * 1.2, d - k * 4);
        L.set(0, 2.5, 0);
        aim(camera, P, L);
      },
    };
  },
};
