/**
 * 12 · The end. Dawn over the same kind of landscape the talk opened in, and a slide on two
 * legs that already says thanks. The camera flies into it until it fills the window, the
 * world goes white, and the page becomes a plain slide again: Arial, blue underlined links,
 * a page number in the corner.
 */
import { THREE, E, V3, lerp } from '../core.js';
import { aim } from '../lib.js';
import { view } from '../engine.js';
import { slideWorld, faceFromDom, SLIDE_Y } from './slideworld.js';

export default {
  id: 'end', title: 'Thanks',
  look: { bg: '#ffffff', tone: 1, bloom: [0.55, 0.5, 0.8], grain: 0.03, vig: 0.38 },
  music: 'close', enterWith: 'fade', enterDur: 1.9, day: 'pencil',
  beats: [{ dur: 4, hud: 'arial', sfx: 'bell', sfxo: { n: 76 } }],
  create(ctx) {
    const thanks = ctx.el.querySelector('.end__thanks');
    const W0 = slideWorld(ctx, { dawn: true, faceA: (g, W, H, k) => faceFromDom(g, W, H, [thanks], k) });
    const { scene, camera, slide, corners, fillDist, setReveal, SW } = W0;
    const sel = ctx.sel(), p = V3(), l = V3(), C0 = slide.position.clone();
    const start = () => view.portrait ? { P: V3(2, SLIDE_Y + 2.2, 17 + SW * 1.1), L: V3(0, SLIDE_Y - 3.2, -60) } : { P: V3(14, 17, 60), L: V3(24, 12.5, -40) };
    let S0 = start();
    return {
      scene, camera,
      resize() { S0 = start(); },
      setDay: W0.setDay,
      update(s) {
        const d0 = fillDist();
        const dive = s.k(0, 0.5, 2.9, E.io3), whiten = s.k(0, 1.6, 2.9, E.in2);
        p.copy(S0.P).lerp(V3(0, C0.y, d0), dive); l.copy(S0.L).lerp(C0, dive);
        p.y += Math.sin(dive * Math.PI) * 5;
        const settle = 1 - dive;
        p.x += Math.sin(s.t * 0.07) * 1.4 * settle;
        aim(camera, p, l); W0.sky.follow(camera);
        setReveal(1 - whiten, ctx.look);
        const r = ctx.rectOf(corners, camera);
        sel.rect(r, 0).alpha(s.k(0, 2.2, 2.45) * (1 - s.k(0, 2.75, 2.95)));
        if (s.crossT(0, 2.25)) ctx.sfx('click');
      },
    };
  },
};
