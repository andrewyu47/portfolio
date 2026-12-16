/**
 * A stand-in set for a scene still being built: night sky, stars, a grid floor, one glow.
 * Keeps the talk whole while the real set is written.
 */
import { THREE, V3 } from '../core.js';
import { makeSky, makeStars, gridFloor, glowSprite, cam, aim } from '../lib.js';

export function placeholder(id, n, o = {}) {
  return {
    id, title: id,
    look: { bg: '#020306', bloom: [0.7, 0.5, 0.7] },
    music: o.music || 'night', enterWith: o.enterWith || 'fade', day: 'ink',
    beats: Array.from({ length: n }, () => ({ dur: 2 })),
    create() {
      const scene = new THREE.Scene();
      const sky = makeSky({ top: '#03050b', mid: '#0b1226', bot: '#020306', sunSize: 0, glow: 3, sunCol: '#1d2c5a' });
      const stars = makeStars(3000, { r: 800, seed: id.length * 7 });
      const grid = gridFloor({ color: o.color || '#5f7fbf', a: 0.45, step: 6 });
      const g = glowSprite(o.glow || '#ffc27a', 12);
      g.position.set(0, 8, -40);
      scene.add(sky, stars, grid, g);
      const camera = cam(45, V3(0, 6, 30), V3(0, 5, 0));
      return {
        scene, camera,
        update(s) {
          const k = s.beat + s.e(s.beat);
          aim(camera, V3(Math.sin(s.t * 0.1) * 4 + k * 3, 6 + k, 30 - k * 4), V3(0, 6, -40));
          sky.follow(camera);
          g.scale.setScalar(10 + Math.sin(s.t) * 1.5);
        },
      };
    },
  };
}
