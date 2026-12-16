/**
 * Small helpers shared by three scenes: the essay, the workshop and the livestream.
 *
 *   aimAt      point a camera at a target, then turn it so the target sits at a chosen spot
 *              on screen (normalized -1..1), clear of the words.
 *   worldAt    the world point at a screen spot and depth, for laying out a set around the words.
 *   dayPrint   a photograph in a card. The day mode draws night scenes as ink on paper by
 *              inverting the picture in the grade pass; a print pre-inverts its own colors in
 *              day so it still reads as a positive, printed on the paper.
 */
import { THREE, U, V3, col } from '../core.js';
import { smat, PLANE_V } from '../lib.js';

const DEG = Math.PI / 180;

export function aimAt(camera, pos, target, nx = 0, ny = 0) {
  camera.position.copy(pos);
  camera.lookAt(target);
  const tv = Math.tan((camera.fov / 2) * DEG), th = tv * camera.aspect;
  camera.rotateY(Math.atan(nx * th));
  camera.rotateX(-Math.atan(ny * tv));
  camera.updateMatrixWorld();
}

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
/** The world point that a camera (already posed) sees at screen spot (nx, ny), `depth` units ahead. */
export function worldAt(camera, nx, ny, depth, out = new THREE.Vector3()) {
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements;
  _r.set(e[0], e[1], e[2]).normalize(); _u.set(e[4], e[5], e[6]).normalize(); _f.set(-e[8], -e[9], -e[10]).normalize();
  const tv = Math.tan((camera.fov / 2) * DEG), th = tv * camera.aspect;
  return out.copy(camera.position).addScaledVector(_f, depth).addScaledVector(_r, nx * th * depth).addScaledVector(_u, ny * tv * depth);
}

/**
 * A photo print: the picture inset in a paper card with a thin back. o: { aspect, h, border,
 * bottom, card, lit, warm }. Fade with grp.fade(a, lit); call grp.day(on) from setDay.
 */
export function dayPrint(tex, o = {}) {
  const asp = o.aspect || 1.5, h = o.h || 6, w = h * asp, border = o.border ?? h * 0.05, bottom = o.bottom ?? border;
  const grp = new THREE.Group();
  const u = { map: U(tex), uLit: U(o.lit ?? 1), uA: U(1), uInv: U(0), uWarm: U(o.warm ?? 0), uGlow: U(0) };
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), smat({
    uniforms: u, transparent: true, vertexShader: PLANE_V,
    fragmentShader: `uniform sampler2D map;uniform float uLit,uA,uInv,uWarm,uGlow;varying vec2 vUv;
void main(){vec3 c=texture2D(map,vUv).rgb;c=mix(c,c*vec3(1.08,1.,.86),uWarm);c*=uLit;c+=c*c*uGlow;c=mix(c,1.-clamp(c,0.,1.),uInv);gl_FragColor=vec4(c,uA);}`,
  }));
  pic.position.z = 0.03; // in front of the card's face (the card is 0.03 thick, centered)
  const cu = { uC: U(col(o.card || '#f1eee6')), uLit: U(1), uA: U(1), uInv: U(0) };
  const cardM = smat({
    uniforms: cu, transparent: true, vertexShader: PLANE_V,
    fragmentShader: `uniform vec3 uC;uniform float uLit,uA,uInv;void main(){vec3 c=uC*uLit;c=mix(c,1.-c,uInv);gl_FragColor=vec4(c,uA);}`,
  });
  const card = new THREE.Mesh(new THREE.BoxGeometry(w + border * 2, h + border + bottom, 0.03), cardM);
  card.position.y = -(bottom - border) / 2;
  grp.add(card, pic);
  grp.u = u; grp.cu = cu; grp.pw = w; grp.ph = h; grp.w = w + border * 2; grp.h = h + border + bottom;
  grp.fade = (a, lit = 1) => { u.uA.value = a; u.uLit.value = lit * (o.lit ?? 1); cu.uA.value = a; cu.uLit.value = lit * 0.92; };
  grp.day = (on) => { u.uInv.value = on ? 1 : 0; cu.uInv.value = on ? 1 : 0; };
  /** Corners of the picture in world space, for a selection box. */
  grp.corners = () => [V3(-w / 2, -h / 2, 0), V3(w / 2, -h / 2, 0), V3(w / 2, h / 2, 0), V3(-w / 2, h / 2, 0)].map((v) => pic.localToWorld(v));
  return grp;
}
