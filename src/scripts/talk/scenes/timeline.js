/**
 * 10 · The whole timeline. One road across a dark country before dawn, laid out to scale:
 * every stop stands at its date, so the gaps between posts are the gaps between years.
 * Newest first, so reading down the list walks the camera back along the road, toward the
 * light on the horizon and 2014.
 */
import { THREE, V3, E, clamp, lerp, sstep } from '../core.js';
import { makeSky, makeTerrain, makeStars, glowTube, glowSprite, cam, aim } from '../lib.js';
import { view } from '../engine.js';

const MONTHS = { January: 0, February: 1, March: 2, April: 3, May: 4, June: 5, July: 6, August: 7, September: 8, October: 9, November: 10, December: 11 };
/** "July 2026" is 2026.5; a bare year stands at its start. */
const when = (t) => { const m = /(?:(\w+)\s)?(\d{4})/.exec(t); return m ? +m[2] + (m[1] && MONTHS[m[1]] != null ? MONTHS[m[1]] / 12 : 0) : 2020; };

export default {
  id: 'timeline', title: 'The whole timeline',
  look: { bg: '#03040a', bloom: [0.72, 0.55, 0.72], grain: 0.03, vig: 0.42 },
  music: 'roads', enterWith: 'fade', enterDur: 1.2, day: 'pencil',
  beats: Array.from({ length: 10 }, (_, i) => ({ dur: i ? 1.8 : 3, sfx: i ? 'tick' : undefined })),
  create(ctx) {
    const scene = new THREE.Scene();
    const low = view.tier === 'low';
    const stops = [...ctx.el.querySelectorAll('.stop')].map((li) => ({ label: li.querySelector('.stop__when')?.textContent.trim() || '', name: li.querySelector('.stop__name')?.textContent.trim() || '' }));
    const years = stops.map((s) => when(s.label));
    const top = Math.max(...years), K = 34; // world units per year
    const zOf = (y) => -(top - y) * K;
    const roadX = (z) => Math.sin(z * 0.011) * 14 + Math.sin(z * 0.004 + 1) * 10;
    const sunD = V3(0.05, -0.035, -1);
    const sky = makeSky({ top: '#040a1e', mid: '#5a3550', bot: '#05060a', sun: sunD, sunCol: '#ff9a6a', glow: 3.2, sunSize: 0, stars: 0.9, haze: 0.02 });
    const terrain = makeTerrain({
      size: 2600, seg: low ? 130 : 200, amp: 42, scale: 0.0045, seed: 5, sun: V3(0.1, 0.12, -1), sunCol: '#7a5a78', ambTop: '#1c2648', ambBot: '#08080e',
      fog: '#2a2338', fogD: 0.0024, dark: 0.25, grass: '#1d2a1e', dry: '#3a3428',
      shape: (x, z, h) => lerp(0.4, h, sstep(10, 70, Math.abs(x - roadX(z)))),
    });
    const stars = makeStars(low ? 1500 : 3000, { r: 900, seed: 41, upper: true, size: 0.85 });
    stars.u.uA.value = 0.7;
    scene.add(sky, terrain, stars);
    // The road: a thread from now back past 2014, drawn up to wherever the reader has walked.
    const z0 = 40, z1 = zOf(Math.min(...years)) - 120;
    const pts = [];
    for (let i = 0; i <= 60; i++) { const z = lerp(z0, z1, i / 60); pts.push(V3(roadX(z), 1.15, z)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const road = glowTube(curve, { color: '#ffb877', r: 0.1, seg: 700, i: 0.62 });
    const ghost = glowTube(curve, { color: '#4a5c96', r: 0.06, seg: 700, i: 0.42 });
    ghost.u.uP.value = 1;
    scene.add(ghost, road);
    const along = (z) => (z0 - z) / (z0 - z1);
    // A post for every stop. Two stops in the same month stand on either side of the road.
    const posts = stops.map((s, i) => {
      const z = zOf(years[i]), dup = years.filter((y) => y === years[i]).length > 1, side = dup ? (years.indexOf(years[i]) === i ? -1 : 1) : (i % 2 ? 1 : -1);
      const x = roadX(z) + side * (dup ? 4.2 : 3.2);
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 7, 0.16), new THREE.MeshBasicMaterial({ color: '#8b93b8' }));
      pole.position.y = 3.5;
      const lamp = glowSprite('#ffc27a', 5); lamp.position.y = 7.4;
      g.add(pole, lamp); g.position.set(x, 0.4, z);
      scene.add(g);
      const tag = ctx.tag(s.label, 'tag--l');
      return { g, lamp, pole, tag, z, x, top: V3(x, 8.6, z) };
    });
    const camera = cam(48, V3(0, 7, 40), V3(0, 4, -40), 0.1, 5000);
    let cz = 40, tz = 40;
    const P = V3(), L = V3(), tmp = V3();
    return {
      scene, camera,
      enter(s) { const i = Math.max(0, s.beat - 1); cz = tz = (s.beat ? posts[i].z : z0 - 10) + 26; },
      setDay(on) { sky.u.uPencil.value = terrain.u.uPencil.value = on ? 1 : 0; stars.visible = !on; },
      update(s) {
        // Beat 0 is the heading; beat i (1 to 9) is stop i - 1.
        const at = s.beat - 1;
        tz = (at >= 0 ? posts[at].z : z0 - 10) + 26;
        cz += (tz - cz) * (1 - Math.exp(-s.dt * 2.2));
        const z = cz;
        P.set(roadX(z) + (view.portrait ? 2 : 9) + Math.sin(s.t * 0.1) * 0.6, 17 + Math.sin(s.t * 0.13) * 0.3, z);
        tmp.set(roadX(z - 80), 2.5, z - 80);
        L.copy(tmp);
        aim(camera, P, L); sky.follow(camera);
        const walked = clamp(along(cz - 26) + 0.012);
        road.u.uP.value = walked;
        // Walking back toward 2014, dawn comes up.
        sky.u.uSun.value.set(0.05, lerp(-0.05, 0.012, walked), -1).normalize();
        sky.u.uGlow.value = lerp(3.4, 2.4, walked);
        posts.forEach((p, i) => {
          const lit = i <= at ? 1 : 0.18, on = i === at;
          p.lamp.material.color.setScalar(lit * (on ? 1.4 : 0.7));
          p.lamp.scale.setScalar(on ? 6.5 + Math.sin(s.t * 2) * 0.5 : 4.2);
          const q = ctx.toScreen(p.top, camera);
          // On a narrow window the list beside the road already gives every date; tags would collide with it.
          const near = !view.narrow && !view.portrait && Math.abs(i - Math.max(at, 0)) <= 2;
          const vis = near && q.z < 1 && q.x > -40 && q.x < view.w + 40 && Math.abs(p.z - cz) < 170;
          p.tag.set(q.x + 10, q.y).alpha(vis ? (on ? 1 : 0.4) : 0);
          p.tag.el.classList.toggle('tag--gold', on);
        });
      },
    };
  },
};
