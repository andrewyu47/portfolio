/**
 * 00 · The opener. The loading slide hands off to an identical slide in 3D; a selection box
 * grabs it, a cursor drags its corner, and the camera pulls back: the slide is a small card
 * standing in a dusk landscape. Its face turns over (the deck's checkerboard wipe) to a plain
 * "about me" slide with Andrew's photo. Then hello.
 */
import { THREE, E, V3, clamp, lerp } from '../core.js';
import { aim } from '../lib.js';
import { view } from '../engine.js';
import { slideWorld, faceFromDom, SLIDE_Y } from './slideworld.js';
import profile from '../../../data/profile.json';

/** The plain "about me" slide: a photo, a name, two titles, all in Arial. */
function aboutFace(g, W, H, k, img) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const tall = H > W * 1.05, u = Math.min(W, H * 1.6) / 100;
  const ph = tall ? { x: W * 0.12, y: H * 0.1, w: W * 0.76, h: W * 0.76 } : { x: W * 0.07, y: H * 0.14, w: H * 0.72, h: H * 0.72 };
  if (img) {
    const s = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, ph.x, ph.y, ph.w, ph.h);
  } else { g.fillStyle = '#e6e6e6'; g.fillRect(ph.x, ph.y, ph.w, ph.h); }
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const tx = tall ? ph.x : ph.x + ph.w + W * 0.06;
  let ty = tall ? ph.y + ph.h + u * 9 : H * 0.36;
  g.fillStyle = '#000'; g.font = `${u * 6.2}px Arial, Helvetica, sans-serif`; g.fillText(profile.name, tx, ty);
  g.fillStyle = '#404040'; g.font = `${u * 2.9}px Arial, Helvetica, sans-serif`;
  ty += u * 7.5;
  for (const r of profile.roles) { g.fillText('•   ' + r.title + ', ' + r.org, tx, ty); ty += u * 4.8; }
  g.fillStyle = '#7f7f7f'; g.font = `${u * 2}px Arial, Helvetica, sans-serif`; g.textAlign = 'right';
  g.fillText('2', W - u * 3, H - u * 3);
}

export default {
  id: 'opener', title: 'Hello',
  look: { bg: '#ffffff', tone: 0, bloom: [0, 0.5, 0.85], grain: 0, vig: 0 },
  music: 'dusk', day: 'pencil',
  beats: [
    { dur: 7, sfx: 'click', sfxo: {} },
    { dur: 3 },
  ],
  create(ctx) {
    const loader = document.querySelector('[data-loader]');
    const W0 = slideWorld(ctx, {
      faceA: (g, W, H, k) => faceFromDom(g, W, H, loader ? [...loader.querySelectorAll('.loader__name, .loader__sub, .loader__page')] : [], k),
      faceB: aboutFace,
      photo: ctx.img('portrait'),
    });
    const { scene, camera, slide, corners, fillDist, setReveal, SW } = W0;
    const sel = ctx.sel(), cur = ctx.cursor();
    const p = V3(), l = V3(), C0 = slide.position.clone();
    // Where the camera ends up: the slide to the right of the words on a wide window, above them on a tall one.
    const end = () => {
      if (view.portrait) return { P: V3(-2, SLIDE_Y + 2.2, 17 + SW * 1.1), L: V3(0, SLIDE_Y - 3.2, -60) };
      const r = view.asp;
      return { P: V3(-12 - (r - 1.6) * 5, 16.8, 60), L: V3(-19 - (r - 1.6) * 7, 13.2, -40) };
    };
    let E1 = end();
    return {
      scene, camera,
      resize() { E1 = end(); },
      setDay: W0.setDay,
      update(s) {
        const d0 = fillDist();
        const zoom = s.k(0, 0.35, 0.9), selA = s.k(0, 0.55, 0.85), mv = s.k(0, 0.85, 1.55), press = s.k(0, 1.55, 1.72) * (1 - s.k(0, 5.6, 5.9));
        const pull = s.k(0, 1.8, 6.4, E.io3), reveal = s.k(0, 2.3, 6.2, E.io);
        p.set(0, C0.y, d0 * (1 + 0.14 * zoom)); l.copy(C0);
        p.lerp(E1.P, pull); l.lerp(E1.L, pull);
        p.y += Math.sin(pull * Math.PI) * 6;
        // After the pull, a slow drift; on the second beat the camera eases toward the sun.
        const drift = pull, go = s.e(1, 0, 1, E.io3);
        p.x += Math.sin(s.t * 0.07) * 1.6 * drift; p.y += Math.sin(s.t * 0.11) * 0.5 * drift;
        // On a phone the second beat's words run long, so the slide rises out of their way.
        if (view.portrait) { p.z += go * 5; p.y += go * 1.5; l.y -= go * 5.5; }
        else { p.z -= go * 7; p.x -= go * 3; p.y += go * 1.2; l.x -= go * 6; l.y += go * 1.4; }
        aim(camera, p, l); W0.sky.follow(camera);
        setReveal(reveal, ctx.look);
        W0.face.uniforms.p.value = s.k(0, 3.5, 4.6, E.io);
        const r = ctx.rectOf(corners, camera);
        sel.rect(r, 0).alpha(selA * (1 - s.k(0, 5.7, 6.1)));
        const hx = r.x + r.w, hy = r.y + r.h;
        cur.set(lerp(view.w + 40, hx + 2, mv), lerp(view.h + 60, hy + 2, mv), press).alpha(s.beat === 0 ? 1 - s.k(0, 5.8, 6.2) : 0);
        if (s.crossT(0, 1.8)) ctx.sfx('rise', { dur: 4.2 });
        if (s.crossT(0, 3.5)) ctx.sfx('click');
      },
    };
  },
};
